# BUILD REPORT — Agent Run Envelope v0.2

Date: 3 December 2026 (Australia/Sydney). Ordered by Master ("Begin",
3 Dec 2026). **Local build only. Nothing published, nothing pushed,
nothing sent.** Master reviews before anything moves. Everything below
was actually run on this machine; where a run failed first and was
fixed, both the failure and the fix are recorded.

Built on v0.1 (`../envelope.py`, `../SPEC.md`, `../BUILD-REPORT.md`),
which was read and reused, not rebuilt: same six-stage hash chain,
same public-door client (requests-preferred transport, per the v0.1
fault), same revocation registry, same SG-013 expiry semantics
(the SG-013 fix state in `~/workspace/your_files/ange-oxdeai/
SG013-FIX-REPORT.md` was checked first: fix applied locally there,
and the envelope gate remains consistent with it — see the SG-013
regression check in §1).

## What was built (this folder, `v0.2/`)

| File | What it is |
|---|---|
| `ed25519.py` | Pure-Python Ed25519 (RFC 8032), hashlib-only — this machine has neither PyNaCl nor `cryptography` |
| `test_ed25519_interop.py` | Cross-proof of the above against Node.js/OpenSSL, both directions |
| `envelope2.py` | v0.2 library: mandate signing, principal key registry, signature-first gate (`gate_check_v2` / `run_gate_v2`), keygen/sign CLI |
| `envelope.schema.v0.2.json` | v0.1 schema with `envelope_version` const `0.2` |
| `SPEC-V02-ADDENDUM.md` | The v0.2 spec delta: signature block, gate order, service |
| `test_signature_gate.py` | Offline unit checks for the signature gate (12 checks) |
| `programme.py` | Free-programme store: institution registration, hash-only API keys, usage metering with per-use door seals |
| `gateway_service.py` | Local REST service (stdlib http.server, 127.0.0.1) wrapping all envelope operations, with programme auth + metering |
| `sdk/python/apex_envelope_sdk.py` + `smoke_test.py` | Thin Python SDK and its self-contained smoke test |
| `sdk/typescript/index.ts` + `smoke.ts` + `package.json` | Thin TypeScript SDK (incl. a TS mandate signer) and its smoke test |
| `check_programme.py` | Free-programme proof with two fictional institutions |
| `demo_stranger.py` | The cold-run stranger demo with independent verification |
| `smoke-out/`, `programme-out/`, `demo-out-v02/` | State and outputs of the final runs cited below |

## 1. Mandate signature wiring — DONE

Design (AuthorizationV1-consistent): Ed25519 over
`"APEX-ENVELOPE-MANDATE-V1\n" + canonical(mandate body without the
signature field)`; the gate verifies against an operator-held
principal key registry, and the mandate's embedded key must match the
registered key. Gate order: **signature first** (`SIGNATURE_MISSING` /
`SIGNATURE_INVALID`), then the v0.1 checks in their existing order.
A step-0 DENY is appended and sealed as `policy_decision` like any
other denial.

**Crypto proof first** (`test_ed25519_interop.py`, 8/8 PASS, ~0.5 s):
Python derives the same public key from a Node-generated seed; Python
verifies Node's signature; Node verifies Python's signature; tampered
messages and wrong keys rejected both ways. The pure-Python
implementation is therefore interoperable with OpenSSL's Ed25519, not
merely self-consistent.

**Gate unit checks** (`test_signature_gate.py`, **12/12 PASS**, offline):
valid signature + in-mandate → ALLOW/WITHIN_MANDATE; tampered mandate
body after signing → DENY/SIGNATURE_INVALID; tampered + over-limit
still reports SIGNATURE_INVALID (order proof — signature runs before
terms); attacker key (with attacker pubkey embedded, and with the
pubkey field forged) → SIGNATURE_INVALID; unsigned mandate →
SIGNATURE_MISSING; unregistered principal → SIGNATURE_INVALID;
**SG-013 regression**: validly signed mandate with a nested expiry
conflict → DENY/EXPIRY_CONFLICT; signed + revoked → MANDATE_REVOKED;
signed + over-limit → AMOUNT_OVER_LIMIT; `run_gate_v2` appends the
step-0 DENY as `policy_decision`, the envelope terminates there, and
it validates against the v0.2 schema.

