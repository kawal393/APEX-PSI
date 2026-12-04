#!/usr/bin/env python3
"""Agent Run Envelope v0.4 — offline unit checks for the Firebreak
gate (envelope4.py). No door calls: envelopes are verified with
require_sealed=False; live sealing is proven by demo_firebreak.py.

Checks:
  gate: ALLOW / REQUIRE_APPROVAL (amount) / REQUIRE_APPROVAL
        (operation) / DENY stays DENY / SG-013 still denies.
  approval: refused before its turn, wrong signer, wrong proposal
        binding, tampered flag; valid approval issues an
        authorisation; a signed rejection terminates the envelope.
  authorisation: binding digest, consumed / expired / mismatched
        validation.
  states: completed / completed_unsettled / authorised_but_failed
        flows verify; tampered states fail verification.
"""
import base64, pathlib, sys, time

HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE.parent))
sys.path.insert(0, str(HERE.parent / "v0.2"))
sys.path.insert(0, str(HERE.parent / "v0.3"))
sys.path.insert(0, str(HERE))
import envelope2 as E2
import envelope4 as E4
import registries as R

fails = []

def check(name, cond):
    print(f"{'PASS' if cond else 'FAIL'}  {name}")
    if not cond:
        fails.append(name)

NOW = int(time.time())
op_seed, op_pub = E2.generate_keypair()
p_seed, p_pub = E2.generate_keypair()
PRINCIPAL = "Unit Principal (fictional)"
principals_doc = R.sign_registry(
    {PRINCIPAL: {"kid": E2.kid_for(p_pub), "alg": "Ed25519",
                 "public_key": base64.b64encode(p_pub).decode()}},
    R.KIND_PRINCIPALS, "unit-operator", op_seed)
revocations_doc = R.sign_registry({}, R.KIND_REVOCATIONS, "unit-operator", op_seed)


def mandate(mid="mdt-unit-0001", **over):
    m = {"mandate_id": mid, "principal": PRINCIPAL, "agent_id": "unit-agent-1",
         "scope": "unit test payments", "max_amount": 5000, "currency": "AUD",
         "approval_threshold": 1000, "approval_operations": ["refund"],
         "approved_counterparties": ["supplier-a", "supplier-flaky",
                                     "supplier-nosettle"],
         "issued_at": NOW - 60, "expiry": NOW + 86400}
    m.update(over)
    return E2.sign_mandate(m, p_seed)


def proposal(amount, operation="payment", counterparty="supplier-a", mid="mdt-unit-0001"):
    return {"mandate_id": mid, "operation": operation,
            "counterparty": counterparty, "destination": counterparty,
            "amount": amount, "currency": "AUD", "detail": "unit test proposal"}


def gated_env(prop, mdt=None):
    env = E4.new_envelope_v4(mdt or mandate())
    E4.append_stage_v4(env, "proposal", prop)
    decision = E4.run_gate_v4(env, principals_doc, revocations_doc, now=NOW,
                              operator_pub=op_pub)
    return env, decision


# ------------------------------------------------ gate decisions
env, d = gated_env(proposal(800))
check("gate: small payment -> ALLOW/WITHIN_MANDATE",
      d["decision"] == "ALLOW" and d["code"] == "WITHIN_MANDATE"
      and env["status"] == "allowed")

env, d = gated_env(proposal(3200))
check("gate: amount above approval_threshold -> REQUIRE_APPROVAL",
      d["decision"] == "REQUIRE_APPROVAL" and d["code"] == "APPROVAL_REQUIRED"
      and env["status"] == "awaiting_approval")

env, d = gated_env(proposal(300, operation="refund"))
check("gate: listed operation (refund) -> REQUIRE_APPROVAL even when small",
      d["decision"] == "REQUIRE_APPROVAL")

env, d = gated_env(proposal(7500))
check("gate: over max_amount stays DENY/AMOUNT_OVER_LIMIT (never converted)",
      d["decision"] == "DENY" and d["code"] == "AMOUNT_OVER_LIMIT")

m_conflict = mandate()
m_conflict["terms"] = {"expiry": NOW + 999999}   # SG-013 nested conflict
m_conflict = E2.sign_mandate({k: v for k, v in m_conflict.items()
                              if k != "signature"}, p_seed)
env, d = gated_env(proposal(100), mdt=m_conflict)
check("gate: SG-013 nested expiry conflict still DENY/EXPIRY_CONFLICT in v0.4",
      d["decision"] == "DENY" and d["code"] == "EXPIRY_CONFLICT")

# ------------------------------------------------ approval discipline
env, d = gated_env(proposal(3200))
prop_digest = E4.stage_record(env, "proposal")["digest"]
try:
    E4.issue_authorisation(env, now=NOW)
    check("authorisation refused while awaiting approval", False)
except ValueError:
    check("authorisation refused while awaiting approval", True)

n_stages = len(env["stages"])
evil_seed, evil_pub = E2.generate_keypair()
bad = {"approved": True, "proposal_digest": prop_digest,
       "signature": E4.sign_approval(env["envelope_id"], prop_digest, True, evil_seed)}
try:
    E4.apply_approval(env, bad, principals_doc, operator_pub=op_pub)
    check("approval from an unregistered signer refused, envelope unchanged", False)
except ValueError:
    check("approval from an unregistered signer refused, envelope unchanged",
          len(env["stages"]) == n_stages)

