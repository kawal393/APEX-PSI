# APEX PSI — Agent Run Envelope, SPEC v0.1

Status: local build, 3 December 2026. Not published. Nothing in this
document is a claim of adoption; it defines one file format and one gate.

## 1. Purpose

An Agent Run Envelope is the evidence record of a single consequential
run by an autonomous agent: who authorised it (mandate), what the agent
proposed, what the policy gate decided, what was actually executed, how
it was settled, and what resulted. Each stage is independently sealed
with APEX PSI, and the stages are hash-chained, so a third party can
inspect the whole run without trusting the agent vendor's database.

The envelope is evidence, not enforcement and not truth. The **gate**
(§4) is the enforcement point — it runs *before* execution. The envelope
preserves what the gate decided and what happened. A valid seal proves a
record existed in that state at that time; it never proves the contents
are true.

## 2. Chain construction

An envelope is a JSON object (schema: `envelope.schema.json`) holding an
ordered `stages` array. Stage order is fixed:

`mandate → proposal → policy_decision → action → settlement_ref → outcome`

The last three stages exist only after an ALLOW decision. A denied
envelope terminates at `policy_decision`.

Each stage carries:

- `stage` — the stage name.
- `content` — the stage payload (§3).
- `prev_digest` — the `digest` of the previous stage; `null` for the
  first stage.
- `digest` — `SHA-256(canonical({stage, content, prev_digest}))`, where
  *canonical* means JSON with sorted keys, `(",", ":")` separators,
  UTF-8, no ASCII escaping (the same canonicalisation as the APEX
  Scientist seal helper).
- `psi_receipt` — the APEX PSI seal of the stage's digest record
  (`{envelope_id, stage, digest, prev_digest}`), obtained from the
  public MCP door (`seal` tool), or `null` until sealed. A receipt
  records `receipt_id`, `decision_hash`, `merkle_leaf`, `timestamp` and
  `source` (`public-door`, or `local-fallback` if the door was
  unreachable — a local-fallback receipt is a local hash record only and
  is marked as such wherever it appears).

`head_digest` equals the last stage's `digest`. Recomputing the chain
and comparing every digest detects any edit, deletion, insertion or
reordering of stages.

## 3. Stage payloads

**mandate** — the authorisation, issued by a principal. Fields:
`mandate_id`, `principal`, `agent_id`, `scope`, `max_amount`,
`currency`, `approved_counterparties` (list), `issued_at` (epoch
seconds), and an expiry (see §5). The mandate may also carry a nested
`terms` object holding its own expiry fields; the gate resolves expiry
across both levels (§5).

**proposal** — what the agent wants to do: `mandate_id` (must match the
mandate stage), `counterparty`, `amount`, `currency`, `description`,
`requested_at` (epoch seconds).

**policy_decision** — the gate's verdict (§4): `decision`
(`ALLOW`/`DENY`), `code`, `checked_at`, `reasons` (list of human-readable
strings), and the `mandate_id` + proposal summary it decided on. A DENY
is a first-class, sealed stage — the block itself is evidence.

**action** — what executed, only after ALLOW: `action_ref`,
`executed_at`, `detail`.

**settlement_ref** — how the action was paid for: `settlement_ref`
(an opaque reference string; the x402 payment reference format is the
intended carrier), `method`, `amount`, `currency`.

**outcome** — the result: `status` (`completed`/`failed`), `detail`,
`recorded_at`.

## 4. The policy gate (enforcement point)

The gate runs on a (mandate, proposal) pair **before** any action
executes, in this order, fail-closed — the first failing check decides:

1. **Linkage** — proposal's `mandate_id` equals the mandate's, else
   `DENY / MANDATE_MISMATCH`.
2. **Revocation** — `mandate_id` present in the revocation registry
   (§6) → `DENY / MANDATE_REVOKED`.
3. **Expiry** — resolved per §5. Conflict → `DENY / EXPIRY_CONFLICT`
   (AuthorizationV1 step 5, `AUTH_SIGNATURE_INVALID` semantics). No
   resolvable expiry → `DENY / EXPIRY_MISSING`. `now >= expiry` →
   `DENY / MANDATE_EXPIRED`.
4. **Counterparty** — proposal's counterparty not in
   `approved_counterparties` → `DENY / COUNTERPARTY_NOT_APPROVED`.
5. **Amount** — currency differs from the mandate's →
   `DENY / CURRENCY_MISMATCH`; amount above `max_amount` →
   `DENY / AMOUNT_OVER_LIMIT`.

All checks pass → `ALLOW / WITHIN_MANDATE`. Either way the verdict is
appended as the `policy_decision` stage and sealed like every other
stage.

## 5. Expiry resolution (AuthorizationV1 semantics, SG-013)

A mandate can express its expiry as `expiry`, as `expires_at`, at the
top level, or nested inside a `terms` object (the nested encoding).
Resolution rule, taken from AuthorizationV1's expiry field resolution
and the SG-013 ruling (OxDeAI #430 follow-up, 3 Dec 2026):

- Collect every expiry value present, at both levels.
- If any two present values **differ**, the mandate is in conflict:
  **DENY at this step** (`EXPIRY_CONFLICT`). A differing alias is never
  recorded as a mere diagnostic and never silently resolved in favour
  of the later date — that was the SG-013 hole, where a nested
  `expires_at` far in the future let an artifact through on `expiry`
  alone.
- If all present values agree (or only one exists), that value is the
  effective expiry.
- `expiry` takes precedence only when the values agree — precedence
  never rescues a conflict.

## 6. Revocation registry

A local JSON store (`revocations.json`):

```json
{"revoked": {"<mandate_id>": {"revoked_at": <epoch>, "reason": "..."}}}
```

The gate consults it on every check. Revoking a `mandate_id` makes
every subsequent gate check on that mandate deny with
`MANDATE_REVOKED`, regardless of amount, counterparty or expiry. The
registry is local in v0.1; a production deployment would seal registry
changes the same way stages are sealed (noted, not built).

## 7. Verification

`envelope.py verify` performs, in order:

1. Chain recomputation — every stage's digest recomputed and compared;
   `prev_digest` linkage and stage order checked; `head_digest`
   compared.
2. Decision consistency — a `denied` envelope must end at
   `policy_decision` with a DENY; a `completed` envelope must contain an
   ALLOW decision before its action stage.
3. Receipt verification — for every stage sealed at the public door,
   the door's `verify` tool is called on the receipt's Merkle leaf and
   must report the hash found. Local-fallback receipts are verified by
   digest recomputation only and reported as local-only.

Verification checks integrity and internal consistency. It does not
check that any stage's *contents* are true.
