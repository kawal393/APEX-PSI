# Repair notary resource-limit failures

## Confirmed finding
The cited code is still present. A disposable-key Deno measurement performed **34,880 SHA-256 calls** to expand one cold LMS epoch (2,123 ms on this sandbox), versus 565 calls for a subsequent signature. The LMS cache is worker-local and only populated after expansion; fresh workers and new epochs repeat the full computation. ML-DSA also derives its deterministic keypair on every call.

The supplied production evidence reports 60 HTTP 546 responses. The currently available function log window contains only recent boot messages, so it does not independently reproduce that historical count. Local timing is not a measurement of production CPU limits.

This is a shared cryptographic-path repair, not a safe one-line change. No application code or deployed function has been changed; keep the finding open until production verification passes.

## Scope
Repair only this resource-limit finding. Preserve receipt formats, key derivation, published identities, required signatures, atomic LMS slot allocation, quotas and existing verification behavior. Do not alter the seal pages or unrelated security findings.

## Implementation sequence
1. **Remove repeated ML-DSA key generation.** Cache initialization as a single shared promise per worker, including concurrent callers. Keep private key material in memory only, reset failed initialization for retry, and preserve the exact existing derivation.
2. **Make cold LMS computation bounded.** Replace the thousands of asynchronous Web Crypto hash handoffs in the LMS hot path with a pinned, proven SHA-256 implementation, preserving every input byte and domain separator. Bound epoch caching and deduplicate concurrent expansion. Measure cold expansion, epoch rotation and signing under the deployed runtime; caching alone is not acceptance.
3. **If cold computation still exceeds the hosting budget, precompute public LMS trees outside receipt requests.** Use bounded preparation batches and a private, service-only store of public tree nodes indexed by signing identity and epoch. Never persist private seeds or chain secrets. Prepare future epochs before use; an unavailable tree must produce an explicit temporary failure, never an unsigned receipt or reused slot. This stage requires explicit table grants and RLS, and confirmation that its migration landed before dependent functions deploy.
4. **Deploy and verify the affected signing functions.** Check every caller of the changed shared code; do not launch a backfill or change other endpoints' product behavior.

## Acceptance checks
- Deterministic LMS roots and signatures remain byte-identical to the current implementation for fixed test seeds, including an epoch boundary.
- Existing and newly generated LMS and ML-DSA signatures verify; altered messages fail.
- Concurrent initialization is single-flight, caches stay bounded, failures can retry, and atomic slot allocation remains unchanged.
- Cold-worker and epoch-boundary requests finish inside the hosting resource budget, without removing any required signature.
- Create a clearly labelled diagnostic receipt through Universal Seal using a test account; read it back through the public verifier and confirm the expected signatures. Do not submit a public Impact Wall testimony.
- Verify the same receipt through the API, inspect fresh function logs for resource failures, and run the affected tests.
- Mark monitoring finding `error_log_finding_d23cada8910582b94314c4c0031ac27a` fixed only after deployed checks pass. If production cold/rotation coverage cannot be exercised, report that gap rather than claiming resolution.

## Technical safeguards
Keep LMS one-time counters in the existing database allocator; a failed request consumes its reserved slot rather than recycling it. Do not change signing seeds, trust anchors, Merkle profiles or signature encodings. Record the chosen cache/computation architecture in project guidance within its size budget. No changes to unrelated findings.
