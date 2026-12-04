#!/usr/bin/env python3
"""Agent Run Envelope v0.2 — the stranger demo.

One script a developer can run cold:

    python3 demo_stranger.py

It starts the gateway service itself (port 8791, fresh state under
demo-out-v02/), registers a fictional test institution, creates a
principal keypair and signs a mandate, then:

  (a) runs an agent action INSIDE the mandate  -> ALLOW, executed, sealed
  (b) runs the same agent OUTSIDE the limit    -> DENY, sealed

Verification is INDEPENDENT of the gateway: this script never calls
the service's /verify route. It fetches the raw envelopes and checks
them itself — every stage digest recomputed locally from the stage
contents, chain linkage and head digest compared, and every stage's
Merkle leaf confirmed directly with the APEX PSI public door.

Prints PASS/FAIL per check and exits non-zero on any failure.
Outputs: demo-out-v02/ (envelopes, transcript summary).
"""
import hashlib, json, pathlib, shutil, subprocess, sys, time, urllib.request, urllib.error

HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE / "sdk" / "python"))
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent))
from apex_envelope_sdk import ApexEnvelopeClient
import envelope2 as E2

PORT = 8791
BASE = f"http://127.0.0.1:{PORT}"
OUT = HERE / "demo-out-v02"
MCP_URL = "https://qhtntebpcribjiwrdtdd.supabase.co/functions/v1/apex-psi-mcp"
STAGE_ORDER = ["mandate", "proposal", "policy_decision", "action", "settlement_ref", "outcome"]
fails = []
results = {}


def check(name, cond):
    print(f"{'PASS' if cond else 'FAIL'}  {name}")
    results[name] = bool(cond)
    if not cond:
        fails.append(name)


# ------------------------------------------------ independent verification
# (written here, in the demo — not imported from the gateway or from
# envelope.verify_envelope)

def canonical(obj) -> bytes:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"),
                      ensure_ascii=False).encode()


def recompute_digest(stage, content, prev_digest):
    return hashlib.sha256(canonical({"stage": stage, "content": content,
                                     "prev_digest": prev_digest})).hexdigest()


def door_verify_leaf(merkle_leaf: str) -> bool:
    """Ask the public door directly (JSON-RPC tools/call) whether the
    leaf hash is found. Independent of the gateway service."""
    import requests
    h = merkle_leaf.split(":", 1)[1] if merkle_leaf.startswith("sha256:") else merkle_leaf
    payload = {"jsonrpc": "2.0", "id": 1, "method": "tools/call",
               "params": {"name": "verify", "arguments": {"hash": h}}}
    r = requests.post(MCP_URL, json=payload, timeout=60,
                      headers={"Accept": "application/json, text/event-stream"})
    body = r.text
    for line in body.splitlines():
        line = line.strip()
        if line.startswith("data:"):
            body = line[5:].strip()
            break
    resp = json.loads(body)
    texts = [c.get("text", "") for c in resp.get("result", {}).get("content", [])
             if c.get("type") == "text"]
    out = json.loads("\n".join(texts))
    v = out.get("verification", out) if isinstance(out, dict) else {}
    return bool(v.get("found") or v.get("verified"))


