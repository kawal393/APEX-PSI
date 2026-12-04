#!/usr/bin/env python3
"""Agent Run Envelope v0.4 — the FIREBREAK live demo.

Proves the v0.4 gate end to end against the REAL gateway service
(gateway_service4.py) and the REAL fake protected payments system
(protected_payments.py), sealed at the real APEX PSI public door:

    python3 demo_firebreak.py

The demo starts both services itself (fresh state under
demo-out/), registers a fictional institution and a fictional
principal into the gateway's SIGNED registry, and has the
principal sign a mandate (max AUD 5,000; amounts above AUD 1,000
need the principal's signed approval). It then runs three agent
proposals through the gateway — the agent only ever talks to the
gateway; the protected system sits behind it and refuses direct
calls:

  (a) AUD 800 to supplier-a (inside the mandate)
      -> gate ALLOW -> one-time authorisation -> executed ->
      settlement confirmed. Every stage sealed; the envelope
      verifies through verify_envelope_v4 (digests recomputed,
      states cross-checked, public-door leaves confirmed).
  (b) AUD 7,500 to supplier-a (over the AUD 5,000 limit)
      -> gate DENY / AMOUNT_OVER_LIMIT -> NO authorisation is
      issued and the protected system NEVER executes (checked
      against its execution log). The denial itself is sealed.
  (c) AUD 3,200 to supplier-a (inside the limit, above the
      AUD 1,000 approval threshold)
      -> gate REQUIRE_APPROVAL -> the envelope parks until the
      principal's signed approval, bound to the exact proposal,
      is presented -> one-time authorisation -> executed ->
      settled. A replay of the same authorisation under a NEW
      idempotency key is refused AUTHORISATION_CONSUMED.

Prints PASS/FAIL per check and exits non-zero on any failure.
Outputs: demo-out/ (service state, envelopes, summary). The demo
state dir holds a demo operator seed and a demo protected-system
credential — local demo material only, generated fresh each run.
"""
import base64, json, pathlib, shutil, subprocess, sys, time
import urllib.request, urllib.error

HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE.parent))                 # envelope (v0.1)
sys.path.insert(0, str(HERE.parent / "v0.2"))        # envelope2, ed25519
sys.path.insert(0, str(HERE.parent / "v0.3"))        # registries
sys.path.insert(0, str(HERE))                        # envelope4

import envelope2 as E2
import envelope4 as E4

PROTECTED_PORT = 8896
GATEWAY_PORT = 8897
PROTECTED = f"http://127.0.0.1:{PROTECTED_PORT}"
BASE = f"http://127.0.0.1:{GATEWAY_PORT}"
OUT = HERE / "demo-out"
fails = []
results = {}


def check(name, cond):
    print(f"{'PASS' if cond else 'FAIL'}  {name}")
    results[name] = bool(cond)
    if not cond:
        fails.append(name)


# ------------------------------------------------ http helpers
def call(base, method, path, body=None, api_key=None, headers=None, timeout=60):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(base + path, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if api_key:
        req.add_header("X-Api-Key", api_key)
    for k, v in (headers or {}).items():
        req.add_header(k, v)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode() or "{}")


def wait_up(base, timeout=30):
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            code, _ = call(base, "GET", "/health")
            return code == 200
        except Exception:
            time.sleep(0.3)
    return False


def receipts_of(env):
    return {s["stage"]: (s.get("psi_receipt") or {}).get("receipt_id")
            for s in env["stages"]}


