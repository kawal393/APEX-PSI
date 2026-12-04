#!/usr/bin/env python3
"""Smoke test: Python SDK against the local gateway service.

Self-contained: spawns gateway_service.py on --port with a fresh state
dir under v0.2/smoke-out/python-sdk-state, registers a FICTIONAL
institution, then runs the full ALLOW path with a signed mandate:
create -> propose -> gate (ALLOW) -> execute -> seal -> verify, and
checks the usage ledger counted the calls. Prints PASS/FAIL per check;
exits non-zero on any failure. The raw API key is never printed (only
its length and the stored hash prefix).
"""
import argparse, json, pathlib, subprocess, sys, time, urllib.request, urllib.error

HERE = pathlib.Path(__file__).parent
V02 = HERE.parent.parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(V02))
sys.path.insert(0, str(V02.parent))
from apex_envelope_sdk import ApexEnvelopeClient, GatewayError
import envelope2 as E2

fails = []


def check(name, cond):
    print(f"{'PASS' if cond else 'FAIL'}  {name}")
    if not cond:
        fails.append(name)


def wait_up(port, timeout=30):
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            urllib.request.urlopen(f"http://127.0.0.1:{port}/usage", timeout=2)
            return True
        except urllib.error.HTTPError:
            return True   # any HTTP response (401 included) means the server is up
        except Exception:
            time.sleep(0.3)
    return False


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8792)
    a = ap.parse_args()
    state = V02 / "smoke-out" / "python-sdk-state"
    import shutil
    if state.exists():
        shutil.rmtree(state)
    state.mkdir(parents=True)

    # operator side: a demo principal + trusted key registry in state
    principal = "SDK Demo Principal (fictional)"
    seed, pub = E2.generate_keypair()
    reg = {"principals": {}}
    E2.register_principal(reg, principal, pub)
    (state / "principals.json").write_text(json.dumps(reg, indent=2) + "\n")

    proc = subprocess.Popen(
        [sys.executable, str(V02 / "gateway_service.py"), "--port", str(a.port),
         "--state-dir", str(state)],
        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        check("service starts", wait_up(a.port))
        base = f"http://127.0.0.1:{a.port}"
        anon = ApexEnvelopeClient(base)
        try:
            anon.usage()
            check("unauthenticated call rejected (401)", False)
        except GatewayError as e:
            check("unauthenticated call rejected (401)", e.status == 401)

        rec = anon.register("PySDK Test Pty Ltd (fictional)", "ops@pysdk-test.example", "fintech")
        check("institution registered", bool(rec.get("institution_id") and rec.get("api_key")))
        print(f"  institution_id={rec['institution_id']} api_key_len={len(rec['api_key'])} (raw key not printed)")
        c = ApexEnvelopeClient(base, api_key=rec["api_key"])

        now = int(time.time())
        mandate = {"mandate_id": "mdt-sdk-py-0001", "principal": principal,
                   "agent_id": "sdk-agent-1", "scope": "purchase cloud compute credits",
                   "max_amount": 5000, "currency": "AUD",
                   "approved_counterparties": ["supplier-a", "supplier-b"],
                   "issued_at": now - 60, "expiry": now + 86400}
        signed = E2.sign_mandate(mandate, seed)
        env = c.create_envelope(signed)
        eid = env["envelope_id"]
        check("envelope created at version 0.2", env["envelope_version"] == "0.2" and len(env["stages"]) == 1)
        c.propose(eid, {"mandate_id": "mdt-sdk-py-0001", "counterparty": "supplier-a",
                        "amount": 3200, "currency": "AUD",
                        "description": "buy compute credits", "requested_at": now})
        out = c.gate(eid)
        check("gate ALLOW for signed in-mandate proposal",
              out["decision"]["decision"] == "ALLOW" and out["decision"]["code"] == "WITHIN_MANDATE")
        c.execute(eid, "x402:base-sepolia:0xSDKPY000000000000000000000000000000001",
                  detail="sdk smoke: purchased compute credits")
        sealed = c.seal(eid)
        receipts = [s["psi_receipt"] for s in sealed["envelope"]["stages"]]
        check("all 6 stages sealed at the public door",
              len(receipts) == 6 and all(r and r.get("source") == "public-door" for r in receipts))
        print("  receipts:", [r["receipt_id"] for r in receipts])
        report = c.verify(eid)
        check("service verify ok (chain + door)", report["ok"] is True)
        usage = c.usage()
        mine = usage["institutions"].get(rec["institution_id"], {})
        check("usage metered: every authenticated call counted with door receipts",
              mine.get("calls", 0) >= 7 and len(mine.get("receipt_ids", [])) == mine.get("calls"))
        print(f"  usage for institution: calls={mine.get('calls')} receipts={len(mine.get('receipt_ids', []))}")
    finally:
        proc.terminate()
        try:
            out_log = proc.communicate(timeout=10)[0]
        except Exception:
            proc.kill(); out_log = ""
    print("\nPYTHON SDK SMOKE RESULT:", "ALL PASSED" if not fails else f"FAILURES: {fails}")
    return 0 if not fails else 1


if __name__ == "__main__":
    sys.exit(main())
