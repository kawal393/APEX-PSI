#!/usr/bin/env python3
"""APEX PSI Agent Run Envelope v0.1 — gateway CLI and library.

Implements SPEC.md: a hash-chained, PSI-sealed envelope over the six
stages of one agent run (mandate, proposal, policy_decision, action,
settlement_ref, outcome), a fail-closed policy gate that runs BEFORE
execution, and a local revocation registry.

Sealing reuses the public-door call pattern from the APEX Scientist
seal helper (~/workspace/your_files/king-of-asymmetries/apex-scientist/
seal_hypothesis.py): JSON-RPC tools/call against the APEX PSI public MCP
door, SSE-tolerant response parsing. If the door is unreachable a stage
is sealed with a clearly-marked local fallback receipt instead.

Usage:
  python3 envelope.py create  --mandate mandate.json --out env.json
  python3 envelope.py propose --envelope env.json --proposal proposal.json
  python3 envelope.py gate    --envelope env.json [--registry revocations.json] [--now EPOCH]
  python3 envelope.py execute --envelope env.json --settlement-ref STR [--detail TEXT]
  python3 envelope.py seal    --envelope env.json
  python3 envelope.py verify  --envelope env.json [--offline]
  python3 envelope.py revoke  --registry revocations.json --mandate-id ID [--reason TEXT]
  python3 envelope.py unrevoke --registry revocations.json --mandate-id ID
"""
import argparse, hashlib, json, pathlib, sys, time, urllib.request, uuid

HERE = pathlib.Path(__file__).parent
MCP_URL = "https://qhtntebpcribjiwrdtdd.supabase.co/functions/v1/apex-psi-mcp"
STAGE_ORDER = ["mandate", "proposal", "policy_decision", "action", "settlement_ref", "outcome"]


# ---------------------------------------------------------------- door

def canonical(obj) -> bytes:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()


