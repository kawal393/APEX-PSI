#!/usr/bin/env python3
"""Agent Run Envelope v0.3 — local gateway service.

Same shape as the v0.2 service, with the v0.3 trust changes:

  - The principal registry and the revocation registry are SIGNED
    documents (registries.py): state holds principals.signed.json and
    revocations.signed.json, signed by the operator key given with
    --operator-keys. At startup both documents are verified against
    the pinned operator public key; an invalid document stops the
    service (fail-closed). Every gate call re-loads and re-verifies
    both documents before any entry is read.
  - POST /principals {principal, public_key, kid?} adds a principal
    to the signed registry and re-signs it. (In this local proof any
    authenticated institution can call it; a deployment must restrict
    it to the operator — see BUILD-REPORT-V03.md.)
  - POST /revocations {mandate_id, reason?} adds the revocation to
    the signed registry and re-signs it. There is no un-revoke route.
  - Metering is BATCHED (programme3.py): authenticated calls are
    queued, not sealed synchronously. The queue auto-flushes when it
    reaches --flush-threshold events, and POST /metering/flush drains
    it on demand. GET /usage returns the summary plus the batching
    reconciliation.

Routes (all but register require X-Api-Key):
  POST /institutions/register   {name, contact, sector} -> 201 {institution_id, api_key}
  POST /principals              {principal, public_key, kid?}
  POST /envelopes               {mandate}                 -> envelope (v0.3)
  POST /envelopes/{id}/proposals {proposal}               -> envelope
  POST /envelopes/{id}/gate                               -> {decision, envelope}
  POST /envelopes/{id}/execute  {settlement_ref, detail?} -> envelope
  POST /envelopes/{id}/seal                               -> {receipts, envelope}
  GET  /envelopes/{id}                                    -> envelope
  POST /envelopes/{id}/verify                             -> verify report
  POST /revocations             {mandate_id, reason?}     -> {revoked}
  POST /metering/flush                                    -> {flushed, reconcile}
  GET  /usage                                             -> {summary, reconcile}

Run:  python3 gateway_service3.py --port 8795 --state-dir ./state \
          --operator-keys ./state/operator-keys.json
Local only. Binds 127.0.0.1. The operator keys file holds a private
seed: it is the operator's own key material for this local service,
never a published artifact.
"""
import argparse, base64, json, pathlib, re, sys, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent / "v0.2"))
sys.path.insert(0, str(HERE.parent))
import envelope as E
import envelope2 as E2
import envelope3 as E3
import registries as R
import programme3


