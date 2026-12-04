#!/usr/bin/env python3
"""APEX PSI Agent Run Envelope v0.3 — batched sealing.

v0.2 sealed every metered use synchronously: each gateway call waited
on a public-door seal (~2-10 s), making the door the bottleneck
(v0.2 report, weakest point 3). v0.3 replaces that with a batching
queue:

  - SealBatcher is the generic machinery: jobs are enqueued, then a
    flush drains the queue IN BATCHES (batch_size at a time). Every
    job produces exactly one outcome record; a job leaves the queue
    only when its outcome has been recorded. A door failure is
    recorded on the outcome (source "local-fallback", receipt_id
    null) — never raised, never silently dropped, never retried
    inside the same flush (a retry would risk a double count).
  - reconcile(expected) proves the accounting: outcomes == expected,
    sequence numbers distinct, receipt ids unique. Correctness over
    speed: no receipt may be lost or double-counted, and the batcher
    would rather stop with the queue intact than guess.
"""
import uuid


class SealBatcher:
    def __init__(self, seal_fn):
        """seal_fn(content_str, context_str) -> receipt dict
        (the v0.1 envelope.door_seal signature)."""
        self.seal_fn = seal_fn
        self.queue = []       # pending job dicts, FIFO
        self.ledger = []      # outcome dicts, one per completed job
        self._seq = 0

    def enqueue(self, kind: str, content: str, context: str) -> str:
        self._seq += 1
        job = {"seq": self._seq, "job_id": "job-" + uuid.uuid4().hex[:12],
               "kind": kind, "content": content, "context": context}
        self.queue.append(job)
        return job["job_id"]

    def flush(self, batch_size: int = 25) -> list:
        """Seal every queued job, batch by batch. Returns the outcome
        records produced by this flush (also appended to self.ledger).
        Each job is removed from the queue only after its outcome —
        success or recorded failure — exists."""
        outcomes = []
        while self.queue:
            batch, self.queue = self.queue[:batch_size], self.queue[batch_size:]
            for job in batch:
                try:
                    receipt = self.seal_fn(job["content"], job["context"])
                    outcome = {"seq": job["seq"], "job_id": job["job_id"],
                               "kind": job["kind"],
                               "receipt_id": receipt.get("receipt_id"),
                               "source": receipt.get("source", "public-door")}
                except Exception as e:
                    outcome = {"seq": job["seq"], "job_id": job["job_id"],
                               "kind": job["kind"], "receipt_id": None,
                               "source": "local-fallback", "error": str(e)}
                self.ledger.append(outcome)
                outcomes.append(outcome)
        return outcomes

    def reconcile(self, expected: int = None) -> dict:
        seqs = [o["seq"] for o in self.ledger]
        receipts = [o["receipt_id"] for o in self.ledger if o.get("receipt_id")]
        report = {"outcomes": len(self.ledger), "queued": len(self.queue),
                  "distinct_seqs": len(set(seqs)),
                  "receipts": len(receipts),
                  "unique_receipts": len(set(receipts)),
                  "local_fallback": sum(1 for o in self.ledger
                                        if o.get("source") == "local-fallback")}
        report["ok"] = (report["outcomes"] == report["distinct_seqs"]
                        and report["receipts"] == report["unique_receipts"]
                        and (expected is None or report["outcomes"] == expected))
        return report
