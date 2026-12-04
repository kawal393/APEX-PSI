#!/usr/bin/env python3
"""APEX PSI Agent Run Envelope v0.4 — the Firebreak gate.

Builds on v0.3 (../v0.3/envelope3.py) without modifying it: same
signed-registry verification first, same mandate signature check,
same v0.1 checks in their order, same door sealing. v0.4 changes
WHAT the gate can decide and WHAT an envelope can prove:

  1. THREE DECISIONS. The v0.4 gate returns ALLOW, DENY, or
     REQUIRE_APPROVAL. A proposal the mandate permits but marks for
     a human — amount above the mandate's `approval_threshold`, or
     an operation listed in the mandate's `approval_operations` —
     parks at REQUIRE_APPROVAL. It proceeds only when an approval
     signed by the principal's registered key, bound to the exact
     proposal stage digest, is presented. Approvals and denials are
     both appended to the chain and sealed.

  2. ONE-TIME AUTHORISATION. An ALLOW (or an approved
     REQUIRE_APPROVAL) issues an authorisation bound to the exact
     operation: operation + parameters + destination, hashed into a
     binding digest carried in the chain. Authorisations carry a
     short expiry and are single-use; the gateway-side record
     (gateway_service4.py) enforces consumption, expiry and
     idempotency — see validate_execution() for the pure checks.

  3. SEPARATE STATE STAGES. Authorisation, execution and settlement
     are distinct stages with distinct states. An execution that
     fails produces NO settlement stage and an outcome whose
     settlement_state is "not_attempted"; an execution that succeeds
     without settlement confirmation produces a settlement stage
     with status "not_settled" and an outcome of
     "completed_unsettled". The states are never merged, and
     verify_envelope_v4() checks their consistency.

Stage order (transitions enforced by append_stage_v4):

    mandate -> proposal -> policy_decision
    policy_decision -> approval        (REQUIRE_APPROVAL only)
    policy_decision -> authorisation   (ALLOW only)
    approval -> authorisation          (approved only)
    authorisation -> execution
    execution -> settlement            (execution succeeded)
    execution -> outcome               (execution failed)
    settlement -> outcome

Envelope version is "0.4". Digests, canonical form and door sealing
are v0.1's, unchanged.
"""
import base64, hashlib, pathlib, sys, time, uuid

sys.path.insert(0, str(pathlib.Path(__file__).parent.parent))
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "v0.2"))
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "v0.3"))
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import envelope as E            # v0.1 (chain primitives, door, canonical)
import envelope2 as E2          # v0.2 (Ed25519, kid derivation)
import envelope3 as E3          # v0.3 (signed-registry gate)
import registries as R          # v0.3 (signed registries)
import ed25519                  # v0.2 pure-Python Ed25519

ENVELOPE_VERSION = "0.4"
APPROVAL_PREFIX = b"APEX-ENVELOPE-APPROVAL-V1\n"
DEFAULT_AUTH_TTL_SECONDS = 120

TRANSITIONS = {
    None: {"mandate"},
    "mandate": {"proposal"},
    "proposal": {"policy_decision"},
    "policy_decision": {"approval", "authorisation"},
    "approval": {"authorisation"},
    "authorisation": {"execution"},
    "execution": {"settlement", "outcome"},
    "settlement": {"outcome"},
    "outcome": set(),
}

STAGES_V4 = ["mandate", "proposal", "policy_decision", "approval",
             "authorisation", "execution", "settlement", "outcome"]


# ---------------------------------------------------------------- chain

def new_envelope_v4(mandate: dict) -> dict:
    env = {"envelope_version": ENVELOPE_VERSION,
           "envelope_id": "env-" + uuid.uuid4().hex[:16],
           "created_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
           "status": "open", "stages": [], "head_digest": None}
    append_stage_v4(env, "mandate", mandate)
    return env


def append_stage_v4(env: dict, stage: str, content: dict) -> dict:
    last = env["stages"][-1]["stage"] if env["stages"] else None
    if stage not in TRANSITIONS[last]:
        raise ValueError(f"stage transition violation: {last} -> {stage}")
    prev = env["stages"][-1]["digest"] if env["stages"] else None
    rec = {"stage": stage, "content": content, "prev_digest": prev,
           "digest": E.stage_digest(stage, content, prev), "psi_receipt": None}
    env["stages"].append(rec)
    env["head_digest"] = rec["digest"]
    return rec


