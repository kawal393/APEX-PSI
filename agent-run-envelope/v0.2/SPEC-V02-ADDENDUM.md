# APEX PSI — Agent Run Envelope, SPEC v0.2 ADDENDUM

Status: local build, 3 December 2026. Not published. This addendum
extends SPEC.md (v0.1) — everything in v0.1 stands unless changed here.

## A. Mandate signature (new in v0.2)

The mandate stage content carries a `signature` block:

```json
"signature": {"alg": "Ed25519", "kid": "<key id>",
              "sig": "<standard base64>", "public_key": "<standard base64>"}
```

- Algorithm: **Ed25519** (AuthorizationV1's accepted algorithm).
- Preimage: `"APEX-ENVELOPE-MANDATE-V1\n"` (UTF-8) followed by the
  canonical JSON of the mandate body **with the `signature` field
  removed**. (AuthorizationV1: the signed payload MUST be
  canonicalized before signing; a signature never signs itself. The
  domain prefix follows AuthorizationV1 Encoding A's pattern.)
- Trust: a **principal key registry** (operator-held trusted key set)
  maps principal name → {kid, alg, public_key}. The gate verifies
  against the registry key; the key embedded in the mandate must
  equal the registered key. A mandate signed by an unregistered
  principal, or carrying a self-issued key, verifies nothing.

## B. Gate order (v0.2)

Fail-closed, first failure decides:

0. **Signature** — no signature block → `DENY / SIGNATURE_MISSING`;
   unknown principal, alg/kid/key mismatch, or a signature that does
   not verify over the mandate body → `DENY / SIGNATURE_INVALID`.
1. Linkage → 2. Revocation → 3. Expiry (SG-013 rule, unchanged) →
4. Counterparty → 5. Amount/currency — the v0.1 checks, unchanged,
in their existing order.

A step-0 DENY is appended and sealed as the `policy_decision` stage
exactly like any other denial. `envelope_version` is `"0.2"`
(schema: `envelope.schema.v0.2.json`).

## C. Gateway service (local)

REST-style HTTP service (127.0.0.1) wrapping the envelope operations:
institution registration; create envelope; propose; gate; execute;
seal; fetch; verify; revoke; usage summary. Authenticated routes take
an institution API key (`X-Api-Key`); only the SHA-256 hash of a key
is stored. Every authenticated call is metered: one usage-ledger line
plus one PSI seal of the usage record at the public door.

## D. What v0.2 does not change

The six-stage chain, digest construction, SG-013 expiry semantics,
revocation behaviour, and the settlement_ref stage (still an x402
reference string, still a stub — no live payment) are exactly as in
v0.1.
