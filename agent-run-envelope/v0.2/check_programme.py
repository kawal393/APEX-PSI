#!/usr/bin/env python3
"""Free-programme proof: two fictional institutions, hash-only keys,
metered use with door receipts.

Self-contained: spawns the gateway service on port 8794 with a fresh
state dir (v0.2/programme-out/state), registers TWO fictional
institutions, makes a known number of authenticated calls with each,
stops the service, then audits the state files directly:

  - institutions.json holds key_hash (64-hex SHA-256) and no raw key;
  - NEITHER raw API key appears anywhere in ANY state file (full-text
    scan of the whole state dir);
  - usage-ledger.jsonl line counts per institution equal the calls
    actually made, and every line carries a public-door receipt_id.

Prints PASS/FAIL per check; exits non-zero on failure. Raw keys are
held in memory only and never printed (hash prefixes only).
"""
import json, pathlib, shutil, subprocess, sys, time, urllib.request, urllib.error

HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE / "sdk" / "python"))
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent))
from apex_envelope_sdk import ApexEnvelopeClient
import envelope2 as E2
import programme

PORT = 8794
BASE = f"http://127.0.0.1:{PORT}"
fails = []


def check(name, cond):
    print(f"{'PASS' if cond else 'FAIL'}  {name}")
    if not cond:
        fails.append(name)


def wait_up(timeout=30):
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            urllib.request.urlopen(BASE + "/usage", timeout=2)
            return True
        except urllib.error.HTTPError:
            return True
        except Exception:
            time.sleep(0.3)
    return False


def main():
    state = HERE / "programme-out" / "state"
    if state.exists():
        shutil.rmtree(state)
    state.mkdir(parents=True)
    principal = "Programme Demo Principal (fictional)"
    seed, pub = E2.generate_keypair()
    reg = {"principals": {}}
    E2.register_principal(reg, principal, pub)
    (state / "principals.json").write_text(json.dumps(reg, indent=2) + "\n")

    proc = subprocess.Popen([sys.executable, str(HERE / "gateway_service.py"),
                             "--port", str(PORT), "--state-dir", str(state)],
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    raw_keys = {}
    try:
        check("service starts", wait_up())
        anon = ApexEnvelopeClient(BASE)
        a = anon.register("Aurora Grid Analytics (fictional)", "hello@aurora-grid.example", "energy")
        b = anon.register("Harbourline Legal Tech (fictional)", "team@harbourline.example", "legaltech")
        raw_keys = {a["institution_id"]: a["api_key"], b["institution_id"]: b["api_key"]}
        check("two fictional institutions registered", len(raw_keys) == 2)
        ca = ApexEnvelopeClient(BASE, api_key=a["api_key"])
        cb = ApexEnvelopeClient(BASE, api_key=b["api_key"])

        now = int(time.time())
        mandate = {"mandate_id": "mdt-prog-0001", "principal": principal,
                   "agent_id": "prog-agent", "scope": "purchase data feeds",
                   "max_amount": 5000, "currency": "AUD",
                   "approved_counterparties": ["supplier-a"],
                   "issued_at": now - 60, "expiry": now + 86400}
        signed = E2.sign_mandate(mandate, seed)
        env = ca.create_envelope(signed)                       # A call 1
        ca.propose(env["envelope_id"], {"mandate_id": "mdt-prog-0001",
                                        "counterparty": "supplier-a", "amount": 1000,
                                        "currency": "AUD", "description": "data feed",
                                        "requested_at": now})  # A call 2
        out = ca.gate(env["envelope_id"])                      # A call 3
        check("institution A flow reaches ALLOW", out["decision"]["decision"] == "ALLOW")
        cb.create_envelope(signed)                             # B call 1
        cb.usage()                                             # B call 2
        expected = {a["institution_id"]: 3, b["institution_id"]: 2}
    finally:
        proc.terminate()
        try:
            proc.communicate(timeout=10)
        except Exception:
            proc.kill()

    # ---- audit the state files directly (service stopped)
    store = programme.ProgrammeStore(state)
    insts = {i["institution_id"]: i for i in store.institutions()}
    check("store holds both institutions", set(insts) == set(raw_keys))
    import re
    check("stored credentials are SHA-256 hashes only",
          all(re.fullmatch(r"[0-9a-f]{64}", i["key_hash"]) for i in insts.values()))
    check("stored hash matches the issued key (hash-only verification works)",
          all(insts[iid]["key_hash"] == programme.hash_key(k) for iid, k in raw_keys.items()))
    blob = ""
    for p in sorted(state.rglob("*")):
        if p.is_file():
            blob += p.read_text(errors="replace")
    check("no raw API key appears in any state file",
          all(k not in blob for k in raw_keys.values()))
    print("  key hash prefixes:", {iid: insts[iid]["key_hash"][:12] for iid in insts})

    ledger = store.usage_ledger()
    per = {}
    for line in ledger:
        per[line["institution_id"]] = per.get(line["institution_id"], 0) + 1
    check("ledger counts equal calls made per institution", per == expected)
    check("every metered use carries a public-door receipt",
          all(l.get("receipt_id") and l.get("source") == "public-door" for l in ledger))
    summary = store.usage_summary()
    print(f"  ledger: {len(ledger)} lines; per-institution: "
          f"{ {iid: {'calls': per[iid], 'receipts': len(summary['institutions'][iid]['receipt_ids'])} for iid in per} }")
    print("  receipt ids:", [l["receipt_id"] for l in ledger])

    print("\nPROGRAMME RESULT:", "ALL PASSED" if not fails else f"FAILURES: {fails}")
    return 0 if not fails else 1


if __name__ == "__main__":
    sys.exit(main())