def stage_content(env: dict, stage: str):
    for s in env["stages"]:
        if s["stage"] == stage:
            return s["content"]
    return None


def stage_record(env: dict, stage: str):
    for s in env["stages"]:
        if s["stage"] == stage:
            return s
    return None


# ---------------------------------------------------------------- gate

def gate_check_v4(mandate: dict, proposal: dict,
                  principals_doc: dict, revocations_doc: dict,
                  now: int = None, operator_pub: bytes = None) -> dict:
    """v0.4 gate: the full v0.3 gate, then the approval rule.

    The v0.3 gate decides DENY or ALLOW. v0.4 converts an ALLOW into
    REQUIRE_APPROVAL when the mandate marks the proposal for a human:
    amount above `approval_threshold`, or the proposal's operation
    listed in `approval_operations`. A DENY is never converted.
    """
    now = int(time.time()) if now is None else now
    decision = E3.gate_check_v3(mandate, proposal, principals_doc,
                                revocations_doc, now=now,
                                operator_pub=operator_pub)
    if decision["decision"] != "ALLOW":
        return decision
    triggers = []
    threshold = mandate.get("approval_threshold")
    if threshold is not None and proposal.get("amount") is not None \
            and proposal["amount"] > threshold:
        triggers.append(
            f"amount {proposal['amount']} exceeds the mandate's approval "
            f"threshold {threshold} (within the limit {mandate.get('max_amount')}, "
            "but a human must approve)")
    ops = mandate.get("approval_operations") or []
    if proposal.get("operation") in ops:
        triggers.append(
            f"operation {proposal.get('operation')!r} is listed in the "
            "mandate's approval_operations")
    if not triggers:
        return decision
    return {"decision": "REQUIRE_APPROVAL", "code": "APPROVAL_REQUIRED",
            "checked_at": now, "mandate_id": mandate.get("mandate_id"),
            "reasons": decision["reasons"] + triggers,
            "proposal_summary": decision["proposal_summary"]}


def run_gate_v4(env: dict, principals_doc: dict, revocations_doc: dict,
                now: int = None, operator_pub: bytes = None) -> dict:
    stages = {s["stage"]: s["content"] for s in env["stages"]}
    if "mandate" not in stages or "proposal" not in stages:
        raise ValueError("gate needs mandate and proposal stages first")
    if "policy_decision" in stages:
        raise ValueError("gate has already run on this envelope")
    decision = gate_check_v4(stages["mandate"], stages["proposal"],
                             principals_doc, revocations_doc,
                             now=now, operator_pub=operator_pub)
    append_stage_v4(env, "policy_decision", decision)
    env["status"] = {"ALLOW": "allowed", "DENY": "denied",
                     "REQUIRE_APPROVAL": "awaiting_approval"}[decision["decision"]]
    return decision


# ---------------------------------------------------------------- approval

def approval_preimage(envelope_id: str, proposal_digest: str, approved: bool) -> bytes:
    body = {"envelope_id": envelope_id, "proposal_digest": proposal_digest,
            "approved": bool(approved)}
    return APPROVAL_PREFIX + E.canonical(body)


def sign_approval(envelope_id: str, proposal_digest: str, approved: bool,
                  seed: bytes, kid: str = None) -> dict:
    """A principal's signed approval (or rejection) of one proposal."""
    pub = ed25519.publickey(seed)
    sig = ed25519.sign(approval_preimage(envelope_id, proposal_digest, approved), seed)
    return {"alg": "Ed25519", "kid": kid or E2.kid_for(pub),
            "sig": base64.b64encode(sig).decode(),
            "public_key": base64.b64encode(pub).decode()}


