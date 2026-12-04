#!/usr/bin/env python3
"""Unit checks for the v0.3 batched metering (offline, fake door).

Cases:
  - 25 metered uses across two institutions queue WITHOUT sealing,
    then one flush seals all 25; counts reconcile exactly
    (25 ledgered, 25 distinct seqs, 25 unique receipts).
  - The generic SealBatcher drains in batches and reconciles.
  - Door failures are recorded as local-fallback lines and the count
    still reconciles — nothing lost, nothing double-counted.
  - Crash simulation: a use whose ledger line exists but which is
    still queued (crash between write and dequeue) is dequeued
    WITHOUT a second seal — exactly-once counting.
Exits non-zero on any failure.
"""
import json, pathlib, shutil, sys, tempfile

HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE.parent / "v0.2"))
sys.path.insert(0, str(HERE))
import programme3 as P3
import batching

fails = []


def check(name, cond):
    print(f"{'PASS' if cond else 'FAIL'}  {name}")
    if not cond:
        fails.append(name)


def counting_seal(counter):
    def seal(content, context):
        counter["n"] += 1
        return {"source": "public-door", "receipt_id": f"APEX-NTR-FAKE{counter['n']:05d}"}
    return seal


tmp = pathlib.Path(tempfile.mkdtemp(prefix="v03-batching-"))
try:
    # ---- main flow: 25 uses, batched
    store = P3.BatchedProgrammeStore(tmp / "main")
    a = store.register("Batching Inst A (fictional)", "a@example.invalid", "fintech")
    b = store.register("Batching Inst B (fictional)", "b@example.invalid", "legaltech")
    for i in range(25):
        store.meter(a["institution_id"] if i % 2 == 0 else b["institution_id"],
                    f"POST /check-{i}")
    check("meter() queues without sealing (25 queued, 0 ledgered)",
          store.queued_count() == 25 and len(store.usage_ledger()) == 0)
    counter = {"n": 0}
    written = store.flush(counting_seal(counter))
    rec = store.reconcile()
    check("flush seals every queued use exactly once (25 door calls)",
          counter["n"] == 25 and len(written) == 25)
    check("counts reconcile exactly: 25 ledgered / 25 distinct seqs / 25 unique receipts",
          rec["ok"] and rec["ledgered"] == 25 and rec["distinct_seqs"] == 25
          and rec["unique_receipts"] == 25 and rec["queued"] == 0)
    summary = store.usage_summary()
    check("usage summary counts match the calls made (13 + 12 = 25)",
          summary["total_calls"] == 25
          and summary["institutions"][a["institution_id"]]["calls"] == 13
          and summary["institutions"][b["institution_id"]]["calls"] == 12)

    # ---- generic batcher, drained in batches of 3
    counter2 = {"n": 0}
    bt = batching.SealBatcher(counting_seal(counter2))
    for i in range(7):
        bt.enqueue("usage", json.dumps({"i": i}), "ctx")
    out = bt.flush(batch_size=3)
    rec2 = bt.reconcile(expected=7)
    check("SealBatcher: 7 jobs in batches of 3 -> 7 outcomes, reconciled",
          len(out) == 7 and counter2["n"] == 7 and rec2["ok"])

    # ---- door failures recorded, counts still reconcile
    store2 = P3.BatchedProgrammeStore(tmp / "failures")
    c = store2.register("Failure Inst (fictional)", "c@example.invalid", "health")
    for i in range(7):
        store2.meter(c["institution_id"], f"POST /fail-{i}")

    def flaky_seal(content, context):
        seq = json.loads(content)["seq"]
        if seq % 3 == 0:
            raise RuntimeError("door down (simulated)")
        return {"source": "public-door", "receipt_id": f"APEX-NTR-OK{seq:05d}"}

    store2.flush(flaky_seal)
    rec3 = store2.reconcile()
    check("door failures recorded as local-fallback; count still reconciles (7/7)",
          rec3["ledgered"] == 7 and rec3["distinct_seqs"] == 7 and rec3["ok"]
          and rec3["local_fallback"] == 2 and rec3["receipts"] == 5)

    # ---- crash simulation: ledger line written, event still queued
    store3 = P3.BatchedProgrammeStore(tmp / "crash")
    d = store3.register("Crash Inst (fictional)", "d@example.invalid", "energy")
    for i in range(3):
        store3.meter(d["institution_id"], f"POST /crash-{i}")
    queue = store3._read_queue()
    victim = queue[1]
    with store3.ledger_path.open("a") as f:   # the pre-crash ledger write
        f.write(json.dumps({**victim, "receipt_id": "APEX-NTR-PRECRASH",
                            "source": "public-door"}, sort_keys=True) + "\n")
    counter4 = {"n": 0}
    store3.flush(counting_seal(counter4))
    rec4 = store3.reconcile()
    check("crash between write and dequeue: no second seal, counted exactly once",
          counter4["n"] == 2 and rec4["ledgered"] == 3
          and rec4["distinct_seqs"] == 3 and rec4["ok"] and rec4["queued"] == 0)
finally:
    shutil.rmtree(tmp, ignore_errors=True)

print("\nBATCHING RESULT:", "ALL PASSED" if not fails else f"FAILURES: {fails}")
sys.exit(0 if not fails else 1)