wrong_bind = {"approved": True, "proposal_digest": "0" * 64,
              "signature": E4.sign_approval(env["envelope_id"], "0" * 64, True, p_seed)}
try:
    E4.apply_approval(env, wrong_bind, principals_doc, operator_pub=op_pub)
    check("approval bound to a different proposal refused", False)
except ValueError:
    check("approval bound to a different proposal refused",
          len(env["stages"]) == n_stages)

tampered = {"approved": True, "proposal_digest": prop_digest,
            "signature": E4.sign_approval(env["envelope_id"], prop_digest, False, p_seed)}
try:
    E4.apply_approval(env, tampered, principals_doc, operator_pub=op_pub)
    check("approval with tampered approved-flag refused (signature covers it)", False)
except ValueError:
    check("approval with tampered approved-flag refused (signature covers it)",
          len(env["stages"]) == n_stages)

good = {"approved": True, "proposal_digest": prop_digest,
        "signature": E4.sign_approval(env["envelope_id"], prop_digest, True, p_seed)}
content = E4.apply_approval(env, good, principals_doc, operator_pub=op_pub)
auth = E4.issue_authorisation(env, now=NOW)
check("valid principal approval recorded; authorisation issued and bound",
      content["approved"] is True and env["status"] == "authorised"
      and auth["binding_digest"] == E4.binding_digest(
          E4.stage_content(env, "mandate"), E4.stage_content(env, "proposal"))
      and auth["single_use"] is True and auth["expires_at"] == NOW + 120)

env2, d2 = gated_env(proposal(3200))
pd2 = E4.stage_record(env2, "proposal")["digest"]
rej = {"approved": False, "proposal_digest": pd2,
       "signature": E4.sign_approval(env2["envelope_id"], pd2, False, p_seed)}
E4.apply_approval(env2, rej, principals_doc, operator_pub=op_pub)
try:
    E4.issue_authorisation(env2, now=NOW)
    refused = False
except ValueError:
    refused = True
check("signed rejection terminates the envelope; no authorisation",
      env2["status"] == "approval_rejected" and refused
      and env2["stages"][-1]["stage"] == "approval")

# ------------------------------------------------ authorisation validation
rec = {"consumed": False, "expires_at": NOW + 120, "binding_digest": "abc"}
check("validate_execution: live + bound -> ok",
      E4.validate_execution(rec, "abc", now=NOW)[0] is True)
check("validate_execution: consumed -> AUTHORISATION_CONSUMED",
      E4.validate_execution({**rec, "consumed": True}, "abc", now=NOW)[1]
      == "AUTHORISATION_CONSUMED")
check("validate_execution: expired -> AUTHORISATION_EXPIRED",
      E4.validate_execution(rec, "abc", now=NOW + 121)[1] == "AUTHORISATION_EXPIRED")
check("validate_execution: wrong operation -> AUTHORISATION_BINDING_MISMATCH",
      E4.validate_execution(rec, "xyz", now=NOW)[1]
      == "AUTHORISATION_BINDING_MISMATCH")
check("validate_execution: unknown -> AUTHORISATION_UNKNOWN",
      E4.validate_execution(None, "abc", now=NOW)[1] == "AUTHORISATION_UNKNOWN")

# ------------------------------------------------ chain + states
env3, d3 = gated_env(proposal(800))
try:
    E4.append_stage_v4(env3, "execution", {"status": "executed"})
    check("chain: proposal -> execution transition refused", False)
except ValueError:
    check("chain: proposal -> execution transition refused", True)

def finish(env, exec_status, settled=None):
    E4.issue_authorisation(env, now=NOW)
    E4.append_execution(env, {"execution_id": "pex-unit", "status": exec_status,
                              "executed_at": NOW})
    if exec_status == "executed":
        E4.append_settlement(env, {"settlement_ref": "pay-unit" if settled else None,
                                   "status": "settled" if settled else "not_settled",
                                   "amount": 800, "currency": "AUD"})
    E4.append_outcome(env)
    return E4.verify_envelope_v4(env, online=False, require_sealed=False)

envA, _ = gated_env(proposal(800))
repA = finish(envA, "executed", settled=True)
check("states: completed flow verifies (settlement_state=settled)",
      repA["ok"] and envA["status"] == "completed")

envB, _ = gated_env(proposal(800, counterparty="supplier-nosettle"))
repB = finish(envB, "executed", settled=False)
check("states: authorised-but-not-settled flow verifies as its own state",
      repB["ok"] and envB["status"] == "completed_unsettled"
      and E4.stage_content(envB, "outcome")["settlement_state"] == "not_settled")

envC, _ = gated_env(proposal(800, counterparty="supplier-flaky"))
repC = finish(envC, "failed")
check("states: authorised-but-failed flow verifies; no settlement stage exists",
      repC["ok"] and envC["status"] == "authorised_but_failed"
      and E4.stage_content(envC, "settlement") is None)

envT, _ = gated_env(proposal(800, counterparty="supplier-nosettle"))
finish(envT, "executed", settled=False)
E4.stage_content(envT, "outcome")["settlement_state"] = "settled"  # tamper
repT = E4.verify_envelope_v4(envT, online=False, require_sealed=False)
check("states: tampered outcome state fails verification",
      not repT["ok"] and any("digest mismatch" in p or "disagree" in p
                             for p in repT["problems"]))

print(f"\nFIREBREAK UNIT RESULT: {'ALL CHECKS PASSED' if not fails else 'FAILURES: ' + str(fails)}")
sys.exit(0 if not fails else 1)