def verify_approval(env: dict, approval: dict, principals_doc: dict,
                    operator_pub: bytes = None):
    """Verify a presented approval against the signed principal
    registry. Returns (ok, code, reason). The approval must be signed
    by the mandate principal's REGISTERED key and must bind the exact
    proposal stage digest of THIS envelope."""
    mandate = stage_content(env, "mandate")
    proposal_rec = stage_record(env, "proposal")
    if mandate is None or proposal_rec is None:
        return False, "APPROVAL_NO_PROPOSAL", "envelope has no mandate/proposal"
    if not isinstance(approval, dict) or not isinstance(approval.get("signature"), dict):
        return False, "APPROVAL_UNSIGNED", "approval carries no signature block"
    if approval.get("proposal_digest") != proposal_rec["digest"]:
        return False, "APPROVAL_BINDING_MISMATCH", \
            "approval is bound to a different proposal than this envelope's"
    entries = R.verified_entries(principals_doc, R.KIND_PRINCIPALS, operator_pub)
    principal = mandate.get("principal")
    entry = entries.get(principal)
    if entry is None:
        return False, "APPROVAL_SIGNER_UNKNOWN", \
            f"no trusted key registered for principal {principal!r}"
    sig = approval["signature"]
    if sig.get("alg") != "Ed25519" or sig.get("kid") != entry.get("kid") \
            or sig.get("public_key") != entry.get("public_key"):
        return False, "APPROVAL_SIGNER_MISMATCH", \
            "approval was not signed by the principal's registered key"
    try:
        pub = base64.b64decode(entry["public_key"])
        raw_sig = base64.b64decode(sig["sig"])
    except Exception:
        return False, "APPROVAL_SIGNATURE_INVALID", "signature block is not valid base64"
    pre = approval_preimage(env["envelope_id"], approval["proposal_digest"],
                            approval.get("approved"))
    if not ed25519.verify(raw_sig, pre, pub):
        return False, "APPROVAL_SIGNATURE_INVALID", \
            "Ed25519 signature does not verify over the approval"
    return True, "APPROVAL_OK", "principal approval verified against the signed registry"


def apply_approval(env: dict, approval: dict, principals_doc: dict,
                   operator_pub: bytes = None) -> dict:
    """Append the approval stage. Raises ValueError on any refusal —
    a refused approval changes nothing in the envelope."""
    decision = stage_content(env, "policy_decision")
    if decision is None or decision.get("decision") != "REQUIRE_APPROVAL":
        raise ValueError("approval refused: envelope is not awaiting approval")
    if stage_content(env, "approval") is not None:
        raise ValueError("approval refused: an approval is already recorded")
    ok, code, reason = verify_approval(env, approval, principals_doc, operator_pub)
    if not ok:
        raise ValueError(f"approval refused ({code}): {reason}")
    mandate = stage_content(env, "mandate")
    content = {"approved": bool(approval.get("approved")),
               "proposal_digest": approval["proposal_digest"],
               "principal": mandate.get("principal"),
               "kid": approval["signature"].get("kid"),
               "recorded_at": int(time.time())}
    append_stage_v4(env, "approval", content)
    env["status"] = "approved" if content["approved"] else "approval_rejected"
    return content


# ---------------------------------------------------------------- authorisation

def operation_binding(mandate: dict, proposal: dict) -> dict:
    """The exact operation an authorisation binds: what, how much, to
    whom, under which mandate. Destination is the proposal's
    counterparty (its `destination` field, when present, must agree)."""
    destination = proposal.get("destination") or proposal.get("counterparty")
    return {"operation": proposal.get("operation"),
            "counterparty": proposal.get("counterparty"),
            "destination": destination,
            "amount": proposal.get("amount"),
            "currency": proposal.get("currency"),
            "mandate_id": mandate.get("mandate_id")}


def binding_digest(mandate: dict, proposal: dict) -> str:
    return hashlib.sha256(E.canonical(operation_binding(mandate, proposal))).hexdigest()


def issue_authorisation(env: dict, ttl_seconds: int = DEFAULT_AUTH_TTL_SECONDS,
                        now: int = None) -> dict:
    """Append the authorisation stage. Only an ALLOW decision, or a
    REQUIRE_APPROVAL decision followed by a recorded approval, can
    issue one. The gateway keeps the server-side single-use record;
    this stage is the sealed, in-chain half of the authorisation."""
    decision = stage_content(env, "policy_decision")
    if decision is None:
        raise ValueError("authorisation refused: gate has not run")
    if decision["decision"] == "DENY":
        raise ValueError("authorisation refused: proposal was denied")
    if decision["decision"] == "REQUIRE_APPROVAL":
        approval = stage_content(env, "approval")
        if not approval or not approval.get("approved"):
            raise ValueError("authorisation refused: no recorded approval")
    if stage_content(env, "authorisation") is not None:
        raise ValueError("authorisation refused: one is already issued")
    now = int(time.time()) if now is None else now
    mandate, proposal = stage_content(env, "mandate"), stage_content(env, "proposal")
    content = {"authorisation_id": "auth-" + uuid.uuid4().hex[:16],
               "envelope_id": env["envelope_id"],
               "binding": operation_binding(mandate, proposal),
               "binding_digest": binding_digest(mandate, proposal),
               "issued_at": now, "expires_at": now + ttl_seconds,
               "single_use": True}
    append_stage_v4(env, "authorisation", content)
    env["status"] = "authorised"
    return content