## 2. Gateway service + SDKs — DONE

Service routes: register institution; create envelope; propose; gate;
execute; seal; fetch; verify; revoke; usage summary. Every
authenticated call is metered with a door-sealed usage record (§3).

**Python SDK smoke** (`sdk/python/smoke_test.py`, **ALL PASSED**, final
run against the fixed service, ~59 s): unauthenticated call → 401;
fictional institution registered; signed mandate → create → propose →
gate ALLOW → execute → seal → service verify ok. All six stages
sealed at the public door:

| Stage | Receipt |
|---|---|
| mandate | APEX-NTR-48158583AF83B98D |
| proposal | APEX-NTR-07CA9545A539F0DC |
| policy_decision | APEX-NTR-CBF0E82AC1C67A78 |
| action | APEX-NTR-071886CF6F39CC48 |
| settlement_ref | APEX-NTR-18F33DF0C715DF41 |
| outcome | APEX-NTR-C46979670CE82309 |

Institution `inst-fcd0af4a787c`: 7 metered calls, 7 usage receipts.

**TypeScript SDK smoke** (`sdk/typescript/smoke.ts`, **ALL PASSED**,
~44 s): fictional institution `inst-874b6e0268af`; a mandate signed
**in TypeScript** (Node crypto) was verified **by the Python gate** —
the over-limit proposal reached the amount check, proving the
signature (and the TS canonicalisation, byte-for-byte) passed first:
DENY/AMOUNT_OVER_LIMIT; the denial envelope sealed (mandate
APEX-NTR-D553C033E6E75EED, proposal APEX-NTR-D761DDBDA23A5A5B,
policy_decision APEX-NTR-2EE57C160FEE2E7F) and verified; an unsigned
mandate via the TS SDK → DENY/SIGNATURE_MISSING; 9 metered calls,
9 usage receipts.

**One real service bug found and fixed during TS testing:** the first
TS run failed with an HTTP 501 (`Unsupported method ('{}POST')`) —
the service did not consume request bodies on the gate/seal/verify
routes, and the unread `{}` corrupted the next request on a
keep-alive connection. Fix: `do_POST` now always reads the body
first. Both SDK smokes were re-run clean after the fix (the Python
receipts above are from the post-fix run; the pre-fix Python run had
also passed its checks but is superseded).

## 3. Free-programme machinery — DONE (local proof)

`check_programme.py` (**ALL PASSED**, ~18 s) with two fictional
institutions — Aurora Grid Analytics (`inst-a500fda6241b`, energy)
and Harbourline Legal Tech (`inst-c895ee817b47`, legaltech):

- Stored credentials are SHA-256 hashes only; each stored hash equals
  the hash of the issued key (hash-only verification works).
- **Neither raw API key appears in any state file** (full-text scan
  of the whole state dir after the run).
- Usage ledger counts equal calls actually made (A: 3, B: 2), and
  every metered use carries a public-door receipt:
  APEX-NTR-BB2728CC469899BF, APEX-NTR-17C74DCF2B517729,
  APEX-NTR-997652D634F6A2BC, APEX-NTR-DD77CDA70D6F5DE1,
  APEX-NTR-F42C8F46FC1BB6CC.
- This ledger — registered institutions, per-institution counts,
  receipt IDs — is the local form of the "dependents" list.

## 4. Stranger demo — DONE

`demo_stranger.py` (**ALL CHECKS PASSED**, exit 0, ~100 s): one cold
command starts the service itself, registers a fictional institution
(`inst-1656df5d966b`), signs a mandate, runs an in-mandate action
(ALLOW, executed, sealed) and an over-limit action (DENY, sealed),
then verifies **without the gateway's word** — the demo never calls
the service's verify route; it recomputes every stage digest locally
and confirms every Merkle leaf directly with the public door.

