#!/usr/bin/env python3
"""Agent Run Envelope v0.4 — the Firebreak gateway service.

The v0.3 gateway, extended into the only route to a protected
system:

  - PROTECTED OPERATIONS LIVE BEHIND THE GATEWAY. The gateway is
    configured with the protected system's URL and the credential
    file for it (--protected-url, --protected-credential-file). The
    credential exists only in this process and in the protected
    system; it is never returned in any response, never written
    into an envelope, and agents never receive it. The protected
    system refuses direct calls (see protected_payments.py).
  - THREE DECISIONS (envelope4.py): gate returns ALLOW, DENY or
    REQUIRE_APPROVAL. ALLOW issues a one-time authorisation in the
    same call. REQUIRE_APPROVAL parks the envelope until
    POST /envelopes/{id}/approvals presents an approval signed by
    the principal's registered key, bound to the exact proposal;
    a valid approval issues the authorisation.
  - EXECUTION (POST /envelopes/{id}/execute) validates the
    authorisation server-side: known, unconsumed, unexpired, bound
    to this envelope's operation — and re-checks the signed
    revocation registry at execution time, so revoking a mandate
    stops even an already-authorised envelope. The authorisation is
    consumed BEFORE the protected call, so a failed execution still
    spends it. A retry with the SAME idempotency key returns the
    recorded result without re-executing (idempotent); the same
    authorisation with a NEW key is refused AUTHORISATION_CONSUMED
    (replay). Execution, settlement and outcome are appended as
    separate stages with separate states (envelope4.py).

Routes (all but register and health require X-Api-Key):
  GET  /health                                            -> {ok, version}
  POST /institutions/register   {name, contact, sector}   -> 201 {institution_id, api_key}
  POST /principals              {principal, public_key, kid?}
  POST /envelopes               {mandate}                 -> envelope (v0.4)
  POST /envelopes/{id}/proposals {proposal}               -> envelope
  POST /envelopes/{id}/gate                               -> {decision, envelope, authorisation?}
  POST /envelopes/{id}/approvals {approval}               -> {approval, envelope, authorisation?}
  POST /envelopes/{id}/execute  {authorisation_id, idempotency_key} -> {envelope, execution}
  POST /envelopes/{id}/seal                               -> {receipts, envelope}
  GET  /envelopes/{id}                                    -> envelope
  POST /envelopes/{id}/verify                             -> verify report (v0.4)
  POST /revocations             {mandate_id, reason?}     -> {revoked}
  POST /metering/flush                                    -> {flushed, reconcile}
  GET  /usage                                             -> {summary, reconcile}
  GET  /audit/export                                      -> {envelopes, usage} (audit export)

Run:  python3 gateway_service4.py --port 8797 --state-dir ./state \
          --operator-keys ./state/operator-keys.json \
          --protected-url http://127.0.0.1:8796 \
          --protected-credential-file ./state/protected-credential.txt
Local proof: binds 127.0.0.1, no TLS. See DEPLOYMENT.md for the
private-deployment shape and its key-custody requirements.
"""
import argparse, base64, json, pathlib, re, sys, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent / "v0.3"))
sys.path.insert(0, str(HERE.parent / "v0.2"))
sys.path.insert(0, str(HERE.parent))
import envelope as E
import envelope2 as E2
import envelope4 as E4
import registries as R
import programme3
from protected_payments import ProtectedClient


