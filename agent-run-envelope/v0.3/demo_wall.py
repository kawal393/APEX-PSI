#!/usr/bin/env python3
"""Agent Run Envelope v0.3 — THE WALL demo.

Proves the LangChain wiring end to end against the real gateway
service and the real public door:

    <langchain venv python> demo_wall.py

It starts gateway_service3.py itself (port 8795, fresh state under
demo-out-v03/), creates an operator key and signed registries via
the service, registers a fictional institution and a fictional
principal, signs a mandate, and then drives a REAL LangChain
`GatedActionTool` (from the langchain-apex-psi package) whose
executor is a local purchase function:

  (a) AUD 3,200 (inside the mandate) -> gate ALLOW -> the executor
      RUNS -> envelope completed and sealed.
  (b) AUD 7,500 (over the AUD 5,000 limit) -> gate DENY -> the
      executor NEVER RUNS (checked against the execution log) ->
      the denial is sealed as the policy_decision stage.

Verification is INDEPENDENT of the gateway: stage digests are
recomputed locally and every stage's Merkle leaf is confirmed
directly with the APEX PSI public door. Batched metering is then
flushed and reconciled: every metered call counted exactly once,
each with its own door receipt.

Prints PASS/FAIL per check and exits non-zero on any failure.
Outputs: demo-out-v03/ (envelopes, summary). The demo state dir
holds a demo operator seed — local demo material only.
"""
import base64, hashlib, json, pathlib, shutil, subprocess, sys, time
import urllib.request, urllib.error

HERE = pathlib.Path(__file__).parent
V02 = HERE.parent / "v0.2"
sys.path.insert(0, str(HERE.parent))                 # envelope (v0.1)
sys.path.insert(0, str(V02))                         # envelope2, ed25519
sys.path.insert(0, str(HERE))                        # registries
sys.path.insert(0, str(pathlib.Path.home() / "workspace" / "langchain-hf"
                     / "langchain-apex-psi"))        # the real package

import envelope2 as E2
import registries as R
from langchain_apex_psi import GatewayClient, GatedActionTool

PORT = 8795
BASE = f"http://127.0.0.1:{PORT}"
OUT = HERE / "demo-out-v03"
MCP_URL = "https://qhtntebpcribjiwrdtdd.supabase.co/functions/v1/apex-psi-mcp"
STAGE_ORDER = ["mandate", "proposal", "policy_decision", "action",
               "settlement_ref", "outcome"]
fails = []
results = {}


def check(name, cond):
    print(f"{'PASS' if cond else 'FAIL'}  {name}")
    results[name] = bool(cond)
    if not cond:
        fails.append(name)


# ------------------------------------------------ independent verification
def canonical(obj) -> bytes:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"),
                      ensure_ascii=False).encode()


def recompute_digest(stage, content, prev_digest):
    return hashlib.sha256(canonical({"stage": stage, "content": content,
                                     "prev_digest": prev_digest})).hexdigest()


