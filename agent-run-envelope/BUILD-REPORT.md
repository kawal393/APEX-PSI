# BUILD REPORT — Agent Run Envelope v0.1

Date: 3 December 2026 (Australia/Sydney). Ordered by Master on the
3 Dec 2026 voice call ("तूने वो एजेंट मैंडेट वाला पूरा काम खुद बनाना है,
कोडिंग करनी है"). **Local build only. Nothing published, nothing
pushed, nothing sent.** Master reviews before anything moves.

## What was built (this folder)

| File | What it is |
|---|---|
| `envelope.schema.json` | JSON Schema for the envelope: six stages, hash-chained, `envelope_version` const `0.1` |
| `SPEC.md` | The specification: chain construction, stage payloads, gate order, expiry resolution (SG-013 rule), revocation registry, verification |
| `envelope.py` | The gateway: door client, chain builder, policy gate, revocation registry, CLI (`create / propose / gate / execute / seal / verify / revoke / unrevoke`) |
| `demo.py` | The demo: cases (a) within-mandate, (b) over-limit, (c) after revocation, plus a tamper check |
| `revocations.json` | The shipped revocation store (empty) |
| `demo-out/` | Demo outputs: three sealed envelopes, transcript, summary, gate unit checks |

Reused, not rebuilt: the public-door seal call pattern from the APEX
Scientist helper (`apex-scientist/seal_hypothesis.py` — JSON-RPC
`tools/call`, SSE-tolerant parsing, same canonical JSON); the
AuthorizationV1 expiry semantics and the SG-013 ruling from the OxDeAI
work (`~/workspace/your_files/ange-oxdeai/SG013-FIX-REPORT.md`).

## The five pieces, as specified

1. **Envelope schema** — six stages (`mandate, proposal,
   policy_decision, action, settlement_ref, outcome`); each stage's
   digest is SHA-256 over the canonical JSON of
   `{stage, content, prev_digest}` — a hash-chain; each stage carries
   its own PSI receipt. Versioned `0.1`.
2. **Policy gate** — runs before execution, fail-closed, in order:
   linkage → revocation → expiry → counterparty → amount/currency.
   A DENY is appended and sealed as the `policy_decision` stage; the
   block itself is evidence.
3. **Settlement binding** — `settlement_ref` stage carries an
   x402-style payment reference string into the chain (stub string in
   the demo; no live payment attempted).
4. **Revocation check** — local JSON registry; the gate consults it on
   every check; revocation denies regardless of amount or expiry.
5. **Gateway + demo** — the CLI above, and `demo.py`.

## What ran, and what passed

### Transport fault found and fixed first (honest record)

The first full demo run passed every gate check but **all 12 seals
fell back to local-only**: the door's seal response is a large chunked
body that this machine's egress proxy delivers to curl and to
python-requests, but urllib's read fails on it with
`IncompleteRead(0 bytes read)`. The door itself was never down — a
curl probe sealed fine (receipt `APEX-NTR-9D41D93C026827EE`), and a
requests probe sealed and verified (receipt
`APEX-NTR-44333F029DB4F30B`); those two are diagnostic probes, not
envelope stages. Fix: the door client now prefers python-requests and
keeps urllib as fallback. One re-run attempt was interrupted by a
service restart before it produced any records; the run reported
below is the clean re-run after the fix.

### Demo (final run) — ALL CHECKS PASSED

Demo mandate: limit AUD 5,000, approved counterparties
`supplier-a`/`supplier-b`, expiry 24 h out. Full transcript:
`demo-out/demo-transcript.txt`; summary: `demo-out/demo-summary.json`.

**(a) Within mandate (AUD 3,200)** — gate `ALLOW / WITHIN_MANDATE`;
executed; all six stages sealed at the public door; end-to-end
verification passed, with the door's `verify` tool confirming every
stage's Merkle leaf (`found=true` × 6):

| Stage | Receipt |
|---|---|
| mandate | APEX-NTR-6A7264BA54DDCB33 |
| proposal | APEX-NTR-751871521B7ACA65 |
| policy_decision | APEX-NTR-25968043A5F947EA |
| action | APEX-NTR-39AFAC3B83800E4E |
| settlement_ref | APEX-NTR-B74E8471EA01E0C8 |
| outcome | APEX-NTR-05111502FBF5B24E |

**(b) Over limit (AUD 7,500)** — gate `DENY / AMOUNT_OVER_LIMIT`
**before** any action stage existed; the three stages (mandate,
proposal, denial) sealed and verified (`found=true` × 3):
`APEX-NTR-4DDD24AAF4FED2CF`, `APEX-NTR-F9F8790DBACBF1D7`,
`APEX-NTR-F2BF86E1E951DD68`.

**(c) After revocation** — the identical in-limit AUD 3,200 purchase
re-run after `mdt-demo-0001` was revoked: gate
`DENY / MANDATE_REVOKED`; stages sealed and verified
(`found=true` × 3): `APEX-NTR-D528BDAB86AE5E07`,
`APEX-NTR-CB69D3B20E90F5D5`, `APEX-NTR-655AC8CA3D3CB493`.

**Tamper check** — one field of case (a)'s sealed outcome stage
altered: verification failed with `stage outcome: digest mismatch`,
as required.

**All 12 envelope-stage receipts are public-door receipts. None are
local-only.** (The superseded first run's LOCAL-* receipts were
discarded with that run's outputs.)

### Gate unit checks — 7/7 PASS (`demo-out/gate-unit-checks.txt`)

- Nested expiry conflict in the SG-013 shape (top-level `expires_at`
  far future vs `terms.expiry` near) → `DENY / EXPIRY_CONFLICT`
- Nested expiry values agree → `ALLOW`
- Nested-only expiry, in the past → `DENY / MANDATE_EXPIRED`
- Expired mandate → `DENY / MANDATE_EXPIRED`
- Unapproved counterparty → `DENY / COUNTERPARTY_NOT_APPROVED`
- Currency mismatch → `DENY / CURRENCY_MISMATCH`
- Missing expiry → `DENY / EXPIRY_MISSING`

### Schema + CLI

- All three demo envelopes validate against `envelope.schema.json`
  (python-jsonschema): 3/3.
- CLI smoke test (in /tmp): `create → propose → gate (ALLOW) →
  execute → revoke` all worked. Its offline `verify` reported the
  stages as "not sealed" — correct fail-closed behaviour, because the
  smoke test deliberately never ran the `seal` step.

## Weakest points (named before Master finds them)

1. **The gate is a library, not a wall.** Nothing yet forces a real
   agent through it — enforcement exists only where a caller chooses
   to call `run_gate` before executing. Wiring it into an actual
   agent loop (e.g. the LangChain package) is the next build, and is
   what turns this from a record format into an enforcement point.
2. **The mandate itself is not authenticated.** The gate checks a
   mandate's terms, and the envelope seals the mandate — but v0.1
   does not verify a principal's signature over the mandate
   (AuthorizationV1's signature steps are not re-implemented here).
   Whoever can write a mandate file can write generous terms. This
   is the largest honest gap.
3. **The revocation registry is an unsigned local JSON file.**
   Anyone with write access can un-revoke. SPEC.md notes the fix
   (seal registry changes like stages); not built in v0.1.
4. **Transport dependency.** Door sealing from this machine works via
   python-requests through the egress proxy; the urllib fallback
   fails on large seal responses here. On a machine without requests,
   seals would fall back to local-only until the transport is fixed.
5. **Settlement is a stub string.** No real x402 payment was executed
   or bound; the `settlement_ref` stage proves the *binding
   mechanism*, not a payment.

## Confirmation

- Published: nothing. Pushed: nothing. Sent: nothing.
- The only outward effect of this build is receipts sealed in the
  public APEX PSI ledger: the 14 accounted for above (12 envelope
  stages + 2 diagnostic probes). The service-restart-interrupted run
  may additionally have sealed a small number of case-(a) stage
  records at the door before it was killed; no local record of them
  survives, so they are not counted or claimed here.
- Everything else is local files in this folder.
