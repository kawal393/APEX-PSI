#!/usr/bin/env python3
"""APEX PSI Agent Run Envelope v0.3 — batched programme metering.

Replaces v0.2's synchronous per-call metering (programme.py) with a
durable batching queue:

  - meter() appends the use to metering-queue.jsonl and returns
    immediately — the gateway call does NOT wait on a door seal.
  - flush(door_seal_fn) drains the queue in order. For each event it
    seals the use at the door and appends the final line (with the
    receipt) to usage-ledger.jsonl, and only then removes the event
    from the queue.
  - Crash safety / exactly-once counting: every event carries a
    sequence number. If the process dies after the ledger line is
    written but before the queue rewrite, the event is still queued
    at the next flush — but flush() checks the ledger first and
    dequeues it WITHOUT sealing again. A use can therefore be sealed
    at most once and counted exactly once; a use is never lost,
    because it leaves the queue only once its ledger line exists.
  - Door failure during flush is recorded on the ledger line
    (source "local-fallback", receipt_id null), as in v0.2 — the
    failure is on the record, never hidden, and the count still
    reconciles.
  - reconcile() proves the accounting across queue + ledger:
    distinct sequence numbers, unique receipt ids, fallbacks named.

Institution registration and hash-only API keys are v0.2's,
inherited unchanged.
"""
import json, pathlib, sys, time

sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "v0.2"))
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import programme          # v0.2 ProgrammeStore


class BatchedProgrammeStore(programme.ProgrammeStore):
    def __init__(self, state_dir):
        super().__init__(state_dir)
        self.queue_path = self.dir / "metering-queue.jsonl"

    # ------------------------------------------------ queue plumbing
    def _read_queue(self) -> list:
        if not self.queue_path.exists():
            return []
        return [json.loads(l) for l in self.queue_path.read_text().splitlines()
                if l.strip()]

    def _write_queue(self, events: list):
        tmp = self.queue_path.with_suffix(".jsonl.tmp")
        tmp.write_text("".join(json.dumps(e, sort_keys=True) + "\n" for e in events))
        tmp.replace(self.queue_path)

    def _next_seq(self) -> int:
        seqs = [e["seq"] for e in self._read_queue()] \
            + [l["seq"] for l in self.usage_ledger() if "seq" in l]
        return (max(seqs) if seqs else 0) + 1

    def queued_count(self) -> int:
        return len(self._read_queue())

    # ------------------------------------------------ metering
    def meter(self, institution_id: str, endpoint: str, door_seal_fn=None) -> dict:
        """Record one use in the batching queue. door_seal_fn is
        accepted for signature compatibility with v0.2's meter() and
        deliberately NOT called here — sealing happens at flush()."""
        event = {"seq": self._next_seq(), "institution_id": institution_id,
                 "endpoint": endpoint, "ts": int(time.time())}
        with self.queue_path.open("a") as f:
            f.write(json.dumps(event, sort_keys=True) + "\n")
        return event

    def flush(self, door_seal_fn) -> list:
        """Seal every queued use, in sequence order. Returns the
        ledger lines written by this flush (deduplicated events are
        dequeued without a new line and reported as such)."""
        written = []
        ledgered = {l["seq"] for l in self.usage_ledger() if "seq" in l}
        for event in self._read_queue():
            seq = event["seq"]
            if seq in ledgered:
                written.append({**event, "deduplicated": True,
                                "note": "already in the ledger; dequeued "
                                        "without re-sealing"})
            else:
                payload = {k: event[k] for k in
                           ("seq", "institution_id", "endpoint", "ts")}
                try:
                    receipt = door_seal_fn(
                        json.dumps(payload, sort_keys=True),
                        f"agent-run-envelope-usage:{event['institution_id']}")
                    line = {**event, "receipt_id": receipt.get("receipt_id"),
                            "source": receipt.get("source", "public-door")}
                except Exception as e:
                    line = {**event, "receipt_id": None,
                            "source": "local-fallback", "error": str(e)}
                with self.ledger_path.open("a") as f:
                    f.write(json.dumps(line, sort_keys=True) + "\n")
                ledgered.add(seq)
                written.append(line)
            self._write_queue([q for q in self._read_queue() if q["seq"] != seq])
        return written

    # ------------------------------------------------ accounting
    def reconcile(self) -> dict:
        ledger = [l for l in self.usage_ledger() if "seq" in l]
        seqs = [l["seq"] for l in ledger]
        receipts = [l["receipt_id"] for l in ledger if l.get("receipt_id")]
        report = {"ledgered": len(ledger), "queued": self.queued_count(),
                  "distinct_seqs": len(set(seqs)),
                  "receipts": len(receipts),
                  "unique_receipts": len(set(receipts)),
                  "local_fallback": sum(1 for l in ledger
                                        if l.get("source") == "local-fallback")}
        report["ok"] = (report["ledgered"] == report["distinct_seqs"]
                        and report["receipts"] == report["unique_receipts"])
        return report
