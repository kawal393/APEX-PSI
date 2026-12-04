#!/usr/bin/env python3
"""Agent Run Envelope v0.2 — local gateway service.

A small REST-style HTTP service (stdlib http.server) wrapping the
envelope operations, with free-programme auth + metering:

  POST /institutions/register   {name, contact, sector}
                                -> 201 {institution_id, api_key, ...}
                                (unauthenticated; the key is shown once;
                                only its hash is stored)
  All other routes require header  X-Api-Key: <institution key>
  and every authenticated call is metered (programme.ProgrammeStore).

  POST /envelopes                       {mandate}            -> envelope
  POST /envelopes/{id}/proposals        {proposal}           -> envelope
  POST /envelopes/{id}/gate                                  -> {decision, envelope}
  POST /envelopes/{id}/execute          {settlement_ref, detail?} -> envelope
  POST /envelopes/{id}/seal                                  -> {receipts, envelope}
  GET  /envelopes/{id}                                       -> envelope
  POST /envelopes/{id}/verify                                -> verify report
  POST /revocations                     {mandate_id, reason?} -> {revoked}
  GET  /usage                                                -> usage summary

State lives in --state-dir: institutions.json, usage-ledger.jsonl,
principals.json (operator-supplied trusted key registry),
revocations.json, envelopes/<id>.json.

Run:  python3 gateway_service.py --port 8791 --state-dir ./state
Local only. Binds 127.0.0.1.
"""
import argparse, json, pathlib, re, sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, str(pathlib.Path(__file__).parent))
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent))
import envelope as E
import envelope2 as E2
import programme


def make_handler(state_dir):
    store = programme.ProgrammeStore(state_dir)
    state = pathlib.Path(state_dir)
    env_dir = state / "envelopes"
    env_dir.mkdir(parents=True, exist_ok=True)
    principals_path = state / "principals.json"
    revocations_path = state / "revocations.json"
    if not revocations_path.exists():
        revocations_path.write_text(json.dumps({"revoked": {}}) + "\n")

    def key_registry():
        return E2.load_key_registry(principals_path)

    def load_env(env_id):
        p = env_dir / f"{env_id}.json"
        if not p.exists():
            return None
        return json.loads(p.read_text())

    def save_env(env):
        (env_dir / f"{env['envelope_id']}.json").write_text(
            json.dumps(env, indent=2, sort_keys=True) + "\n")

    class Handler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, fmt, *args):  # keep stdout clean; no keys are ever logged
            pass

        def _send(self, code, obj):
            body = json.dumps(obj, indent=2, sort_keys=True).encode()
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def _body(self):
            n = int(self.headers.get("Content-Length") or 0)
            return json.loads(self.rfile.read(n) or b"{}")

        def _authed(self, endpoint):
            """Authenticate + meter. Returns institution record or None
            (after sending 401). Metering seals the use at the door."""
            inst = store.authenticate(self.headers.get("X-Api-Key", ""))
            if inst is None:
                self._send(401, {"error": "missing or invalid X-Api-Key"})
                return None
            store.meter(inst["institution_id"], endpoint, E.door_seal)
            return inst

        # ------------------------------------------------ routes
        def do_POST(self):
            try:
                b = self._body()   # always consume the body: an unread body
                                   # corrupts the next request on a keep-alive
                                   # connection (found in TS SDK smoke testing)
                if self.path == "/institutions/register":
                    for f in ("name", "contact", "sector"):
                        if not b.get(f):
                            return self._send(400, {"error": f"missing field: {f}"})
                    rec = store.register(b["name"], b["contact"], b["sector"])
                    return self._send(201, rec)
                m = re.fullmatch(r"/envelopes", self.path)
                if m:
                    if not self._authed("POST /envelopes"):
                        return
                    if "mandate" not in b:
                        return self._send(400, {"error": "missing field: mandate"})
                    env = E2.new_envelope_v2(b["mandate"])
                    save_env(env)
                    return self._send(201, env)
                m = re.fullmatch(r"/envelopes/([^/]+)/(proposals|gate|execute|seal|verify)", self.path)
                if m:
                    env_id, action = m.group(1), m.group(2)
                    if not self._authed(f"POST /envelopes/{{id}}/{action}"):
                        return
                    env = load_env(env_id)
                    if env is None:
                        return self._send(404, {"error": f"no envelope {env_id}"})
                    if action == "proposals":
                        if "proposal" not in b:
                            return self._send(400, {"error": "missing field: proposal"})
                        E.append_stage(env, "proposal", b["proposal"])
                        save_env(env)
                        return self._send(200, env)
                    if action == "gate":
                        decision = E2.run_gate_v2(env, E.load_registry(revocations_path),
                                                  key_registry())
                        save_env(env)
                        return self._send(200, {"decision": decision, "envelope": env})
                    if action == "execute":
                        if "settlement_ref" not in b:
                            return self._send(400, {"error": "missing field: settlement_ref"})
                        E.execute(env, b["settlement_ref"], b.get("detail", "action executed via gateway"))
                        save_env(env)
                        return self._send(200, env)
                    if action == "seal":
                        receipts = E.seal_envelope(env)
                        save_env(env)
                        return self._send(200, {"receipts": receipts, "envelope": env})
                    if action == "verify":
                        report = E.verify_envelope(env, online=True)
                        return self._send(200, report)
                if self.path == "/revocations":
                    if not self._authed("POST /revocations"):
                        return
                    if not b.get("mandate_id"):
                        return self._send(400, {"error": "missing field: mandate_id"})
                    E.revoke(revocations_path, b["mandate_id"], b.get("reason", ""))
                    return self._send(200, {"revoked": b["mandate_id"]})
                return self._send(404, {"error": f"no route {self.path}"})
            except ValueError as e:
                return self._send(400, {"error": str(e)})
            except Exception as e:
                return self._send(500, {"error": f"{type(e).__name__}: {e}"})

        def do_GET(self):
            try:
                m = re.fullmatch(r"/envelopes/([^/]+)", self.path)
                if m:
                    if not self._authed("GET /envelopes/{id}"):
                        return
                    env = load_env(m.group(1))
                    if env is None:
                        return self._send(404, {"error": f"no envelope {m.group(1)}"})
                    return self._send(200, env)
                if self.path == "/usage":
                    if not self._authed("GET /usage"):
                        return
                    return self._send(200, store.usage_summary())
                return self._send(404, {"error": f"no route {self.path}"})
            except Exception as e:
                return self._send(500, {"error": f"{type(e).__name__}: {e}"})

    return Handler


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--port", type=int, default=8791)
    ap.add_argument("--state-dir", default=str(pathlib.Path(__file__).parent / "state"))
    a = ap.parse_args(argv)
    server = ThreadingHTTPServer(("127.0.0.1", a.port), make_handler(a.state_dir))
    print(f"gateway service on http://127.0.0.1:{a.port} state={a.state_dir}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
