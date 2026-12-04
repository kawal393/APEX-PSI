#!/usr/bin/env python3
"""Unit checks for the v0.2 signature-first gate (offline, no door calls).

Required cases (from the build order):
  - valid signature + in-mandate proposal          -> ALLOW
  - mandate body tampered after signing            -> DENY / SIGNATURE_INVALID
  - signature made with the wrong key              -> DENY / SIGNATURE_INVALID
  - unsigned mandate                               -> DENY / SIGNATURE_MISSING
Plus the consistency cases:
  - unregistered principal (self-issued key)       -> DENY / SIGNATURE_INVALID
  - signature checked BEFORE terms: a tampered mandate whose proposal
    is ALSO over limit still denies with SIGNATURE_INVALID (order proof)
  - SG-013 regression: validly signed mandate whose nested expiry
    conflicts                                  -> DENY / EXPIRY_CONFLICT
  - v0.1 regressions still hold under v0.2: revoked signed mandate ->
    MANDATE_REVOKED; over-limit signed mandate -> AMOUNT_OVER_LIMIT
  - run_gate_v2 appends the step-0 DENY as a policy_decision stage and
    the envelope terminates there, schema-valid as a 0.2 envelope.
Exits non-zero on any failure.
"""
import copy, json, pathlib, sys, time

sys.path.insert(0, str(pathlib.Path(__file__).parent))
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent))
import envelope as E
import envelope2 as E2
import ed25519

NOW = int(time.time())
PRINCIPAL = "Demo Principal (fictional)"
fails = []


def check(name, cond):
    print(f"{'PASS' if cond else 'FAIL'}  {name}")
    if not cond:
        fails.append(name)


seed, pub = E2.generate_keypair()
attacker_seed, attacker_pub = E2.generate_keypair()
KEYREG = {"principals": {}}
E2.register_principal(KEYREG, PRINCIPAL, pub)
REG = {"revoked": {}}


def base_mandate():
    return {"mandate_id": "mdt-v02-0001", "principal": PRINCIPAL,
            "agent_id": "demo-agent-1", "scope": "purchase cloud compute credits",
            "max_amount": 5000, "currency": "AUD",
            "approved_counterparties": ["supplier-a", "supplier-b"],
            "issued_at": NOW - 3600, "expiry": NOW + 86400}


def proposal(amount=3200, counterparty="supplier-a"):
    return {"mandate_id": "mdt-v02-0001", "counterparty": counterparty,
            "amount": amount, "currency": "AUD",
            "description": "buy compute credits", "requested_at": NOW}


signed = E2.sign_mandate(base_mandate(), seed)

# 1. valid signature, in-mandate -> ALLOW
d = E2.gate_check_v2(signed, proposal(), REG, KEYREG, now=NOW)
check("valid signature + in-mandate proposal -> ALLOW/WITHIN_MANDATE",
      d["decision"] == "ALLOW" and d["code"] == "WITHIN_MANDATE")

# 2. tampered body after signing (limit raised) -> SIGNATURE_INVALID
tampered = copy.deepcopy(signed)
tampered["max_amount"] = 500000
d = E2.gate_check_v2(tampered, proposal(amount=6000), REG, KEYREG, now=NOW)
check("tampered mandate body -> DENY/SIGNATURE_INVALID",
      d["decision"] == "DENY" and d["code"] == "SIGNATURE_INVALID")

# 2b. order proof: tampered mandate + over-limit proposal still reports
# the signature failure, not the amount failure (signature runs first)
check("signature is evaluated before amount (order proof)",
      d["code"] == "SIGNATURE_INVALID")

