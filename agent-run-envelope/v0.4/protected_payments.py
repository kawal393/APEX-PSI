#!/usr/bin/env python3
"""Agent Run Envelope v0.4 — the fake PROTECTED payments system.

This is the system the Firebreak gateway protects. It stands in for
a customer's real payment/refund backend and it enforces the
gateway-only rule itself:

  - It holds its own credential (a shared secret in a file only it
    and the gateway read). POST /execute refuses any caller that
    does not present that credential in the X-Gateway-Credential
    header — an agent calling it directly, with no credential or a
    wrong one, gets 401 and NOTHING executes.
  - Agents never see the credential: it is not in any envelope, any
    gateway response, or any client code path an agent uses. The
    gateway reads it from its own credential file and presents it
    server-to-server.

Deterministic behaviours (so the demo can prove the v0.4 states):

  - destination "supplier-a" / "supplier-b": executes, settlement
    confirmed (settlement_ref issued).
  - destination "supplier-nosettle": executes, settlement NOT
    confirmed (settlement_confirmed=false, no settlement_ref).
  - destination "supplier-flaky": execution is attempted and FAILS
    (status "failed", simulated downstream timeout) — the attempt is
    in the execution log, no settlement is issued.

Executions are idempotent on the gateway-supplied idempotency key:
a repeat of the same key returns the stored result and does NOT
execute twice. The execution log (GET /log, credential required)
records every real execution attempt exactly once, which is what
the demo counts.

Run:  python3 protected_payments.py --port 8796 \
          --credential-file ./state/protected-credential.txt \
          --state-dir ./state-protected
Local only. Binds 127.0.0.1. This is a FAKE system for the proof:
its "settlement confirmed" is a simulation inside this process, not
a live payment. Live settlement (x402) remains a stub elsewhere.
"""
import argparse, json, pathlib, sys, time, uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class ProtectedPayments:
    def __init__(self, credential: str, state_dir):
        self.credential = credential
        self.state_dir = pathlib.Path(state_dir)
        self.state_dir.mkdir(parents=True, exist_ok=True)
        self.log_path = self.state_dir / "execution-log.json"
        self.log = []
        if self.log_path.exists():
            self.log = json.loads(self.log_path.read_text())
        self.by_idempotency = {e["idempotency_key"]: e for e in self.log}

    def _persist(self):
        self.log_path.write_text(json.dumps(self.log, indent=2, sort_keys=True) + "\n")

    def execute(self, body: dict) -> dict:
        """One protected execution. Caller MUST already be
        credential-checked by the HTTP layer."""
        key = body.get("idempotency_key")
        if key and key in self.by_idempotency:
            prev = self.by_idempotency[key]
            return {"idempotent_replay": True, **prev["result"]}
        destination = body.get("destination") or body.get("counterparty")
        entry = {"execution_id": "pex-" + uuid.uuid4().hex[:12],
                 "idempotency_key": key,
                 "authorisation_id": body.get("authorisation_id"),
                 "operation": body.get("operation"),
                 "destination": destination,
                 "amount": body.get("amount"), "currency": body.get("currency"),
                 "attempted_at": int(time.time())}
        if destination == "supplier-flaky":
            entry["status"] = "failed"
            result = {"status": "failed",
                      "execution_id": entry["execution_id"],
                      "error": "downstream timeout (simulated by the fake "
                               "protected system)",
                      "settlement_confirmed": False, "settlement_ref": None}
        elif destination == "supplier-nosettle":
            entry["status"] = "executed"
            result = {"status": "executed",
                      "execution_id": entry["execution_id"],
                      "settlement_confirmed": False, "settlement_ref": None}
        else:
            entry["status"] = "executed"
            result = {"status": "executed",
                      "execution_id": entry["execution_id"],
                      "settlement_confirmed": True,
                      "settlement_ref": "pay-" + uuid.uuid4().hex[:12]}
        entry["result"] = result
        self.log.append(entry)
        if key:
            self.by_idempotency[key] = entry
        self._persist()
        return result


def make_handler(system: ProtectedPayments):
    class Handler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, fmt, *args):
            pass

        def _send(self, code, obj):
            body = json.dumps(obj, indent=2, sort_keys=True).encode()
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def _credential_ok(self):
            return self.headers.get("X-Gateway-Credential", "") == system.credential

        def do_POST(self):
            try:
                n = int(self.headers.get("Content-Length") or 0)
                body = json.loads(self.rfile.read(n) or b"{}")
                if self.path == "/execute":
                    if not self._credential_ok():
                        return self._send(401, {"error": "gateway credential "
                                                        "required; direct calls "
                                                        "are refused"})
                    return self._send(200, system.execute(body))
                return self._send(404, {"error": f"no route {self.path}"})
            except Exception as e:
                return self._send(500, {"error": f"{type(e).__name__}: {e}"})

        def do_GET(self):
            try:
                if self.path == "/health":
                    return self._send(200, {"ok": True,
                                            "system": "fake-protected-payments"})
                if self.path == "/log":
                    if not self._credential_ok():
                        return self._send(401, {"error": "gateway credential required"})
                    return self._send(200, {"executions": system.log,
                                            "count": len(system.log)})
                return self._send(404, {"error": f"no route {self.path}"})
            except Exception as e:
                return self._send(500, {"error": f"{type(e).__name__}: {e}"})

    return Handler


class ProtectedClient:
    """The gateway's server-to-server client. This is the ONLY code
    path that presents the credential, and it runs inside the
    gateway process — never in agent code."""

    def __init__(self, base_url: str, credential: str):
        self.base = base_url.rstrip("/")
        self.credential = credential

    def _call(self, method, path, body=None):
        import requests
        r = requests.request(method, self.base + path, json=body, timeout=30,
                             headers={"X-Gateway-Credential": self.credential})
        return r.status_code, r.json() if r.content else {}

    def execute(self, body: dict):
        code, out = self._call("POST", "/execute", body)
        if code != 200:
            raise RuntimeError(f"protected system refused execution: {code} {out}")
        return out

    def log(self):
        code, out = self._call("GET", "/log")
        if code != 200:
            raise RuntimeError(f"protected system refused log read: {code} {out}")
        return out


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--port", type=int, default=8796)
    ap.add_argument("--credential-file", required=True)
    ap.add_argument("--state-dir", required=True)
    a = ap.parse_args(argv)
    credential = pathlib.Path(a.credential_file).read_text().strip()
    system = ProtectedPayments(credential, a.state_dir)
    server = ThreadingHTTPServer(("127.0.0.1", a.port), make_handler(system))
    print(f"fake protected payments on http://127.0.0.1:{a.port} "
          f"state={a.state_dir}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