def _post(payload: dict) -> str:
    """POST to the door and return the raw body text.

    Transport note (found during this build, 3 Dec 2026): the door's
    seal response is a large chunked body that this machine's egress
    proxy delivers to curl and to python-requests, but urllib's read
    fails on it with IncompleteRead(0 bytes read) — every seal fell
    back local until the transport was switched. requests is therefore
    preferred when installed; urllib remains as fallback (it handles
    small responses such as tools/list fine).
    """
    try:
        import requests
        r = requests.post(MCP_URL, json=payload, timeout=60,
                          headers={"Accept": "application/json, text/event-stream"})
        r.raise_for_status()
        return r.text
    except ImportError:
        pass
    req = urllib.request.Request(MCP_URL, data=json.dumps(payload).encode(),
                                 headers={"Content-Type": "application/json",
                                          "Accept": "application/json, text/event-stream"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read().decode()


def _mcp_call(tool: str, arguments: dict) -> dict:
    payload = {"jsonrpc": "2.0", "id": 1, "method": "tools/call",
               "params": {"name": tool, "arguments": arguments}}
    body = _post(payload)
    for line in body.splitlines():
        line = line.strip()
        if line.startswith("data:"):
            body = line[5:].strip()
            break
    resp = json.loads(body)
    if "error" in resp:
        raise RuntimeError(f"MCP error: {resp['error']}")
    result = resp.get("result", {})
    if result.get("isError"):
        texts = [c.get("text", "") for c in result.get("content", []) if c.get("type") == "text"]
        raise RuntimeError("tool error: " + "\n".join(texts))
    texts = [c.get("text", "") for c in result.get("content", []) if c.get("type") == "text"]
    joined = "\n".join(texts)
    try:
        return json.loads(joined)
    except Exception:
        return {"raw": joined}


def door_seal(content: str, context: str) -> dict:
    """Seal content at the public door. Raises on any failure."""
    out = _mcp_call("seal", {"content": content, "context": context,
                             "predicate": "apex-psi agent run envelope stage seal",
                             "model_id": "agent-run-envelope-v0.1"})
    receipt = out.get("receipt", out)
    return {"source": "public-door",
            "receipt_id": receipt.get("receipt_id"),
            "decision_hash": receipt.get("decision_hash"),
            "merkle_leaf": receipt.get("merkle_leaf"),
            "timestamp": receipt.get("timestamp")}


def door_verify(merkle_leaf: str) -> dict:
    """Ask the public door whether a Merkle leaf hash is present/anchored."""
    h = merkle_leaf.split(":", 1)[1] if merkle_leaf.startswith("sha256:") else merkle_leaf
    return _mcp_call("verify", {"hash": h})


# ---------------------------------------------------------------- chain

def stage_digest(stage: str, content: dict, prev_digest):
    return hashlib.sha256(canonical({"stage": stage, "content": content,
                                     "prev_digest": prev_digest})).hexdigest()


def new_envelope(mandate: dict) -> dict:
    env = {"envelope_version": "0.1",
           "envelope_id": "env-" + uuid.uuid4().hex[:16],
           "created_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
           "status": "open", "stages": [], "head_digest": None}
    append_stage(env, "mandate", mandate)
    return env


def append_stage(env: dict, stage: str, content: dict) -> dict:
    expected = STAGE_ORDER[len(env["stages"])] if len(env["stages"]) < len(STAGE_ORDER) else None
    if stage != expected:
        raise ValueError(f"stage order violation: expected {expected}, got {stage}")
    prev = env["stages"][-1]["digest"] if env["stages"] else None
    rec = {"stage": stage, "content": content, "prev_digest": prev,
           "digest": stage_digest(stage, content, prev), "psi_receipt": None}
    env["stages"].append(rec)
    env["head_digest"] = rec["digest"]
    return rec


def seal_stage(env: dict, rec: dict) -> dict:
    """Seal one stage's digest record; local fallback if the door is down."""
    record = {"envelope_id": env["envelope_id"], "stage": rec["stage"],
              "digest": rec["digest"], "prev_digest": rec["prev_digest"]}
    try:
        receipt = door_seal(json.dumps(record, sort_keys=True),
                            f"agent-run-envelope:{env['envelope_id']}:{rec['stage']}")
        receipt["sealed_digest"] = rec["digest"]
    except Exception as e:
        receipt = {"source": "local-fallback", "receipt_id": "LOCAL-" + rec["digest"][:16],
                   "decision_hash": None, "merkle_leaf": None, "timestamp": None,
                   "sealed_digest": rec["digest"], "error": str(e)}
    rec["psi_receipt"] = receipt
    return receipt


def seal_envelope(env: dict) -> list:
    return [seal_stage(env, rec) for rec in env["stages"] if rec["psi_receipt"] is None]


# ---------------------------------------------------------------- revocation

def load_registry(path) -> dict:
    p = pathlib.Path(path)
    if p.exists():
        return json.loads(p.read_text())
    return {"revoked": {}}


def save_registry(path, reg: dict):
    pathlib.Path(path).write_text(json.dumps(reg, indent=2, sort_keys=True) + "\n")


def revoke(registry_path, mandate_id: str, reason: str = ""):
    reg = load_registry(registry_path)
    reg["revoked"][mandate_id] = {"revoked_at": int(time.time()), "reason": reason}
    save_registry(registry_path, reg)


def is_revoked(reg: dict, mandate_id: str) -> bool:
    return mandate_id in reg.get("revoked", {})


# ---------------------------------------------------------------- gate

def resolve_expiry(mandate: dict):
    """AuthorizationV1 expiry resolution incl. the SG-013 rule.

    Collects expiry/expires_at at the top level and nested under `terms`.
    Returns (effective_expiry, conflict_values). If two present values
    differ, conflict_values is the sorted list of distinct values and the
    caller MUST deny — a differing alias never resolves silently.
    """
    values = []
    for container in (mandate, mandate.get("terms") or {}):
        for key in ("expiry", "expires_at"):
            v = container.get(key)
            if v is not None:
                values.append(v)
    distinct = sorted(set(values))
    if len(distinct) > 1:
        return None, distinct
    return (distinct[0] if distinct else None), []


def gate_check(mandate: dict, proposal: dict, registry: dict, now: int = None) -> dict:
    """Fail-closed policy gate. Runs BEFORE execution; first failure decides."""
    now = int(time.time()) if now is None else now
    reasons = []

    def deny(code, why):
        reasons.append(why)
        return {"decision": "DENY", "code": code, "checked_at": now,
                "mandate_id": mandate.get("mandate_id"), "reasons": reasons,
                "proposal_summary": {k: proposal.get(k) for k in
                                     ("counterparty", "amount", "currency")}}

    if proposal.get("mandate_id") != mandate.get("mandate_id"):
        return deny("MANDATE_MISMATCH", "proposal mandate_id does not match the mandate stage")
    if is_revoked(registry, mandate.get("mandate_id")):
        return deny("MANDATE_REVOKED", f"mandate {mandate.get('mandate_id')} is in the revocation registry")
    expiry, conflicts = resolve_expiry(mandate)
    if conflicts:
        return deny("EXPIRY_CONFLICT",
                    f"expiry fields disagree ({conflicts}); deny wins per AuthorizationV1 step 5 / SG-013")
    if expiry is None:
        return deny("EXPIRY_MISSING", "mandate carries no resolvable expiry")
    if now >= expiry:
        return deny("MANDATE_EXPIRED", f"mandate expired at {expiry}, checked at {now}")
    if proposal.get("counterparty") not in (mandate.get("approved_counterparties") or []):
        return deny("COUNTERPARTY_NOT_APPROVED",
                    f"counterparty {proposal.get('counterparty')} not in approved list")
    if proposal.get("currency") != mandate.get("currency"):
        return deny("CURRENCY_MISMATCH",
                    f"proposal currency {proposal.get('currency')} != mandate currency {mandate.get('currency')}")
    if proposal.get("amount") is None or proposal["amount"] > mandate.get("max_amount", 0):
        return deny("AMOUNT_OVER_LIMIT",
                    f"amount {proposal.get('amount')} exceeds mandate limit {mandate.get('max_amount')}")
    reasons.append("within amount limit, approved counterparty, mandate live and unrevoked")
    return {"decision": "ALLOW", "code": "WITHIN_MANDATE", "checked_at": now,
            "mandate_id": mandate.get("mandate_id"), "reasons": reasons,
            "proposal_summary": {k: proposal.get(k) for k in
                                 ("counterparty", "amount", "currency")}}


def run_gate(env: dict, registry: dict, now: int = None) -> dict:
    stages = {s["stage"]: s["content"] for s in env["stages"]}
    if "mandate" not in stages or "proposal" not in stages:
        raise ValueError("gate needs mandate and proposal stages first")
    if "policy_decision" in stages:
        raise ValueError("gate has already run on this envelope")
    decision = gate_check(stages["mandate"], stages["proposal"], registry, now=now)
    append_stage(env, "policy_decision", decision)
    env["status"] = "allowed" if decision["decision"] == "ALLOW" else "denied"
    return decision


def execute(env: dict, settlement_ref: str, detail: str = "demo action executed") -> None:
    decision = [s for s in env["stages"] if s["stage"] == "policy_decision"]
    if not decision or decision[0]["content"]["decision"] != "ALLOW":
        raise ValueError("execution refused: no ALLOW policy_decision in this envelope")
    proposal = [s for s in env["stages"] if s["stage"] == "proposal"][0]["content"]
    now = int(time.time())
    append_stage(env, "action", {"action_ref": "act-" + uuid.uuid4().hex[:12],
                                 "executed_at": now, "detail": detail})
    append_stage(env, "settlement_ref", {"settlement_ref": settlement_ref, "method": "x402-stub",
                                         "amount": proposal["amount"],
                                         "currency": proposal["currency"]})
    append_stage(env, "outcome", {"status": "completed", "detail": "action completed; settlement reference bound",
                                  "recorded_at": now})
    env["status"] = "completed"


# ---------------------------------------------------------------- verify

def verify_envelope(env: dict, online: bool = True) -> dict:
    problems, door_checks = [], []
    prev = None
    for i, rec in enumerate(env["stages"]):
        if rec["stage"] != STAGE_ORDER[i]:
            problems.append(f"stage {i}: order violation ({rec['stage']})")
        if rec["prev_digest"] != prev:
            problems.append(f"stage {rec['stage']}: prev_digest linkage broken")
        if stage_digest(rec["stage"], rec["content"], rec["prev_digest"]) != rec["digest"]:
            problems.append(f"stage {rec['stage']}: digest mismatch (content edited?)")
        prev = rec["digest"]
        r = rec.get("psi_receipt")
        if r is None:
            problems.append(f"stage {rec['stage']}: not sealed")
        elif r.get("sealed_digest") != rec["digest"]:
            problems.append(f"stage {rec['stage']}: receipt seals a different digest")
    if env["stages"] and env["head_digest"] != env["stages"][-1]["digest"]:
        problems.append("head_digest does not match last stage")
    decisions = [s["content"] for s in env["stages"] if s["stage"] == "policy_decision"]
    if env["status"] == "denied":
        if not decisions or decisions[0]["decision"] != "DENY" or env["stages"][-1]["stage"] != "policy_decision":
            problems.append("status denied but envelope shape disagrees")
    if env["status"] == "completed":
        if not decisions or decisions[0]["decision"] != "ALLOW":
            problems.append("status completed without an ALLOW decision")
    if online:
        for rec in env["stages"]:
            r = rec.get("psi_receipt") or {}
            if r.get("source") == "public-door" and r.get("merkle_leaf"):
                try:
                    res = door_verify(r["merkle_leaf"])
                    v = res.get("verification", res) if isinstance(res, dict) else {}
                    found = bool(v.get("found") or v.get("verified"))
                    door_checks.append({"stage": rec["stage"], "receipt_id": r.get("receipt_id"),
                                        "found": found, "door_response": res})
                    if not found:
                        problems.append(f"stage {rec['stage']}: door verify did not confirm leaf")
                except Exception as e:
                    door_checks.append({"stage": rec["stage"], "receipt_id": r.get("receipt_id"),
                                        "found": None, "error": str(e)})
                    problems.append(f"stage {rec['stage']}: door verify call failed ({e})")
    return {"ok": not problems, "problems": problems, "door_checks": door_checks,
            "stages": len(env["stages"]), "status": env["status"]}


# ---------------------------------------------------------------- CLI

def _load(path):
    return json.loads(pathlib.Path(path).read_text())


def _save(env, path):
    pathlib.Path(path).write_text(json.dumps(env, indent=2, sort_keys=True) + "\n")


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("create");  p.add_argument("--mandate", required=True); p.add_argument("--out", required=True)
    p = sub.add_parser("propose"); p.add_argument("--envelope", required=True); p.add_argument("--proposal", required=True)
    p = sub.add_parser("gate");    p.add_argument("--envelope", required=True)
    p.add_argument("--registry", default=str(HERE / "revocations.json")); p.add_argument("--now", type=int)
    p = sub.add_parser("execute"); p.add_argument("--envelope", required=True)
    p.add_argument("--settlement-ref", required=True); p.add_argument("--detail", default="demo action executed")
    p = sub.add_parser("seal");    p.add_argument("--envelope", required=True)
    p = sub.add_parser("verify");  p.add_argument("--envelope", required=True); p.add_argument("--offline", action="store_true")
    p = sub.add_parser("revoke");  p.add_argument("--registry", default=str(HERE / "revocations.json"))
    p.add_argument("--mandate-id", required=True); p.add_argument("--reason", default="")
    p = sub.add_parser("unrevoke"); p.add_argument("--registry", default=str(HERE / "revocations.json"))
    p.add_argument("--mandate-id", required=True)
    a = ap.parse_args(argv)

    if a.cmd == "create":
        env = new_envelope(_load(a.mandate)); _save(env, a.out)
        print(f"created {env['envelope_id']} -> {a.out}")
    elif a.cmd == "propose":
        env = _load(a.envelope); append_stage(env, "proposal", _load(a.proposal)); _save(env, a.envelope)
        print("proposal stage appended")
    elif a.cmd == "gate":
        env = _load(a.envelope)
        decision = run_gate(env, load_registry(a.registry), now=a.now); _save(env, a.envelope)
        print(json.dumps(decision, indent=2))
    elif a.cmd == "execute":
        env = _load(a.envelope); execute(env, a.settlement_ref, a.detail); _save(env, a.envelope)
        print("action + settlement_ref + outcome stages appended; status=completed")
    elif a.cmd == "seal":
        env = _load(a.envelope); receipts = seal_envelope(env); _save(env, a.envelope)
        print(json.dumps(receipts, indent=2))
    elif a.cmd == "verify":
        report = verify_envelope(_load(a.envelope), online=not a.offline)
        print(json.dumps(report, indent=2))
        return 0 if report["ok"] else 1
    elif a.cmd == "revoke":
        revoke(a.registry, a.mandate_id, a.reason); print(f"revoked {a.mandate_id}")
    elif a.cmd == "unrevoke":
        reg = load_registry(a.registry); reg["revoked"].pop(a.mandate_id, None)
        save_registry(a.registry, reg); print(f"unrevoked {a.mandate_id}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