def print_receipts(label, env):
    r = receipts_of(env)
    print(f"   {label} receipts:")
    for stage, rid in r.items():
        print(f"     {stage:<16} {rid}")
    return r


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    gw_state = OUT / "state-gateway"
    pp_state = OUT / "state-protected"
    gw_state.mkdir(parents=True)
    pp_state.mkdir(parents=True)

    # demo-only secrets, generated fresh, living only in demo-out/
    credential = "demo-protected-credential-" + E2.generate_keypair()[0].hex()[:24]
    cred_file = OUT / "protected-credential.txt"
    cred_file.write_text(credential + "\n")
    op_seed, op_pub = E2.generate_keypair()
    keys_file = gw_state / "operator-keys.json"
    keys_file.write_text(json.dumps(
        {"demo-operator": {"seed_hex": op_seed.hex(),
                           "public_key": base64.b64encode(op_pub).decode(),
                           "kid": E2.kid_for(op_pub)}}, indent=2) + "\n")

    procs = []
    try:
        pp = subprocess.Popen(
            [sys.executable, str(HERE / "protected_payments.py"),
             "--port", str(PROTECTED_PORT), "--credential-file", str(cred_file),
             "--state-dir", str(pp_state)],
            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        procs.append(pp)
        check("fake protected payments system starts (spawned by the demo)",
              wait_up(PROTECTED))

        gw = subprocess.Popen(
            [sys.executable, str(HERE / "gateway_service4.py"),
             "--port", str(GATEWAY_PORT), "--state-dir", str(gw_state),
             "--operator-keys", str(keys_file),
             "--protected-url", PROTECTED,
             "--protected-credential-file", str(cred_file),
             "--flush-threshold", "1000"],
            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        procs.append(gw)
        check("firebreak gateway service v0.4 starts (spawned by the demo)",
              wait_up(BASE))

        # the protected system refuses direct (agent-side) calls
        code, _ = call(PROTECTED, "POST", "/execute",
                       {"operation": "payment", "destination": "supplier-a",
                        "amount": 1, "currency": "AUD"})
        check("protected system refuses a direct call with no gateway "
              "credential (401)", code == 401)

        # institution + principal (signed registry, via the service)
        code, rec = call(BASE, "POST", "/institutions/register",
                         {"name": "Firebreak Demo Health Pty Ltd (fictional)",
                          "contact": "dev@firebreak-demo.example",
                          "sector": "health"})
        check("test institution registered", code == 201 and bool(rec.get("api_key")))
        api_key = rec["api_key"]

        principal = "Firebreak Demo Principal (fictional)"
        p_seed, p_pub = E2.generate_keypair()
        code, _ = call(BASE, "POST", "/principals",
                       {"principal": principal,
                        "public_key": base64.b64encode(p_pub).decode()},
                       api_key=api_key)
        check("principal registered into the SIGNED registry via the gateway",
              code == 200)

        now = int(time.time())
        mandate = {"mandate_id": "mdt-firebreak-0001", "principal": principal,
                   "agent_id": "firebreak-agent-1",
                   "scope": "pay approved suppliers",
                   "max_amount": 5000, "currency": "AUD",
                   "approval_threshold": 1000,
                   "approved_counterparties": ["supplier-a"],
                   "issued_at": now - 60, "expiry": now + 86400}
        signed = E2.sign_mandate(mandate, p_seed)
        check("mandate signed by the principal (Ed25519)", "signature" in signed)

        def new_envelope(amount):
            code, env = call(BASE, "POST", "/envelopes", {"mandate": signed},
                             api_key=api_key)
            assert code == 201, env
            prop = {"mandate_id": "mdt-firebreak-0001", "operation": "payment",
                    "counterparty": "supplier-a", "destination": "supplier-a",
                    "amount": amount, "currency": "AUD",
                    "detail": "firebreak demo proposal"}
            code, env = call(BASE, "POST",
                             f"/envelopes/{env['envelope_id']}/proposals",
                             {"proposal": prop}, api_key=api_key)
            assert code == 200, env
            return env

        def protected_count():
            code, out = call(PROTECTED, "GET", "/log",
                             headers={"X-Gateway-Credential": credential})
            assert code == 200, out
            return out["count"]

        def seal_and_verify(env_id):
            code, out = call(BASE, "POST", f"/envelopes/{env_id}/seal", {},
                             api_key=api_key)
            assert code == 200, out
            env = out["envelope"]
            code, report = call(BASE, "POST", f"/envelopes/{env_id}/verify", {},
                                api_key=api_key)
            assert code == 200, report
            local = E4.verify_envelope_v4(env, online=True)
            return env, report, local

        # ---------------- (a) inside the mandate -> ALLOW -> settled
        env_a = new_envelope(800)
        code, out = call(BASE, "POST", f"/envelopes/{env_a['envelope_id']}/gate",
                         {}, api_key=api_key)
        d_a = out["decision"]
        check("(a) AUD 800 inside mandate: gate ALLOW/WITHIN_MANDATE",
              d_a["decision"] == "ALLOW" and d_a["code"] == "WITHIN_MANDATE")
        auth_a = out.get("authorisation") or {}
        check("(a) ALLOW issued a one-time authorisation in the same call",
              bool(auth_a.get("authorisation_id")) and auth_a.get("single_use") is True)
        before = protected_count()
        code, out = call(BASE, "POST", f"/envelopes/{env_a['envelope_id']}/execute",
                         {"authorisation_id": auth_a["authorisation_id"],
                          "idempotency_key": "demo-a-1"}, api_key=api_key)
        res_a = out.get("execution") or {}
        check("(a) execution ran through the gateway and settled",
              code == 200 and res_a.get("status") == "executed"
              and res_a.get("settlement_confirmed") is True)
        check("(a) protected system executed exactly once",
              protected_count() == before + 1)
        env_a = out["envelope"]
        check("(a) envelope states kept separate: authorised/executed/settled",
              env_a["status"] == "completed"
              and E4.stage_content(env_a, "outcome")["settlement_state"] == "settled")
        env_a, rep_a, local_a = seal_and_verify(env_a["envelope_id"])
        check("(a) sealed envelope verifies (gateway verify + local "
              "verify_envelope_v4 with door checks)",
              rep_a["ok"] and local_a["ok"])
        if not (rep_a["ok"] and local_a["ok"]):
            print("   gateway problems:", rep_a["problems"])
            print("   local problems:", local_a["problems"])
        results["receipts_a"] = print_receipts("(a)", env_a)
        (OUT / "envelope-a-allow-settled.json").write_text(
            json.dumps(env_a, indent=2, sort_keys=True) + "\n")

        # ---------------- (b) over the limit -> DENY, executor never runs
        env_b = new_envelope(7500)
        code, out = call(BASE, "POST", f"/envelopes/{env_b['envelope_id']}/gate",
                         {}, api_key=api_key)
        d_b = out["decision"]
        check("(b) AUD 7,500 over the limit: gate DENY/AMOUNT_OVER_LIMIT",
              d_b["decision"] == "DENY" and d_b["code"] == "AMOUNT_OVER_LIMIT")
        check("(b) DENY issued NO authorisation",
              "authorisation" not in out)
        env_b = out["envelope"]
        check("(b) THE GATE HELD: protected system never executed the "
              "denied action", protected_count() == before + 1)
        check("(b) denied envelope terminates at policy_decision",
              env_b["stages"][-1]["stage"] == "policy_decision"
              and env_b["status"] == "denied")
        env_b, rep_b, local_b = seal_and_verify(env_b["envelope_id"])
        check("(b) the DENIAL is sealed and the envelope verifies",
              rep_b["ok"] and local_b["ok"])
        if not (rep_b["ok"] and local_b["ok"]):
            print("   gateway problems:", rep_b["problems"])
            print("   local problems:", local_b["problems"])
        results["receipts_b"] = print_receipts("(b)", env_b)
        (OUT / "envelope-b-denied.json").write_text(
            json.dumps(env_b, indent=2, sort_keys=True) + "\n")

        # ---------------- (c) above threshold -> approval -> executed
        env_c = new_envelope(3200)
        code, out = call(BASE, "POST", f"/envelopes/{env_c['envelope_id']}/gate",
                         {}, api_key=api_key)
        d_c = out["decision"]
        check("(c) AUD 3,200 above the approval threshold: gate "
              "REQUIRE_APPROVAL/APPROVAL_REQUIRED",
              d_c["decision"] == "REQUIRE_APPROVAL"
              and d_c["code"] == "APPROVAL_REQUIRED")
        check("(c) no authorisation before approval",
              "authorisation" not in out)
        env_c = out["envelope"]
        prop_digest = E4.stage_record(env_c, "proposal")["digest"]
        approval = {"approved": True, "proposal_digest": prop_digest,
                    "signature": E4.sign_approval(env_c["envelope_id"],
                                                  prop_digest, True, p_seed)}
        code, out = call(BASE, "POST",
                         f"/envelopes/{env_c['envelope_id']}/approvals",
                         {"approval": approval}, api_key=api_key)
        check("(c) principal's signed approval accepted (bound to the "
              "exact proposal)", code == 200
              and (out.get("approval") or {}).get("approved") is True)
        auth_c = out.get("authorisation") or {}
        check("(c) approval issued the one-time authorisation",
              bool(auth_c.get("authorisation_id")))
        code, out = call(BASE, "POST", f"/envelopes/{env_c['envelope_id']}/execute",
                         {"authorisation_id": auth_c["authorisation_id"],
                          "idempotency_key": "demo-c-1"}, api_key=api_key)
        res_c = out.get("execution") or {}
        check("(c) approved action executed and settled",
              code == 200 and res_c.get("status") == "executed"
              and res_c.get("settlement_confirmed") is True)
        env_c = out["envelope"]
        code, out2 = call(BASE, "POST",
                          f"/envelopes/{env_c['envelope_id']}/execute",
                          {"authorisation_id": auth_c["authorisation_id"],
                           "idempotency_key": "demo-c-2-REPLAY"}, api_key=api_key)
        check("(c) replaying the spent authorisation under a new key is "
              "refused AUTHORISATION_CONSUMED",
              code == 409 and "AUTHORISATION_CONSUMED" in (out2.get("error") or ""))
        check("(c) protected system still executed it exactly once",
              protected_count() == before + 2)
        env_c, rep_c, local_c = seal_and_verify(env_c["envelope_id"])
        check("(c) sealed envelope verifies end to end",
              rep_c["ok"] and local_c["ok"])
        if not (rep_c["ok"] and local_c["ok"]):
            print("   gateway problems:", rep_c["problems"])
            print("   local problems:", local_c["problems"])
        results["receipts_c"] = print_receipts("(c)", env_c)
        (OUT / "envelope-c-approved.json").write_text(
            json.dumps(env_c, indent=2, sort_keys=True) + "\n")

        # ---------------- metering flush + reconcile
        # the flush seals every queued metered call at the public
        # door, one by one — give it real time
        code, out = call(BASE, "POST", "/metering/flush", {}, api_key=api_key,
                         timeout=900)
        recon = out.get("reconcile") or {}
        check("batched metering reconciles (every metered call ledgered "
              "exactly once)", code == 200 and recon.get("ok") is True
              and recon.get("queued") == 0)
        print(f"   metering: ledgered={recon.get('ledgered')} "
              f"receipts={recon.get('receipts')} "
              f"local_fallback={recon.get('local_fallback')}")
        results["metering"] = recon
        results["institution_id"] = rec.get("institution_id")
    finally:
        for p in procs:
            p.terminate()
        for p in procs:
            try:
                p.communicate(timeout=10)
            except Exception:
                p.kill()
    (OUT / "demo-summary.json").write_text(
        json.dumps(results, indent=2, sort_keys=True) + "\n")
    print("\nFIREBREAK DEMO RESULT:",
          "ALL CHECKS PASSED" if not fails else f"FAILURES: {fails}")
    return 0 if not fails else 1


if __name__ == "__main__":
    sys.exit(main())