| Case (a) within mandate — receipts | Case (b) over limit — receipts |
|---|---|
| mandate APEX-NTR-C523AFEB531D937F | mandate APEX-NTR-2858C2704FDF33FA |
| proposal APEX-NTR-AD985B9421E637A4 | proposal APEX-NTR-43AA5941115E6CA0 |
| policy_decision APEX-NTR-026BDCC44B534F8D | policy_decision (DENY) APEX-NTR-94538174FCD5B355 |
| action APEX-NTR-4235EF4C09A42B1A | — (terminates at the denial) |
| settlement_ref APEX-NTR-31A68D2CD90E15E8 | |
| outcome APEX-NTR-95CB46CB3E059CE4 | |

Metering for the demo institution: 12 calls, 12 usage receipts.
Outputs in `demo-out-v02/` (both envelopes + summary + state).

## Reproduce

```bash
cd ~/workspace/your_files/agent-run-envelope/v0.2
python3 test_ed25519_interop.py      # 8/8, ~1 s, offline except node
python3 test_signature_gate.py       # 12/12, offline
python3 sdk/python/smoke_test.py     # spawns service on :8792, ~1 min
cd sdk/typescript && node smoke.ts   # spawns service on :8793, ~1 min
cd ../.. && python3 check_programme.py   # spawns service on :8794
python3 demo_stranger.py             # spawns service on :8791, ~2 min
```

Runs are slow because every stage seal and every metered use is a
real public-door call (several seconds each). That is the specified
design, not a defect — but see weakest point 3.

## Weakest points (named honestly — what v0.2 still does NOT do)

1. **The gate is still not a wall.** v0.2 turns the library into a
   service, but nothing yet forces a real agent through it — an agent
   framework (e.g. the LangChain package) must still be wired so its
   actions call the gateway before executing. Until then, enforcement
   exists only for callers who choose to call.
2. **Settlement is still a stub.** `settlement_ref` binds an x402
   reference string into the chain; no live payment was executed or
   verified. It becomes real only when the x402 door is live (which
   needs Master's wallet sitting).
3. **Metering seals every call, synchronously.** Each authenticated
   gateway call waits on a public-door seal (~2–10 s observed). Fine
   for a local proof; a production deployment would batch or
   asynchronously seal usage, or the door becomes the bottleneck.
4. **Local, unsigned stores.** Institution keys are hash-only (that
   part is right), but the principal key registry and the revocation
   registry are plain local JSON files: whoever can write them can
   register a principal or un-revoke a mandate. Sealing registry
   changes (the fix noted since v0.1) is still not built.
5. **Key material hygiene (verified, with its limit).** All tests
   and demos generated principal seeds in memory only; a full scan of
   this folder tree after the runs confirms no seed and no raw API
   key is persisted in any data file (state dirs hold public keys,
   key hashes and envelopes only). The limit: those demo principals
   are fictional and their seeds are gone with the processes that
   made them — a real deployment needs deliberate key custody
   (generation, storage, rotation), which does not exist yet.
6. **The service is a local proof, not a deployment.** Binds
   127.0.0.1, no TLS, no rate limiting, single-process state files.
   The hosted gateway + public registration page are a separate,
   later build on Master's word.

## Confirmation

- Published: nothing. Pushed: nothing. Sent: nothing. No GitHub repo,
  website, database or email was touched.
- The only outward effect is receipts sealed in the public APEX PSI
  ledger: the final runs cited above account for 18 envelope-stage
  receipts (6 Python smoke + 3 TS smoke + 9 stranger demo) and 33
  usage receipts (7 + 9 + 5 + 12). Earlier development runs (the
  first Python smoke and the first, failed TS smoke) sealed further
  receipts at the door while testing; they are superseded by the
  final runs and are not individually listed here.