# 3. wrong key signs (kid forced to the registered kid, key is attacker's)
wrong = E2.sign_mandate(base_mandate(), attacker_seed, kid=E2.kid_for(pub))
# embed attacker's pubkey would mismatch registry; also test pure wrong-key
# with the registered pubkey field forged to match:
forged = copy.deepcopy(wrong)
forged["signature"]["public_key"] = signed["signature"]["public_key"]
d = E2.gate_check_v2(wrong, proposal(), REG, KEYREG, now=NOW)
check("attacker key + attacker pubkey embedded -> DENY/SIGNATURE_INVALID",
      d["decision"] == "DENY" and d["code"] == "SIGNATURE_INVALID")
d = E2.gate_check_v2(forged, proposal(), REG, KEYREG, now=NOW)
check("attacker signature with forged pubkey field -> DENY/SIGNATURE_INVALID",
      d["decision"] == "DENY" and d["code"] == "SIGNATURE_INVALID")

# 4. unsigned mandate -> SIGNATURE_MISSING
d = E2.gate_check_v2(base_mandate(), proposal(), REG, KEYREG, now=NOW)
check("unsigned mandate -> DENY/SIGNATURE_MISSING",
      d["decision"] == "DENY" and d["code"] == "SIGNATURE_MISSING")

# 5. self-issued key, principal not in registry -> SIGNATURE_INVALID
stranger = E2.sign_mandate({**base_mandate(), "principal": "Unregistered Principal"},
                           attacker_seed)
d = E2.gate_check_v2(stranger, proposal(), REG, KEYREG, now=NOW)
check("unregistered principal -> DENY/SIGNATURE_INVALID",
      d["decision"] == "DENY" and d["code"] == "SIGNATURE_INVALID")

# 6. SG-013 regression: validly signed, nested expiry conflict -> EXPIRY_CONFLICT
conflicted = base_mandate()
conflicted["terms"] = {"expiry": NOW - 10}          # disagrees with top-level expiry
signed_conflicted = E2.sign_mandate(conflicted, seed)
d = E2.gate_check_v2(signed_conflicted, proposal(), REG, KEYREG, now=NOW)
check("signed mandate with SG-013 nested expiry conflict -> DENY/EXPIRY_CONFLICT",
      d["decision"] == "DENY" and d["code"] == "EXPIRY_CONFLICT")

# 7. v0.1 regressions under v0.2
reg_revoked = {"revoked": {"mdt-v02-0001": {"revoked_at": NOW, "reason": "test"}}}
d = E2.gate_check_v2(signed, proposal(), reg_revoked, KEYREG, now=NOW)
check("signed + revoked -> DENY/MANDATE_REVOKED",
      d["decision"] == "DENY" and d["code"] == "MANDATE_REVOKED")
d = E2.gate_check_v2(signed, proposal(amount=7500), REG, KEYREG, now=NOW)
check("signed + over-limit -> DENY/AMOUNT_OVER_LIMIT",
      d["decision"] == "DENY" and d["code"] == "AMOUNT_OVER_LIMIT")

# 8. run_gate_v2: step-0 DENY lands as policy_decision; envelope ends there;
#    validates against the v0.2 schema.
env = E2.new_envelope_v2(base_mandate())   # unsigned on purpose
E.append_stage(env, "proposal", proposal())
d = E2.run_gate_v2(env, REG, KEYREG, now=NOW)
check("run_gate_v2 unsigned -> DENY/SIGNATURE_MISSING appended",
      d["code"] == "SIGNATURE_MISSING" and env["status"] == "denied"
      and env["stages"][-1]["stage"] == "policy_decision" and len(env["stages"]) == 3)
try:
    import jsonschema
    schema = json.loads((pathlib.Path(__file__).parent / "envelope.schema.v0.2.json").read_text())
    jsonschema.validate(env, schema)
    check("denied v0.2 envelope validates against envelope.schema.v0.2.json", True)
except Exception as e:
    check(f"denied v0.2 envelope validates against schema (error: {e})", False)

print("\nSIGNATURE GATE RESULT:", "ALL PASSED" if not fails else f"FAILURES: {fails}")
sys.exit(0 if not fails else 1)