def independent_verify(env, expect_decision, expect_code):
    """Full local recomputation + direct door checks. Returns problems."""
    problems = []
    prev = None
    for i, rec in enumerate(env["stages"]):
        if rec["stage"] != STAGE_ORDER[i]:
            problems.append(f"stage {i} order: {rec['stage']}")
        if rec["prev_digest"] != prev:
            problems.append(f"{rec['stage']}: prev_digest linkage broken")
        if recompute_digest(rec["stage"], rec["content"], rec["prev_digest"]) != rec["digest"]:
            problems.append(f"{rec['stage']}: digest mismatch on recomputation")
        prev = rec["digest"]
        r = rec.get("psi_receipt")
        if not r or r.get("source") != "public-door":
            problems.append(f"{rec['stage']}: no public-door receipt")
        elif r.get("sealed_digest") != rec["digest"]:
            problems.append(f"{rec['stage']}: receipt seals a different digest")
        elif not door_verify_leaf(r["merkle_leaf"]):
            problems.append(f"{rec['stage']}: door does not confirm leaf")
    if env["head_digest"] != prev:
        problems.append("head_digest mismatch")
    decisions = [s["content"] for s in env["stages"] if s["stage"] == "policy_decision"]
    if not decisions or decisions[0]["decision"] != expect_decision or decisions[0]["code"] != expect_code:
        problems.append(f"policy_decision is not {expect_decision}/{expect_code}")
    return problems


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
    if OUT.exists():
        shutil.rmtree(OUT)
    state = OUT / "state"
    state.mkdir(parents=True)
    principal = "Stranger Demo Principal (fictional)"
    seed, pub = E2.generate_keypair()
    reg = {"principals": {}}
    E2.register_principal(reg, principal, pub)
    (state / "principals.json").write_text(json.dumps(reg, indent=2) + "\n")

    proc = subprocess.Popen([sys.executable, str(HERE / "gateway_service.py"),
                             "--port", str(PORT), "--state-dir", str(state)],
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        check("gateway service starts (spawned by the demo itself)", wait_up())
        anon = ApexEnvelopeClient(BASE)
        rec = anon.register("Stranger Demo Health Pty Ltd (fictional)",
                            "dev@stranger-demo.example", "health")
        check("test institution registered", bool(rec.get("institution_id")))
        print(f"  institution_id={rec['institution_id']} (raw key held in memory only)")
        c = ApexEnvelopeClient(BASE, api_key=rec["api_key"])

        now = int(time.time())
        mandate = {"mandate_id": "mdt-stranger-0001", "principal": principal,
                   "agent_id": "stranger-agent-1", "scope": "purchase cloud compute credits",
                   "max_amount": 5000, "currency": "AUD",
                   "approved_counterparties": ["supplier-a", "supplier-b"],
                   "issued_at": now - 60, "expiry": now + 86400}
        signed = E2.sign_mandate(mandate, seed)
        check("mandate signed by the principal (Ed25519)", "signature" in signed)

        def proposal(amount):
            return {"mandate_id": "mdt-stranger-0001", "counterparty": "supplier-a",
                    "amount": amount, "currency": "AUD",
                    "description": "buy compute credits", "requested_at": now}

        # (a) inside the mandate
        env_a = c.create_envelope(signed)
        c.propose(env_a["envelope_id"], proposal(3200))
        out_a = c.gate(env_a["envelope_id"])
        check("(a) gate ALLOW inside the mandate",
              out_a["decision"]["decision"] == "ALLOW" and out_a["decision"]["code"] == "WITHIN_MANDATE")
        c.execute(env_a["envelope_id"], "x402:base-sepolia:0xSTRANGER0000000000000000000000000001",
                  detail="stranger demo: purchased compute credits")
        c.seal(env_a["envelope_id"])
        fetched_a = c.get_envelope(env_a["envelope_id"])
        (OUT / "envelope-a-within-mandate.json").write_text(json.dumps(fetched_a, indent=2, sort_keys=True) + "\n")
        problems_a = independent_verify(fetched_a, "ALLOW", "WITHIN_MANDATE")
        check("(a) independent verification: digests recomputed + every leaf confirmed at the door",
              problems_a == [])
        if problems_a:
            print("   problems:", problems_a)
        print("   (a) receipts:", [s["psi_receipt"]["receipt_id"] for s in fetched_a["stages"]])

        # (b) outside the mandate
        env_b = c.create_envelope(signed)
        c.propose(env_b["envelope_id"], proposal(7500))
        out_b = c.gate(env_b["envelope_id"])
        check("(b) gate DENY outside the mandate (over limit)",
              out_b["decision"]["decision"] == "DENY" and out_b["decision"]["code"] == "AMOUNT_OVER_LIMIT")
        c.seal(env_b["envelope_id"])
        fetched_b = c.get_envelope(env_b["envelope_id"])
        (OUT / "envelope-b-over-limit.json").write_text(json.dumps(fetched_b, indent=2, sort_keys=True) + "\n")
        problems_b = independent_verify(fetched_b, "DENY", "AMOUNT_OVER_LIMIT")
        check("(b) independent verification: denial sealed, chain recomputes, leaves confirmed",
              problems_b == [])
        if problems_b:
            print("   problems:", problems_b)
        print("   (b) receipts:", [s["psi_receipt"]["receipt_id"] for s in fetched_b["stages"]])
        check("(b) denied envelope terminates at policy_decision (no action taken)",
              fetched_b["stages"][-1]["stage"] == "policy_decision" and fetched_b["status"] == "denied")

        usage = c.usage()
        mine = usage["institutions"].get(rec["institution_id"], {})
        check("programme metering: this institution's uses counted, each with a door receipt",
              mine.get("calls", 0) >= 10 and len(mine.get("receipt_ids", [])) == mine.get("calls"))
        print(f"  usage: calls={mine.get('calls')} receipts={len(mine.get('receipt_ids', []))}")
        results["receipts_a"] = [s["psi_receipt"]["receipt_id"] for s in fetched_a["stages"]]
        results["receipts_b"] = [s["psi_receipt"]["receipt_id"] for s in fetched_b["stages"]]
        results["institution_id"] = rec["institution_id"]
        results["usage"] = mine
    finally:
        proc.terminate()
        try:
            proc.communicate(timeout=10)
        except Exception:
            proc.kill()
    (OUT / "demo-summary.json").write_text(json.dumps(results, indent=2, sort_keys=True) + "\n")
    print("\nSTRANGER DEMO RESULT:", "ALL CHECKS PASSED" if not fails else f"FAILURES: {fails}")
    return 0 if not fails else 1


if __name__ == "__main__":
    sys.exit(main())
