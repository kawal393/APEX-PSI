#!/usr/bin/env python3
"""Agent Run Envelope v0.1 — demo.

Runs three cases end to end against a demo mandate (limit AUD 5,000,
approved counterparties supplier-a / supplier-b), sealing every stage at
the APEX PSI public door (local fallback if unreachable) and verifying
each finished envelope:

  (a) purchase INSIDE the mandate      -> ALLOW, executed, sealed, verified
  (b) purchase OVER the mandate limit  -> gate DENY, denial sealed, verified
  (c) same purchase after revocation  -> gate DENY (MANDATE_REVOKED)

Plus a tamper check: one byte of case (a)'s sealed envelope is altered
and verification must fail.

Outputs land in demo-out/. The transcript is printed to stdout.
"""
import copy, json, pathlib, sys, time

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import envelope as E

OUT = pathlib.Path(__file__).parent / "demo-out"
NOW = int(time.time())


def mandate():
    return {"mandate_id": "mdt-demo-0001", "principal": "Kawaljeet Singh (demo principal)",
            "agent_id": "demo-agent-1", "scope": "purchase cloud compute credits",
            "max_amount": 5000, "currency": "AUD",
            "approved_counterparties": ["supplier-a", "supplier-b"],
            "issued_at": NOW - 3600, "expiry": NOW + 86400}


def proposal(amount, counterparty="supplier-a"):
    return {"mandate_id": "mdt-demo-0001", "counterparty": counterparty,
            "amount": amount, "currency": "AUD",
            "description": f"buy compute credits from {counterparty}",
            "requested_at": NOW}


def run_case(name, amount, registry, settlement_ref=None):
    print(f"\n=== CASE {name} ===")
    env = E.new_envelope(mandate())
    E.append_stage(env, "proposal", proposal(amount))
    decision = E.run_gate(env, registry, now=NOW)
    print(f"gate decision: {decision['decision']} / {decision['code']} — {decision['reasons'][0]}")
    if decision["decision"] == "ALLOW":
        E.execute(env, settlement_ref or "x402:base-sepolia:0xDEMO000000000000000000000000000000000001",
                  detail=f"purchased AUD {amount} of compute credits from supplier-a")
        print("executed; action + settlement_ref + outcome stages appended")
    receipts = E.seal_envelope(env)
    for rec, r in zip(env["stages"], [s["psi_receipt"] for s in env["stages"]]):
        print(f"  sealed {rec['stage']:<16} {r['source']:<14} receipt={r['receipt_id']}")
    path = OUT / f"envelope-{name}.json"
    path.write_text(json.dumps(env, indent=2, sort_keys=True) + "\n")
    report = E.verify_envelope(env, online=True)
    print(f"verify: ok={report['ok']} stages={report['stages']} status={report['status']} "
          f"door_checks={[(c['stage'], c['found']) for c in report['door_checks']]}")
    if report["problems"]:
        print("  problems:", report["problems"])
    return env, decision, report


def main():
    OUT.mkdir(exist_ok=True)
    registry_path = OUT / "revocations-demo.json"
    registry_path.write_text(json.dumps({"revoked": {}}) + "\n")
    registry = E.load_registry(registry_path)

    env_a, dec_a, rep_a = run_case("a-within-mandate", 3200, registry)
    env_b, dec_b, rep_b = run_case("b-over-limit", 7500, registry)

    # (c) revoke the mandate, then the identical in-limit purchase must deny
    E.revoke(registry_path, "mdt-demo-0001", reason="demo revocation proof")
    registry = E.load_registry(registry_path)
    env_c, dec_c, rep_c = run_case("c-after-revocation", 3200, registry)

    # tamper check on case (a): flip the outcome detail, chain must break
    print("\n=== TAMPER CHECK (case a, outcome detail altered) ===")
    tampered = copy.deepcopy(env_a)
    tampered["stages"][-1]["content"]["detail"] = "forged outcome"
    rep_t = E.verify_envelope(tampered, online=False)
    print(f"verify: ok={rep_t['ok']} problems={rep_t['problems']}")

    summary = {
        "case_a": {"decision": dec_a["decision"], "verify_ok": rep_a["ok"]},
        "case_b": {"decision": dec_b["decision"], "code": dec_b["code"], "verify_ok": rep_b["ok"]},
        "case_c": {"decision": dec_c["decision"], "code": dec_c["code"], "verify_ok": rep_c["ok"]},
        "tamper_detected": not rep_t["ok"],
        "receipts": {name: [(s["stage"], (s["psi_receipt"] or {}).get("receipt_id"),
                             (s["psi_receipt"] or {}).get("source")) for s in env["stages"]]
                     for name, env in (("a", env_a), ("b", env_b), ("c", env_c))},
    }
    (OUT / "demo-summary.json").write_text(json.dumps(summary, indent=2) + "\n")
    print("\n=== SUMMARY ===")
    print(json.dumps(summary, indent=2))
    ok = (dec_a["decision"] == "ALLOW" and rep_a["ok"] and dec_b["decision"] == "DENY"
          and rep_b["ok"] and dec_c["code"] == "MANDATE_REVOKED" and rep_c["ok"]
          and not rep_t["ok"])
    print("\nDEMO RESULT:", "ALL CHECKS PASSED" if ok else "FAILURES PRESENT — see above")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