def validate_execution(auth_record: dict, presented_binding_digest: str,
                       now: int = None):
    """Pure single-use/expiry/binding checks over the gateway-side
    authorisation record. Returns (ok, code, reason). Idempotent
    retries (same idempotency key) are handled by the gateway BEFORE
    this check — a consumed record presented with a NEW key fails
    here, which is exactly the replay case."""
    now = int(time.time()) if now is None else now
    if auth_record is None:
        return False, "AUTHORISATION_UNKNOWN", "no such authorisation"
    if auth_record.get("consumed"):
        return False, "AUTHORISATION_CONSUMED", \
            "authorisation was already used; authorisations are single-use"
    if now >= auth_record.get("expires_at", 0):
        return False, "AUTHORISATION_EXPIRED", \
            f"authorisation expired at {auth_record.get('expires_at')}, checked at {now}"
    if presented_binding_digest != auth_record.get("binding_digest"):
        return False, "AUTHORISATION_BINDING_MISMATCH", \
            "the operation presented does not match the authorised operation"
    return True, "AUTHORISATION_OK", "authorisation live, unconsumed, bound to this operation"


# ---------------------------------------------------------------- execution states

def append_execution(env: dict, execution: dict) -> dict:
    """execution: {"status": "executed"|"failed", ...} from the
    protected system, as reported by the gateway."""
    if stage_content(env, "authorisation") is None:
        raise ValueError("execution refused: no authorisation in this envelope")
    return append_stage_v4(env, "execution", execution)


def append_settlement(env: dict, settlement: dict) -> dict:
    execution = stage_content(env, "execution")
    if execution is None or execution.get("status") != "executed":
        raise ValueError("settlement refused: no successful execution to settle")
    return append_stage_v4(env, "settlement", settlement)


def append_outcome(env: dict) -> dict:
    """Derive and append the outcome stage from the recorded states.
    The three states are stated separately, never merged:
    authorisation_state / execution_state / settlement_state."""
    execution = stage_content(env, "execution")
    if execution is None:
        raise ValueError("outcome refused: no execution recorded")
    settlement = stage_content(env, "settlement")
    if execution.get("status") == "failed":
        if settlement is not None:
            raise ValueError("outcome refused: a failed execution has no settlement stage")
        outcome = {"status": "authorised_but_failed",
                   "authorisation_state": "consumed",
                   "execution_state": "failed",
                   "settlement_state": "not_attempted",
                   "detail": "the operation was authorised; execution failed; "
                             "no settlement was attempted",
                   "recorded_at": int(time.time())}
        env["status"] = "authorised_but_failed"
    else:
        if settlement is None:
            raise ValueError("outcome refused: a successful execution needs "
                             "its settlement stage first")
        settled = settlement.get("status") == "settled"
        outcome = {"status": "completed" if settled else "completed_unsettled",
                   "authorisation_state": "consumed",
                   "execution_state": "executed",
                   "settlement_state": "settled" if settled else "not_settled",
                   "detail": "operation executed; settlement confirmed by the "
                             "protected system" if settled else
                             "operation executed; the protected system did not "
                             "confirm settlement",
                   "recorded_at": int(time.time())}
        env["status"] = outcome["status"]
    return append_stage_v4(env, "outcome", outcome)


# ---------------------------------------------------------------- verify