def make_handler(state_dir, operator_keys_path, flush_threshold):
    store = programme3.BatchedProgrammeStore(state_dir)
    state = pathlib.Path(state_dir)
    env_dir = state / "envelopes"
    env_dir.mkdir(parents=True, exist_ok=True)
    principals_path = state / "principals.signed.json"
    revocations_path = state / "revocations.signed.json"

    keys = R.load_operator_keys(operator_keys_path)
    op_name, op_entry = next(iter(keys.items()))
    op_seed = bytes.fromhex(op_entry["seed_hex"])
    op_pub = base64.b64decode(op_entry["public_key"])
    op_kid = op_entry["kid"]

    def resign(path, kind, entries):
        doc = R.sign_registry(entries, kind, op_name, op_seed, op_kid)
        R.save_registry_doc(path, doc)
        return doc

    # Startup: create signed registries if absent; VERIFY if present.
    if not principals_path.exists():
        resign(principals_path, R.KIND_PRINCIPALS, {})
    if not revocations_path.exists():
        resign(revocations_path, R.KIND_REVOCATIONS, {})
    for path, kind in ((principals_path, R.KIND_PRINCIPALS),
                       (revocations_path, R.KIND_REVOCATIONS)):
        ok, code, reason = R.verify_registry(R.load_registry_doc(path), kind, op_pub)
        if not ok:
            raise SystemExit(f"refusing to start: {kind} registry {code}: {reason}")

    def principals_doc():
        return R.load_registry_doc(principals_path)

    def revocations_doc():
        return R.load_registry_doc(revocations_path)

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
            """Authenticate + meter (batched: the use is queued, the
            door seal happens at flush). Auto-flush at threshold."""
            inst = store.authenticate(self.headers.get("X-Api-Key", ""))
            if inst is None:
                self._send(401, {"error": "missing or invalid X-Api-Key"})
                return None
            store.meter(inst["institution_id"], endpoint)
            if store.queued_count() >= flush_threshold:
                store.flush(E.door_seal)
            return inst

        # ------------------------------------------------ routes
        def do_POST(self):
            try:
                b = self._body()   # always consume the body first (v0.2 lesson)
                if self.path == "/institutions/register":
                    for f in ("name", "contact", "sector"):
                        if not b.get(f):
                            return self._send(400, {"error": f"missing field: {f}"})
                    rec = store.register(b["name"], b["contact"], b["sector"])
                    return self._send(201, rec)
                if self.path == "/principals":
                    if not self._authed("POST /principals"):
                        return
                    if not b.get("principal") or not b.get("public_key"):
                        return self._send(400, {"error": "missing field: principal/public_key"})
                    try:
                        pub = base64.b64decode(b["public_key"])
                    except Exception:
                        return self._send(400, {"error": "public_key is not valid base64"})
                    entries = principals_doc()["entries"]
                    entry = {"kid": b.get("kid") or E2.kid_for(pub),
                             "alg": "Ed25519", "public_key": b["public_key"]}
                    entries[b["principal"]] = entry
                    resign(principals_path, R.KIND_PRINCIPALS, entries)
                    return self._send(200, {"principal": b["principal"], **entry})
                m = re.fullmatch(r"/envelopes", self.path)
                if m:
                    if not self._authed("POST /envelopes"):
                        return
                    if "mandate" not in b:
                        return self._send(400, {"error": "missing field: mandate"})
                    env = E3.new_envelope_v3(b["mandate"])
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
                        decision = E3.run_gate_v3(env, principals_doc(), revocations_doc(),
                                                  operator_pub=op_pub)
                        save_env(env)
                        return self._send(200, {"decision": decision, "envelope": env})
                    if action == "execute":
                        if "settlement_ref" not in b:
                            return self._send(400, {"error": "missing field: settlement_ref"})
                        E.execute(env, b["settlement_ref"],
                                  b.get("detail", "action executed via gateway"))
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
                    entries = revocations_doc()["entries"]
                    entries[b["mandate_id"]] = {"revoked_at": int(time.time()),
                                                "reason": b.get("reason", "")}
                    resign(revocations_path, R.KIND_REVOCATIONS, entries)
                    return self._send(200, {"revoked": b["mandate_id"]})
                if self.path == "/metering/flush":
                    if not self._authed("POST /metering/flush"):
                        return
                    written = store.flush(E.door_seal)
                    return self._send(200, {"flushed": len(written),
                                            "reconcile": store.reconcile()})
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
                    return self._send(200, {"summary": store.usage_summary(),
                                            "reconcile": store.reconcile()})
                return self._send(404, {"error": f"no route {self.path}"})
            except Exception as e:
                return self._send(500, {"error": f"{type(e).__name__}: {e}"})

    return Handler


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--port", type=int, default=8795)
    ap.add_argument("--state-dir", default=str(HERE / "state-v03"))
    ap.add_argument("--operator-keys", required=True)
    ap.add_argument("--flush-threshold", type=int, default=10)
    a = ap.parse_args(argv)
    server = ThreadingHTTPServer(("127.0.0.1", a.port),
                                 make_handler(a.state_dir, a.operator_keys,
                                              a.flush_threshold))
    print(f"gateway service v0.3 on http://127.0.0.1:{a.port} state={a.state_dir}",
          flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