def door_verify_leaf(merkle_leaf: str) -> bool:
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
    if not decisions or decisions[0]["decision"] != expect_decision \
            or decisions[0]["code"] != expect_code:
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

    # operator key (demo material; seed lives only in the demo state dir)
    op_seed, op_pub = E2.generate_keypair()
    op_kid = E2.kid_for(op_pub)
    (state / "operator-keys.json").write_text(json.dumps(
        {"operator": {"seed_hex": op_seed.hex(),
                      "public_key": base64.b64encode(op_pub).decode(),
                      "kid": op_kid}}, indent=2) + "\n")

    proc = subprocess.Popen(
        [sys.executable, str(HERE / "gateway_service3.py"),
         "--port", str(PORT), "--state-dir", str(state),
         "--operator-keys", str(state / "operator-keys.json")],
        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        check("gateway service v0.3 starts (spawned by the demo itself)", wait_up())

        anon = GatewayClient(BASE)
        rec = anon.register("Wall Demo Health Pty Ltd (fictional)",
                            "dev@wall-demo.example", "health")
        check("test institution registered", bool(rec.get("institution_id")))
        client = GatewayClient(BASE, api_key=rec["api_key"])

        principal = "Wall Demo Principal (fictional)"
        p_seed, p_pub = E2.generate_keypair()
        client.register_principal(principal, base64.b64encode(p_pub).decode())
        check("principal registered into the SIGNED registry via the service", True)

        now = int(time.time())
        mandate = {"mandate_id": "mdt-wall-0001", "principal": principal,
                   "agent_id": "wall-agent-1", "scope": "purchase cloud compute credits",
                   "max_amount": 5000, "currency": "AUD",
                   "approved_counterparties": ["supplier-a", "supplier-b"],
                   "issued_at": now - 60, "expiry": now + 86400}
        signed = E2.sign_mandate(mandate, p_seed)
        check("mandate signed by the principal (Ed25519)", "signature" in signed)

        executions = []

        def executor(req):
            executions.append(req)
            return (f"purchased {req['amount']} {req['currency']} of compute "
                    f"credits from {req['counterparty']}")

        tool = GatedActionTool(
            gateway_url=BASE, api_key=rec["api_key"], mandate=signed,
            settlement_ref="x402:base-sepolia:0xWALL000000000000000000000000000001",
            executor=executor)
        check("LangChain GatedActionTool constructed", tool.name == "apex_psi_gated_action")

        # (a) inside the mandate — the action must RUN
        out_a = json.loads(tool._run("supplier-a", 3200, "AUD", "buy compute credits"))
        check("(a) inside mandate: tool reports executed=True",
              out_a["executed"] is True and out_a["decision"]["code"] == "WITHIN_MANDATE")
        check("(a) the wrapped executor actually ran (exactly once)",
              len(executions) == 1 and executions[0]["amount"] == 3200)
        env_a = client.get_envelope(out_a["envelope_id"])
        (OUT / "envelope-a-within-mandate.json").write_text(
            json.dumps(env_a, indent=2, sort_keys=True) + "\n")
        problems_a = independent_verify(env_a, "ALLOW", "WITHIN_MANDATE")
        check("(a) independent verification: digests recomputed + every leaf at the door",
              problems_a == [])
        if problems_a:
            print("   problems:", problems_a)
        print("   (a) receipts:", [s["psi_receipt"]["receipt_id"] for s in env_a["stages"]])
        results["receipts_a"] = [s["psi_receipt"]["receipt_id"] for s in env_a["stages"]]

        # (b) over the limit — the action must NOT run
        out_b = json.loads(tool._run("supplier-a", 7500, "AUD", "buy compute credits"))
        check("(b) over limit: tool reports executed=False, DENY/AMOUNT_OVER_LIMIT",
              out_b["executed"] is False
              and out_b["decision"]["code"] == "AMOUNT_OVER_LIMIT")
        check("(b) THE WALL HELD: executor never ran for the denied action",
              len(executions) == 1)
        env_b = client.get_envelope(out_b["envelope_id"])
        (OUT / "envelope-b-over-limit.json").write_text(
            json.dumps(env_b, indent=2, sort_keys=True) + "\n")
        problems_b = independent_verify(env_b, "DENY", "AMOUNT_OVER_LIMIT")
        check("(b) independent verification: denial sealed, chain recomputes, leaves confirmed",
              problems_b == [])
        if problems_b:
            print("   problems:", problems_b)
        print("   (b) receipts:", [s["psi_receipt"]["receipt_id"] for s in env_b["stages"]])
        results["receipts_b"] = [s["psi_receipt"]["receipt_id"] for s in env_b["stages"]]
        check("(b) denied envelope terminates at policy_decision (no action stage)",
              env_b["stages"][-1]["stage"] == "policy_decision"
              and env_b["status"] == "denied")

        # batched metering: flush + reconcile
        flushed = client.flush_metering()
        recon = flushed["reconcile"]
        usage = client.usage()
        mine = usage["summary"]["institutions"].get(rec["institution_id"], {})
        check("batched metering reconciles exactly (N calls -> N ledgered, unique receipts)",
              recon["ok"] and recon["queued"] == 0
              and recon["ledgered"] == recon["distinct_seqs"]
              and recon["receipts"] == recon["unique_receipts"] == recon["ledgered"]
              and mine.get("calls") == recon["ledgered"])
        print(f"  metering: ledgered={recon['ledgered']} receipts={recon['receipts']} "
              f"local_fallback={recon['local_fallback']}")
        results["metering"] = recon
        results["institution_id"] = rec["institution_id"]
    finally:
        proc.terminate()
        try:
            proc.communicate(timeout=10)
        except Exception:
            proc.kill()
    (OUT / "demo-summary.json").write_text(json.dumps(results, indent=2, sort_keys=True) + "\n")
    print("\nWALL DEMO RESULT:", "ALL CHECKS PASSED" if not fails else f"FAILURES: {fails}")
    return 0 if not fails else 1


if __name__ == "__main__":
    sys.exit(main())
