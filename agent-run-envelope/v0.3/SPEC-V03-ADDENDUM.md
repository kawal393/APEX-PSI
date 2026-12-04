# SPEC ADDENDUM — Agent Run Envelope v0.3

Delta over v0.2 (`../v0.2/SPEC-V02-ADDENDUM.md`). Everything not
mentioned here is unchanged: the six-stage hash chain, stage payloads,
sealing, and the v0.1/v0.2 gate checks in their order.

## 1. The wall (framework wiring)

Enforcement is no longer opt-in for LangChain agents. The
`langchain-apex-psi` package (v0.2.0) carries:

- `GatedActionTool` — a LangChain tool wrapping an arbitrary callable.
  Each invocation opens an envelope on the gateway, submits the call
  as a proposal, and runs the callable ONLY after an ALLOW decision.
  On DENY the callable never runs and the denial is sealed as the
  envelope's `policy_decision` stage.
- `EnvelopeGateCallbackHandler` — a callback that gates any other
  tool in a chain: `on_tool_start` submits the tool input as a
  proposal and raises `GateDeniedError` on DENY (the tool body never
  executes); `on_tool_end` completes and seals the envelope.

The gateway remains the only path to a decision; the wiring holds no
gate logic of its own, so there is one gate implementation to audit.

## 2. Signed registries

The principal key registry and the revocation registry are
Ed25519-signed documents (`registries.py`):

    {"format": "apex-envelope-signed-registry",
     "registry_version": "0.3", "kind": "principals"|"revocations",
     "signer": <operator name>, "updated_at": <epoch>, "entries": {...},
     "signature": {"alg": "Ed25519", "kid", "public_key", "sig"}}

The signature covers the domain-prefixed canonical document without
the signature field (`APEX-ENVELOPE-PRINCIPALS-V1\n` /
`APEX-ENVELOPE-REVOCATIONS-V1\n`). Entries keep the v0.1/v0.2 inner
shapes (principals: principal → {kid, alg, public_key}; revocations:
mandate_id → {revoked_at, reason}).

## 3. Gate order, v0.3

Fail-closed; first failure decides; every DENY is appended and sealed
as the `policy_decision` stage.

  -1. Registry verification — both registries verified as signed
      documents (and, where an operator key is pinned, signed BY that
      key). Any failure → DENY / REGISTRY_UNTRUSTED.
   0. Mandate signature (v0.2) — SIGNATURE_MISSING / SIGNATURE_INVALID.
   1. Linkage — MANDATE_MISMATCH.
   2. Revocation — MANDATE_REVOKED.
   3. Expiry (SG-013) — EXPIRY_CONFLICT / EXPIRY_MISSING / MANDATE_EXPIRED.
   4. Counterparty — COUNTERPARTY_NOT_APPROVED.
   5. Currency, then amount — CURRENCY_MISMATCH / AMOUNT_OVER_LIMIT.

## 4. Batched metering

Gateway metering no longer seals synchronously per call
(`programme3.py`). Uses are appended to a durable queue
(`metering-queue.jsonl`) with sequence numbers; a flush seals them in
order into `usage-ledger.jsonl`. A use leaves the queue only once its
ledger line exists; a use already in the ledger is dequeued without
re-sealing, so a crash mid-flush can neither lose nor double-count a
use. Door failures are recorded on the ledger line
(`local-fallback`), as in v0.2. `reconcile()` reports ledgered /
distinct sequence numbers / unique receipt ids and must hold exactly
before counts are quoted.

## 5. Claim discipline

Unchanged, restated because v0.3 makes the system easier to overclaim
about: an envelope shows that identified parties made statements and
that the statements are unchanged since they were sealed. It does not
show that any statement is true. The `settlement_ref` stage binds a
payment reference string; until a live payment scheme is wired (it
requires the operator's wallet), that stage proves the binding
mechanism, not a payment.
