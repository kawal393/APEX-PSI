# BUILD REPORT — Agent Run Envelope v0.3

Date: 4 December 2026 (Australia/Sydney). Ordered by Master on the
4 Dec 2026 voice call ("पब्लिश तो मैं अभी कर दूंगा, तू बस सारा सारा चीज़
कर दे — फिर पूरा खेल बना GitHub पर सब कुछ"; "बिल्कुल तेज़ी से बना, कोई
ग़लती मत करियो"). Built on v0.1 and v0.2, which were read and reused,
not rebuilt. Everything below was actually run on this machine; where
a run failed first and was fixed, both the failure and the fix are
recorded (there were no build failures in this round — the one
operational hiccup, a `cp` over a `__pycache__` directory while
staging the GitHub push, was in file copying, not in the product, and
was redone excluding caches).

## What was built

### 1. THE WALL — LangChain wiring through the gateway (DONE, proven live)

The v0.1/v0.2 weakest point — "the gate is a library, not a wall" —
is closed for LangChain agents. In the `langchain-apex-psi` package
(now version 0.2.0, `~/workspace/langchain-hf/langchain-apex-psi/`):

- `_gateway.py` — `GatewayClient`, a stdlib client for the gateway
  service (register, register principal, create/propose/gate/execute/
  seal/fetch envelopes, metering flush, usage).
- `gated.py` — `GatedActionTool`: a LangChain tool wrapping any
  callable. Every invocation opens an envelope at the gateway and
  submits the call as a proposal under the signed mandate; the
  callable runs ONLY after ALLOW. On DENY it never runs, the denial
  is sealed as the `policy_decision` stage, and the tool returns the
  denial. Also `EnvelopeGateCallbackHandler`: `on_tool_start`
  submits any other tool's input as a proposal and raises
  `GateDeniedError` on DENY (the tool body never executes);
  `on_tool_end` completes and seals the envelope.
- Package tests: 9/9 (the 5 pre-existing plus 4 new gated tests with
  a fake gateway: ALLOW executes exactly once after the gate; DENY
  never executes and seals; callback DENY raises; callback ALLOW
  completes on tool end).

**Live proof** (`v0.3/demo_wall.py`, run twice — standalone and
inside the regression — ALL CHECKS PASSED both times): the demo
spawns the v0.3 gateway itself, registers a fictional institution
and principal, signs a mandate, and drives the real
`GatedActionTool`:

- (a) AUD 3,200 inside the mandate → ALLOW → the wrapped executor
  RAN (exactly once) → envelope completed and sealed.
- (b) AUD 7,500 over the AUD 5,000 limit → DENY/AMOUNT_OVER_LIMIT →
  **the executor never ran** (execution log checked) → the denial
  sealed; the envelope terminates at `policy_decision`.
- Verification was independent of the gateway: stage digests
  recomputed locally, every stage's Merkle leaf confirmed directly
  with the public door.

Receipts of the final (regression) run — case (a), six stages:
`APEX-NTR-F2256C23ACDE18DF` (mandate), `APEX-NTR-5B6CEE3FDCC15696`
(proposal), `APEX-NTR-A65A07D01A2BEF6A` (policy_decision),
`APEX-NTR-465FD27083BCF4DF` (action), `APEX-NTR-2DA8A9C7EC4A094F`
(settlement_ref), `APEX-NTR-0F1714E47FC14338` (outcome).
Case (b), three stages: `APEX-NTR-0D71273B668EA1C9` (mandate),
`APEX-NTR-71B7BB7D639C9AD4` (proposal), `APEX-NTR-33008E105C83D260`
(policy_decision — the sealed denial).
The standalone run sealed its own set (a: E5E61A3C…, 82FEFB35…,
6B6F7863…, F6913D0A…, 5EA64AF1…, 92E30C0F…; b: 08F78313…,
A55059EB…, 2C582A74…), also all checks passed. Metering in both
runs: 13 metered calls → 13 ledgered, 13 unique receipts, 0 local
fallbacks.

### 2. SIGNED REGISTRIES (DONE, 14/14 checks)

`v0.3/registries.py`: the principal registry and the revocation
registry are Ed25519-signed documents (domain-prefixed canonical
form; entries keep the v0.1/v0.2 inner shapes). The v0.3 gate
(`envelope3.py`) verifies BOTH registries — and, where an operator
key is pinned, that they were signed by that key — before reading
any entry. Failure denies every proposal with
DENY / REGISTRY_UNTRUSTED. Checks (`test_signed_registries.py`,
offline): valid registry accepted; tampered entry refused; wrong
signer refused; unsigned registry refused; wrong-kind refused — for
both registries — plus gate integration: valid registries → ALLOW;
signed revocation → MANDATE_REVOKED; **a revocation entry removed by
tampering → REGISTRY_UNTRUSTED (the un-revoke attack stops the
system instead of succeeding)**; v0.2 checks still run after
registry verification.

### 3. BATCHED METERING (DONE, 7/7 checks)

`v0.3/batching.py` (generic SealBatcher) and `v0.3/programme3.py`
(BatchedProgrammeStore): metered uses are appended to a durable
queue with sequence numbers; flush seals them in order into the
usage ledger. A use leaves the queue only once its ledger line
exists; a use already ledgered is dequeued without re-sealing, so a
crash mid-flush can neither lose nor double-count a use. Checks
(`test_batching.py`, offline, fake door): 25 uses across two
institutions → 25 door calls → 25 ledgered / 25 distinct seqs / 25
unique receipts; batcher drains in batches of 3; simulated door
failures recorded as local-fallback lines with counts still
reconciling (7/7); crash simulation (ledger written, event still
queued) → no second seal, counted exactly once. The gateway
auto-flushes at a queue threshold (default 10) and on
POST /metering/flush; GET /usage returns the reconciliation.

### Gateway service v0.3

`v0.3/gateway_service3.py`: the v0.2 routes, plus signed-registry
state (created signed at first start, verified at startup —
an invalid registry stops the service), POST /principals (adds a
principal to the signed registry and re-signs), POST /revocations
(re-signs; no un-revoke route), POST /metering/flush, and the v0.3
gate on every gate call (registries re-loaded and re-verified per
call). Envelopes are version "0.3" (`envelope.schema.v0.3.json`,
`SPEC-V03-ADDENDUM.md`).

### 4. IETF draft -04 fold-in (DONE, local only)

`~/workspace/your_files/ietf/draft-singh-psi-agent-04-DRAFT.txt`:
NEW Appendix A, "The Agent Run Envelope (an implementation
profile)" — A.1 the stage chain and stage-to-statement
correspondence; A.2 the gate check order (signed-registry
verification → mandate signature → linkage → revocation → expiry →
counterparty → currency → amount) and the requirement that a
deployment wire the gate into the framework itself; A.3 the claim
discipline (statements made and unchanged since sealing — never
that they are true). The draft went from 17 to 19 pages; the
appendix occupies pages 18–19, one Table of Contents entry was
added, and NO existing text or page number changed (content-level
diff of the de-paginated texts: 67 lines added, 0 removed; every
page machine-checked at 57 lines, footers 1–19 in order).
`CHANGES-03-to-04.md` records this as change 16, including the
deliberate non-change: the Abstract and §1 revision note were not
extended to mention the appendix — that is a filing-day decision.
Nothing was submitted to the IETF.

