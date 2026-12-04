# REGRESSION REPORT — Agent Run Envelope (v0.1 + v0.2 + v0.3)

Run: 2026-12-04 01:38:05 UTC
Suites passed: 7/7

## PASS — v0.1 demo (3 cases + tamper + gate units) (exit 0, 62s)

```
        "APEX-NTR-5C0BE5CC2C305308",
        "public-door"
      ]
    ]
  }
}

DEMO RESULT: ALL CHECKS PASSED
```

## PASS — v0.2 Ed25519 interop (exit 0, 1s)

```
PASS  python rejects node signature over tampered msg
PASS  node verifies python signature
PASS  node rejects python signature over tampered msg
PASS  random keypair round-trip verifies
PASS  signature rejected under a different key
PASS  garbage signature rejected

INTEROP RESULT: ALL PASSED
```

## PASS — v0.2 signature gate (12/12, incl. SG-013 regression) (exit 0, 0s)

```
PASS  unregistered principal -> DENY/SIGNATURE_INVALID
PASS  signed mandate with SG-013 nested expiry conflict -> DENY/EXPIRY_CONFLICT
PASS  signed + revoked -> DENY/MANDATE_REVOKED
PASS  signed + over-limit -> DENY/AMOUNT_OVER_LIMIT
PASS  run_gate_v2 unsigned -> DENY/SIGNATURE_MISSING appended
PASS  denied v0.2 envelope validates against envelope.schema.v0.2.json

SIGNATURE GATE RESULT: ALL PASSED
```

## PASS — v0.3 signed registries (14 checks) (exit 0, 0s)

```
PASS  revocations: unsigned (v0.1-shape) registry refused
PASS  gate: valid registries + signed mandate -> ALLOW/WITHIN_MANDATE
PASS  gate: mandate in signed revocation registry -> DENY/MANDATE_REVOKED
PASS  gate: tampered revocation registry -> DENY/REGISTRY_UNTRUSTED (fail-closed)
PASS  gate: unsigned principal registry -> DENY/REGISTRY_UNTRUSTED
PASS  gate: v0.2 checks still run after registry verification (over-limit)

SIGNED REGISTRIES RESULT: 14/14 passed
```

## PASS — v0.3 batched metering (7 checks) (exit 0, 0s)

```
PASS  flush seals every queued use exactly once (25 door calls)
PASS  counts reconcile exactly: 25 ledgered / 25 distinct seqs / 25 unique receipts
PASS  usage summary counts match the calls made (13 + 12 = 25)
PASS  SealBatcher: 7 jobs in batches of 3 -> 7 outcomes, reconciled
PASS  door failures recorded as local-fallback; count still reconciles (7/7)
PASS  crash between write and dequeue: no second seal, counted exactly once

BATCHING RESULT: ALL PASSED
```

## PASS — langchain-apex-psi package tests (9) (exit 0, 3s)

```
.........                                                                [100%]
9 passed in 0.50s
```

## PASS — v0.3 wall demo (live door, LangChain wiring) (exit 0, 109s)

```
PASS  (b) THE WALL HELD: executor never ran for the denied action
PASS  (b) independent verification: denial sealed, chain recomputes, leaves confirmed
   (b) receipts: ['APEX-NTR-0D71273B668EA1C9', 'APEX-NTR-71B7BB7D639C9AD4', 'APEX-NTR-33008E105C83D260']
PASS  (b) denied envelope terminates at policy_decision (no action stage)
PASS  batched metering reconciles exactly (N calls -> N ledgered, unique receipts)
  metering: ledgered=13 receipts=13 local_fallback=0

WALL DEMO RESULT: ALL CHECKS PASSED
```
