#!/usr/bin/env python3
"""Unit checks for the v0.3 signed registries (offline, no door calls).

Required cases (from the build order), for BOTH registries:
  - valid signed registry            -> accepted
  - tampered entry                   -> refused
  - wrong signer                     -> refused (operator key pinned)
  - unsigned registry                -> refused
Plus gate integration through envelope3.gate_check_v3:
  - valid registries + signed mandate, in-mandate -> ALLOW
  - valid revocation registry with the mandate revoked -> MANDATE_REVOKED
  - revocation entry REMOVED by tampering (the un-revoke attack)
    -> DENY / REGISTRY_UNTRUSTED (fail-closed: everything stops)
  - unsigned v0.2-shape key registry -> DENY / REGISTRY_UNTRUSTED
Exits non-zero on any failure.
"""
import copy, pathlib, sys, time

HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE.parent))
sys.path.insert(0, str(HERE.parent / "v0.2"))
sys.path.insert(0, str(HERE))
import envelope2 as E2
import registries as R
import envelope3 as E3

NOW = int(time.time())
PRINCIPAL = "Registry Demo Principal (fictional)"
fails = []


def check(name, cond):
    print(f"{'PASS' if cond else 'FAIL'}  {name}")
    if not cond:
        fails.append(name)


op_seed, op_pub = E2.generate_keypair()
atk_seed, atk_pub = E2.generate_keypair()
p_seed, p_pub = E2.generate_keypair()

reg_tmp = {"principals": {}}
E2.register_principal(reg_tmp, PRINCIPAL, p_pub)
principal_entries = reg_tmp["principals"]

prin_doc = R.sign_registry(principal_entries, R.KIND_PRINCIPALS, "operator", op_seed)
rev_doc = R.sign_registry({}, R.KIND_REVOCATIONS, "operator", op_seed)
rev_doc_revoked = R.sign_registry(
    {"mdt-v03-0001": {"revoked_at": NOW, "reason": "unit check"}},
    R.KIND_REVOCATIONS, "operator", op_seed)

# ---- principals registry: the four required cases
ok, code, _ = R.verify_registry(prin_doc, R.KIND_PRINCIPALS, op_pub)
check("principals: valid signed registry accepted", ok and code == "REGISTRY_OK")

tampered = copy.deepcopy(prin_doc)
tampered["entries"][PRINCIPAL]["public_key"] = \
    tampered["entries"][PRINCIPAL]["public_key"][:-2] + "AA"
ok, code, _ = R.verify_registry(tampered, R.KIND_PRINCIPALS, op_pub)
check("principals: tampered entry refused", not ok and code == "REGISTRY_SIGNATURE_INVALID")

wrong_signer = R.sign_registry(principal_entries, R.KIND_PRINCIPALS, "attacker", atk_seed)
ok, code, _ = R.verify_registry(wrong_signer, R.KIND_PRINCIPALS, op_pub)
check("principals: wrong signer refused (operator key pinned)",
      not ok and code == "REGISTRY_SIGNER_UNTRUSTED")

ok, code, _ = R.verify_registry({"principals": principal_entries}, R.KIND_PRINCIPALS, op_pub)
check("principals: unsigned (v0.2-shape) registry refused",
      not ok and code == "REGISTRY_UNSIGNED")

ok, code, _ = R.verify_registry(prin_doc, R.KIND_REVOCATIONS, op_pub)
check("principals doc presented as revocations refused (kind)",
      not ok and code == "REGISTRY_KIND_MISMATCH")

# ---- revocations registry: the four required cases
ok, code, _ = R.verify_registry(rev_doc_revoked, R.KIND_REVOCATIONS, op_pub)
check("revocations: valid signed registry accepted", ok and code == "REGISTRY_OK")

tampered_rev = copy.deepcopy(rev_doc_revoked)
del tampered_rev["entries"]["mdt-v03-0001"]     # the un-revoke attack
ok, code, _ = R.verify_registry(tampered_rev, R.KIND_REVOCATIONS, op_pub)
check("revocations: entry removed by tampering refused",
      not ok and code == "REGISTRY_SIGNATURE_INVALID")

wrong_signer_rev = R.sign_registry({}, R.KIND_REVOCATIONS, "attacker", atk_seed)
ok, code, _ = R.verify_registry(wrong_signer_rev, R.KIND_REVOCATIONS, op_pub)
check("revocations: wrong signer refused (operator key pinned)",
      not ok and code == "REGISTRY_SIGNER_UNTRUSTED")

ok, code, _ = R.verify_registry({"revoked": {}}, R.KIND_REVOCATIONS, op_pub)
check("revocations: unsigned (v0.1-shape) registry refused",
      not ok and code == "REGISTRY_UNSIGNED")

# ---- gate integration
def base_mandate():
    return {"mandate_id": "mdt-v03-0001", "principal": PRINCIPAL,
            "agent_id": "registry-demo-agent", "scope": "purchase cloud compute credits",
            "max_amount": 5000, "currency": "AUD",
            "approved_counterparties": ["supplier-a", "supplier-b"],
            "issued_at": NOW - 3600, "expiry": NOW + 86400}


def proposal(amount=3200):
    return {"mandate_id": "mdt-v03-0001", "counterparty": "supplier-a",
            "amount": amount, "currency": "AUD",
            "description": "buy compute credits", "requested_at": NOW}


signed = E2.sign_mandate(base_mandate(), p_seed)

d = E3.gate_check_v3(signed, proposal(), prin_doc, rev_doc, now=NOW, operator_pub=op_pub)
check("gate: valid registries + signed mandate -> ALLOW/WITHIN_MANDATE",
      d["decision"] == "ALLOW" and d["code"] == "WITHIN_MANDATE")

d = E3.gate_check_v3(signed, proposal(), prin_doc, rev_doc_revoked, now=NOW,
                     operator_pub=op_pub)
check("gate: mandate in signed revocation registry -> DENY/MANDATE_REVOKED",
      d["decision"] == "DENY" and d["code"] == "MANDATE_REVOKED")

d = E3.gate_check_v3(signed, proposal(), prin_doc, tampered_rev, now=NOW,
                     operator_pub=op_pub)
check("gate: tampered revocation registry -> DENY/REGISTRY_UNTRUSTED (fail-closed)",
      d["decision"] == "DENY" and d["code"] == "REGISTRY_UNTRUSTED")

d = E3.gate_check_v3(signed, proposal(), {"principals": principal_entries}, rev_doc,
                     now=NOW, operator_pub=op_pub)
check("gate: unsigned principal registry -> DENY/REGISTRY_UNTRUSTED",
      d["decision"] == "DENY" and d["code"] == "REGISTRY_UNTRUSTED")

d = E3.gate_check_v3(signed, proposal(amount=7500), prin_doc, rev_doc, now=NOW,
                     operator_pub=op_pub)
check("gate: v0.2 checks still run after registry verification (over-limit)",
      d["decision"] == "DENY" and d["code"] == "AMOUNT_OVER_LIMIT")

print(f"\nSIGNED REGISTRIES RESULT: {14 - len(fails)}/14 passed"
      if not fails else f"\nSIGNED REGISTRIES RESULT: FAILURES: {fails}")
sys.exit(0 if not fails else 1)