def verify_envelope_v4(env: dict, online: bool = True,
                       require_sealed: bool = True) -> dict:
    """Chain + state-consistency verification. Independent of the
    gateway: digests are recomputed, stage transitions re-checked,
    and the recorded states must agree with each other."""
    problems, door_checks = [], []
    prev = None
    last_stage = None
    for rec in env["stages"]:
        if rec["stage"] not in TRANSITIONS.get(last_stage, set()):
            problems.append(f"stage {rec['stage']}: transition {last_stage} -> "
                            f"{rec['stage']} is not permitted")
        if rec["prev_digest"] != prev:
            problems.append(f"stage {rec['stage']}: prev_digest linkage broken")
        if E.stage_digest(rec["stage"], rec["content"], rec["prev_digest"]) != rec["digest"]:
            problems.append(f"stage {rec['stage']}: digest mismatch (content edited?)")
        prev = rec["digest"]
        last_stage = rec["stage"]
        r = rec.get("psi_receipt")
        if require_sealed:
            if r is None:
                problems.append(f"stage {rec['stage']}: not sealed")
            elif r.get("sealed_digest") != rec["digest"]:
                problems.append(f"stage {rec['stage']}: receipt seals a different digest")
    if env["stages"] and env["head_digest"] != env["stages"][-1]["digest"]:
        problems.append("head_digest does not match last stage")

    mandate = stage_content(env, "mandate")
    proposal = stage_content(env, "proposal")
    decision = stage_content(env, "policy_decision")
    approval = stage_content(env, "approval")
    auth = stage_content(env, "authorisation")
    execution = stage_content(env, "execution")
    settlement = stage_content(env, "settlement")
    outcome = stage_content(env, "outcome")

    if decision is not None:
        d = decision.get("decision")
        if d == "DENY":
            if env["stages"][-1]["stage"] != "policy_decision" or env["status"] != "denied":
                problems.append("DENY decision but the envelope continued or status disagrees")
        if d == "REQUIRE_APPROVAL":
            if auth is not None and (approval is None or not approval.get("approved")):
                problems.append("authorisation exists without a recorded approval")
            if approval is not None and proposal is not None:
                prec = stage_record(env, "proposal")
                if approval.get("proposal_digest") != prec["digest"]:
                    problems.append("approval is not bound to the proposal stage digest")
            if approval is not None and not approval.get("approved") \
                    and env["stages"][-1]["stage"] != "approval":
                problems.append("a rejected approval must terminate the envelope")
        if d == "ALLOW" and approval is not None:
            problems.append("an ALLOW decision takes no approval stage")
    if auth is not None:
        if mandate is None or proposal is None:
            problems.append("authorisation without mandate/proposal")
        elif auth.get("binding_digest") != binding_digest(mandate, proposal):
            problems.append("authorisation binding_digest does not match the "
                            "mandate + proposal stages")
        if auth.get("single_use") is not True:
            problems.append("authorisation is not marked single-use")
    if execution is not None and auth is None:
        problems.append("execution without an authorisation stage")
    if execution is not None and execution.get("status") == "failed" \
            and settlement is not None:
        problems.append("a failed execution carries a settlement stage")
    if outcome is not None:
        if execution is None:
            problems.append("outcome without an execution stage")
        else:
            if execution.get("status") == "failed":
                if outcome.get("execution_state") != "failed" \
                        or outcome.get("settlement_state") != "not_attempted" \
                        or outcome.get("status") != "authorised_but_failed":
                    problems.append("outcome states disagree with the failed execution")
            else:
                want = "settled" if (settlement or {}).get("status") == "settled" \
                    else "not_settled"
                if outcome.get("settlement_state") != want \
                        or outcome.get("execution_state") != "executed":
                    problems.append("outcome states disagree with execution/settlement")
            if env["status"] != outcome.get("status"):
                problems.append("envelope status disagrees with the outcome stage")
    if online:
        for rec in env["stages"]:
            r = rec.get("psi_receipt") or {}
            if r.get("source") == "public-door" and r.get("merkle_leaf"):
                try:
                    res = E.door_verify(r["merkle_leaf"])
                    v = res.get("verification", res) if isinstance(res, dict) else {}
                    found = bool(v.get("found") or v.get("verified"))
                    door_checks.append({"stage": rec["stage"],
                                        "receipt_id": r.get("receipt_id"),
                                        "found": found})
                    if not found:
                        problems.append(f"stage {rec['stage']}: door verify did not confirm leaf")
                except Exception as e:
                    door_checks.append({"stage": rec["stage"],
                                        "receipt_id": r.get("receipt_id"),
                                        "found": None, "error": str(e)})
                    problems.append(f"stage {rec['stage']}: door verify call failed ({e})")
    return {"ok": not problems, "problems": problems, "door_checks": door_checks,
            "stages": len(env["stages"]), "status": env["status"]}
