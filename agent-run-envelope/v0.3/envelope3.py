#!/usr/bin/env python3
"""APEX PSI Agent Run Envelope v0.3 — the gate over signed registries.

Builds on v0.2 (../v0.2/envelope2.py) without modifying it: same
signature-first mandate check, same v0.1 checks in their order, same
six-stage hash chain. v0.3 changes WHERE the gate's trust comes from:

  step -1 (new): BOTH registries are verified as signed documents
    (registries.py) before any entry is read. An unsigned, tampered,
    wrong-kind, or wrong-signer registry denies EVERY proposal with
    DENY / REGISTRY_UNTRUSTED — fail-closed, exactly as a bad mandate
    signature denies. There is no fallback to the raw file.
  step 0: mandate signature, against the VERIFIED principal entries.
  steps 1-5: the v0.1 checks, against the VERIFIED revocation entries.

Envelope version is "0.3"; the chain, stage order and sealing are
v0.1's, unchanged.
"""
import pathlib, sys, time

sys.path.insert(0, str(pathlib.Path(__file__).parent.parent))
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "v0.2"))
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import envelope as E            # v0.1
import envelope2 as E2          # v0.2
import registries as R          # v0.3

ENVELOPE_VERSION = "0.3"


def _deny(code, mandate, proposal, now, reasons, **extra):
    out = {"decision": "DENY", "code": code, "checked_at": now,
           "mandate_id": mandate.get("mandate_id"), "reasons": reasons,
           "proposal_summary": {k: proposal.get(k) for k in
                                ("counterparty", "amount", "currency")}}
    out.update(extra)
    return out


def gate_check_v3(mandate: dict, proposal: dict,
                  principals_doc: dict, revocations_doc: dict,
                  now: int = None, operator_pub: bytes = None) -> dict:
    """v0.3 gate: signed registries first, then the v0.2 gate over the
    verified registry views."""
    now = int(time.time()) if now is None else now
    for doc, kind in ((principals_doc, R.KIND_PRINCIPALS),
                      (revocations_doc, R.KIND_REVOCATIONS)):
        ok, code, reason = R.verify_registry(doc, kind, operator_pub)
        if not ok:
            return _deny("REGISTRY_UNTRUSTED", mandate, proposal, now,
                         [f"{kind} registry refused ({code}): {reason}"],
                         registry_code=code)
    decision = E2.gate_check_v2(mandate, proposal,
                                R.revocation_view(revocations_doc, operator_pub),
                                R.key_registry_view(principals_doc, operator_pub),
                                now=now)
    decision["reasons"] = ["principal + revocation registries verified "
                           "(Ed25519, signed)"] + decision["reasons"]
    return decision


def new_envelope_v3(mandate: dict) -> dict:
    env = E.new_envelope(mandate)
    env["envelope_version"] = ENVELOPE_VERSION
    return env


def run_gate_v3(env: dict, principals_doc: dict, revocations_doc: dict,
                now: int = None, operator_pub: bytes = None) -> dict:
    stages = {s["stage"]: s["content"] for s in env["stages"]}
    if "mandate" not in stages or "proposal" not in stages:
        raise ValueError("gate needs mandate and proposal stages first")
    if "policy_decision" in stages:
        raise ValueError("gate has already run on this envelope")
    decision = gate_check_v3(stages["mandate"], stages["proposal"],
                             principals_doc, revocations_doc,
                             now=now, operator_pub=operator_pub)
    E.append_stage(env, "policy_decision", decision)
    env["status"] = "allowed" if decision["decision"] == "ALLOW" else "denied"
    return decision