### 5. FULL REGRESSION — 7/7 suites passed

`v0.3/run_all_checks.py` → `v0.3/regression-out/REGRESSION-REPORT.md`:

| Suite | Result |
|---|---|
| v0.1 demo (3 cases + tamper + 7 gate unit checks, run in a /tmp copy so the recorded v0.1 outputs were not overwritten) | PASS |
| v0.2 Ed25519 interop (8/8) | PASS |
| v0.2 signature gate (12/12, incl. SG-013 regression → DENY/EXPIRY_CONFLICT) | PASS |
| v0.3 signed registries (14/14) | PASS |
| v0.3 batched metering (7/7) | PASS |
| langchain-apex-psi package tests (9/9) | PASS |
| v0.3 wall demo (live, 13/13) | PASS |

## GitHub

The complete envelope (v0.1 + v0.2 + v0.3 code, specs, reports,
recorded demo outputs; demo state directories excluded — they hold
institution key hashes and, in the wall demo's case, a throwaway
demo operator seed, which was also deleted from the local demo
output after the runs) is pushed to **kawal393/apex-signal-sovereign**
under `agent-run-envelope/`, mirroring the `consensus-engine/`
precedent:

- Code commit: **ad5e30d1acad8714145c962c41b265e19c4fd38c** (50 files).
- Read-back verification: every one of the 50 files was listed back
  from GitHub and its blob SHA compared with the locally computed
  git blob hash — **all 50 match; none missing, none extra**.
- This report is pushed in a follow-up commit on the same branch;
  its hash is in the completion handoff, not in this file (a file
  cannot contain the hash of the commit that contains it).
- The LangChain wiring's canonical home remains the
  `langchain-apex-psi` package; copies of `gated.py`, `_gateway.py`
  and `test_gated.py` sit in `agent-run-envelope/v0.3/langchain/` so
  the pushed tree is self-contained.

## Honest remaining edges

1. **Live settlement is still a stub.** `settlement_ref` binds an
   x402-style reference string; no live payment was executed or
   verified. The interface is wired and ready; making it real needs
   Master's wallet sitting (out of scope for this build, by the
   build order itself).
2. **The service is still a local proof, not a deployment.** Binds
   127.0.0.1, no TLS, no rate limiting, single-process state files.
   The gateway process also holds the operator seed (from
   `--operator-keys`) so it can re-sign registries; a deployment
   needs deliberate key custody (an HSM or a separate signing
   service), rotation, and an operator-only restriction on
   POST /principals — in this local proof any authenticated
   institution can register a principal, which a deployment must
   NOT allow.
3. **The wall covers LangChain.** Other frameworks (LangGraph
   direct, OpenAI/Anthropic SDK wrappers in the site tree) are not
   wired through the gateway yet; the callback handler is the
   pattern to reuse. An agent that does not use the wired tool or
   handler at all is outside the wall by construction — the wall
   governs the paths it is attached to.
4. **Batched metering trades immediacy for throughput.** Between
   flushes, uses exist only in the local queue file; the queue is
   durable (append-only file, exactly-once flush), but a use is not
   door-sealed until its flush. The auto-flush threshold bounds the
   window (default 10 calls).
5. **Not published anywhere else.** PyPI/HF publishing of
   `langchain-apex-psi` 0.2.0 awaits Master's accounts; the IETF -04
   appendix awaits his filing-day decisions. Nothing was emailed,
   submitted, or published to any site in this build.

## Confirmation

- Published to GitHub: yes — commit above, read-back verified.
- Published anywhere else: nothing. Sent: nothing. Payments: none.
- The only other outward effect is receipts sealed in the public
  APEX PSI ledger by the demos and regression: the wall demo runs
  (9 envelope-stage + 13 metering receipts, twice) and the v0.1
  regression demo (12 envelope-stage receipts), all accounted for
  above or in the regression report.