def make_handler(state_dir, operator_keys_path, flush_threshold,
                 protected_url, protected_credential_file):
    store = programme3.BatchedProgrammeStore(state_dir)
    state = pathlib.Path(state_dir)
    env_dir = state / "envelopes"
    env_dir.mkdir(parents=True, exist_ok=True)
    principals_path = state / "principals.signed.json"
    revocations_path = state / "revocations.signed.json"
    auths_path = state / "authorisations.json"

    credential = pathlib.Path(protected_credential_file).read_text().strip()
    protected = ProtectedClient(protected_url, credential)

    keys = R.load_operator_keys(operator_keys_path)
    op_name, op_entry = next(iter(keys.items()))
    op_seed = bytes.fromhex(op_entry["seed_hex"])
    op_pub = base64.b64decode(op_entry["public_key"])
    op_kid = op_entry["kid"]

    def resign(path, kind, entries):
        doc = R.sign_registry(entries, kind, op_name, op_seed, op_kid)
        R.save_registry_doc(path, doc)
        return doc

    if not principals_path.exists():
        resign(principals_path, R.KIND_PRINCIPALS, {})
    if not revocations_path.exists():
        resign(revocations_path, R.KIND_REVOCATIONS, {})
    for path, kind in ((principals_path, R.KIND_PRINCIPALS),
                       (revocations_path, R.KIND_REVOCATIONS)):
        ok, code, reason = R.verify_registry(R.load_registry_doc(path), kind, op_pub)
        if not ok:
            raise SystemExit(f"refusing to start: {kind} registry {code}: {reason}")
    if not auths_path.exists():
        auths_path.write_text("{}\n")

    def principals_doc():
        return R.load_registry_doc(principals_path)

    def revocations_doc():
        return R.load_registry_doc(revocations_path)

    def load_auths():
        return json.loads(auths_path.read_text())

    def save_auths(auths):
        auths_path.write_text(json.dumps(auths, indent=2, sort_keys=True) + "\n")

    def load_env(env_id):
        p = env_dir / f"{env_id}.json"
        if not p.exists():
            return None
        return json.loads(p.read_text())

    def save_env(env):
        (env_dir / f"{env['envelope_id']}.json").write_text(
            json.dumps(env, indent=2, sort_keys=True) + "\n")

    def issue_authorisation(env):
        """Append the authorisation stage and open its server-side
        single-use record."""
        content = E4.issue_authorisation(env)
        auths = load_auths()
        auths[content["authorisation_id"]] = {
            "envelope_id": env["envelope_id"],
            "binding_digest": content["binding_digest"],
            "expires_at": content["expires_at"],
            "consumed": False, "idempotency_key": None, "result": None}
        save_auths(auths)
        save_env(env)
        return content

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

        def _body(self):
            n = int(self.headers.get("Content-Length") or 0)
            return json.loads(self.rfile.read(n) or b"{}")

        def _authed(self, endpoint):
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
                b = self._body()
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
                if self.path == "/envelopes":
                    if not self._authed("POST /envelopes"):
                        return
                    if "mandate" not in b:
                        return self._send(400, {"error": "missing field: mandate"})
                    env = E4.new_envelope_v4(b["mandate"])
                    save_env(env)
                    return self._send(201, env)
                m = re.fullmatch(
                    r"/envelopes/([^/]+)/(proposals|gate|approvals|execute|seal|verify)",
                    self.path)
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
                        E4.append_stage_v4(env, "proposal", b["proposal"])
                        save_env(env)
                        return self._send(200, env)
                    if action == "gate":
                        decision = E4.run_gate_v4(env, principals_doc(),
                                                  revocations_doc(),
                                                  operator_pub=op_pub)
                        out = {"decision": decision, "envelope": env}
                        if decision["decision"] == "ALLOW":
                            out["authorisation"] = issue_authorisation(env)
                            out["envelope"] = env
                        else:
                            save_env(env)
                        return self._send(200, out)
                    if action == "approvals":
                        if "approval" not in b:
                            return self._send(400, {"error": "missing field: approval"})
                        content = E4.apply_approval(env, b["approval"],
                                                    principals_doc(),
                                                    operator_pub=op_pub)
                        out = {"approval": content, "envelope": env}
                        if content["approved"]:
                            out["authorisation"] = issue_authorisation(env)
                            out["envelope"] = env
                        else:
                            save_env(env)
                        return self._send(200, out)
                    if action == "execute":
                        return self._execute(env, b)
                    if action == "seal":
                        receipts = E.seal_envelope(env)
                        save_env(env)
                        return self._send(200, {"receipts": receipts, "envelope": env})
                    if action == "verify":
                        report = E4.verify_envelope_v4(env, online=True)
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

        def _execute(self, env, b):
            """The Firebreak execution path. Order matters:
            idempotent-retry return -> authorisation validation ->
            revocation re-check -> consume -> protected call ->
            state stages appended in order."""
            auth_id = b.get("authorisation_id")
            idem = b.get("idempotency_key")
            if not auth_id or not idem:
                return self._send(400, {"error": "missing field: "
                                                "authorisation_id/idempotency_key"})
            auths = load_auths()
            record = auths.get(auth_id)
            if record is not None and record.get("consumed") \
                    and record.get("idempotency_key") == idem:
                return self._send(200, {"idempotent_replay": True,
                                        "execution": record["result"],
                                        "envelope": env})
            if record is not None and record.get("envelope_id") != env["envelope_id"]:
                return self._send(409, {"error": "AUTHORISATION_ENVELOPE_MISMATCH: "
                                                "authorisation belongs to another envelope"})
            mandate = E4.stage_content(env, "mandate")
            proposal = E4.stage_content(env, "proposal")
            presented = E4.binding_digest(mandate, proposal)
            ok, code, reason = E4.validate_execution(record, presented)
            if not ok:
                return self._send(409, {"error": f"{code}: {reason}"})
            # revocation re-check at execution time (signed registry)
            try:
                revoked = R.verified_entries(revocations_doc(),
                                             R.KIND_REVOCATIONS, op_pub)
            except R.RegistryError as e:
                return self._send(409, {"error": f"REGISTRY_UNTRUSTED: {e}"})
            if mandate.get("mandate_id") in revoked:
                return self._send(409, {"error": "MANDATE_REVOKED: mandate was "
                                                "revoked after authorisation; "
                                                "execution refused"})
            # consume BEFORE the protected call: single-use even on failure
            record["consumed"] = True
            record["idempotency_key"] = idem
            record["consumed_at"] = int(time.time())
            save_auths(auths)
            binding = E4.operation_binding(mandate, proposal)
            result = protected.execute({
                "operation": binding["operation"],
                "destination": binding["destination"],
                "counterparty": binding["counterparty"],
                "amount": binding["amount"], "currency": binding["currency"],
                "authorisation_id": auth_id, "idempotency_key": idem})
            E4.append_execution(env, {
                "execution_id": result.get("execution_id"),
                "status": result.get("status"),
                "authorisation_id": auth_id, "idempotency_key": idem,
                "protected_system": "fake-protected-payments (simulation)",
                "error": result.get("error"),
                "executed_at": int(time.time())})
            if result.get("status") == "executed":
                E4.append_settlement(env, {
                    "settlement_ref": result.get("settlement_ref"),
                    "status": "settled" if result.get("settlement_confirmed")
                              else "not_settled",
                    "method": "protected-system-confirmation",
                    "note": "settlement state as reported by the (fake) "
                            "protected system; live x402 settlement remains "
                            "a stub",
                    "amount": binding["amount"], "currency": binding["currency"],
                    "recorded_at": int(time.time())})
            E4.append_outcome(env)
            save_env(env)
            record["result"] = result
            save_auths(auths)
            return self._send(200, {"execution": result, "envelope": env})

        def do_GET(self):
            try:
                if self.path == "/health":
                    return self._send(200, {"ok": True, "version": "0.4",
                                            "service": "firebreak-gateway"})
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
                if self.path == "/audit/export":
                    if not self._authed("GET /audit/export"):
                        return
                    envs = []
                    for p in sorted(env_dir.glob("*.json")):
                        envs.append(json.loads(p.read_text()))
                    return self._send(200, {"envelopes": envs,
                                            "usage": store.usage_summary(),
                                            "exported_at": int(time.time())})
                return self._send(404, {"error": f"no route {self.path}"})
            except Exception as e:
                return self._send(500, {"error": f"{type(e).__name__}: {e}"})

    return Handler


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--port", type=int, default=8797)
    ap.add_argument("--state-dir", default=str(HERE / "state-v04"))
    ap.add_argument("--operator-keys", required=True)
    ap.add_argument("--flush-threshold", type=int, default=10)
    ap.add_argument("--protected-url", required=True)
    ap.add_argument("--protected-credential-file", required=True)
    a = ap.parse_args(argv)
    server = ThreadingHTTPServer(("127.0.0.1", a.port),
                                 make_handler(a.state_dir, a.operator_keys,
                                              a.flush_threshold, a.protected_url,
                                              a.protected_credential_file))
    print(f"firebreak gateway v0.4 on http://127.0.0.1:{a.port} "
          f"state={a.state_dir} protected={a.protected_url}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
