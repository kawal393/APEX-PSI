#!/usr/bin/env python3
"""Proof the offline ML-DSA-65 check actually checks.

The fixtures in mldsa65_fixtures.json were produced by @noble/post-quantum
0.6.1 — the exact library and version the seal path signs with — using keys
derived from TEST source strings through the production derivation shape
(SHA-256 of "APEX-PSI-PQC|mldsa|<source>", as in psi_core.signMlDsa65Strict).
The keys are wholly worthless; the signatures are real ML-DSA-65 signatures.

Every positive case is paired with a mutation that must be refused: flipped
signature bytes, a different leaf, the wrong key. A check that cannot fail
is not a check.
"""

import json
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from psi_verifier import (  # noqa: E402
    PSI_MLDSA65_PUBLIC_KEY_HEX,
    psi_mldsa65_checker,
    psi_verify_mldsa65_record,
    psi_verify_post_quantum,
    verify_mldsa65,
    _ml_intt,
    _ml_ntt,
    _ML_Q,
)

FAILURES = []


def expect(condition, message):
    if not condition:
        FAILURES.append(message)


def flip_hex(text, byte_index):
    raw = bytearray(bytes.fromhex(text))
    raw[byte_index] ^= 0x01
    return raw.hex()


def main():
    fx = json.loads((Path(__file__).resolve().parent / "mldsa65_fixtures.json").read_text())
    pk_a, pk_b = fx["key_a"]["public_key"], fx["key_b"]["public_key"]
    leaf_a, leaf_b = fx["leaf_a"], fx["leaf_b"]
    sig_a, sig_b = fx["signature_a"], fx["signature_b"]

    # 1. genuine signatures verify — raw and record level
    expect(verify_mldsa65(leaf_a.encode(), sig_a, pk_a), "fixture A raw verify failed")
    expect(verify_mldsa65(leaf_b.encode(), sig_b, pk_b), "fixture B raw verify failed")
    rec = psi_verify_mldsa65_record(
        {"mldsa65_signature": sig_a, "mldsa65_public_key": pk_a, "merkle_leaf_hash": leaf_a}
    )
    expect(rec["present"] is True and rec["verified"] is True and rec["key_source"] == "record",
           f"fixture A record verdict wrong: {rec['verified']} / {rec['key_source']}")
    # the sha256:-prefixed leaf form is accepted too (older rows)
    rec_prefixed = psi_verify_mldsa65_record(
        {"mldsa65_signature": sig_a, "mldsa65_public_key": pk_a, "merkle_leaf_hash": "sha256:" + leaf_a}
    )
    expect(rec_prefixed["verified"] is True, "prefixed-leaf record did not verify")

    # 2. tamper: a flipped signature byte is refused
    bad_sig = flip_hex(sig_a, 100)
    expect(not verify_mldsa65(leaf_a.encode(), bad_sig, pk_a), "tampered signature verified")
    rec_bad = psi_verify_mldsa65_record(
        {"mldsa65_signature": bad_sig, "mldsa65_public_key": pk_a, "merkle_leaf_hash": leaf_a}
    )
    expect(rec_bad["verified"] is False and "failed verification" in (rec_bad["error"] or ""),
           "tampered signature not refused at record level")

    # 3. tamper: the signed payload (a different leaf) is refused
    expect(not verify_mldsa65(leaf_b.encode(), sig_a, pk_a), "signature verified over the wrong leaf")

    # 4. the wrong key is refused
    expect(not verify_mldsa65(leaf_a.encode(), sig_a, pk_b), "signature verified under the wrong key")

    # 5. anchor fallback: a row without its own key column verifies against
    #    the anchor key it is handed, and says where the key came from
    rec_anchor = psi_verify_mldsa65_record(
        {"mldsa65_signature": sig_a, "merkle_leaf_hash": leaf_a},
        anchor_public_key=pk_a,
    )
    expect(rec_anchor["verified"] is True and rec_anchor["key_source"] == "trust_anchor",
           "anchor fallback failed")

    # 6. legacy: a row without the signature makes no ML-DSA claim
    legacy = psi_verify_mldsa65_record({"merkle_leaf_hash": leaf_a})
    expect(legacy == {"present": False, "verified": None, "error": None,
                      "public_key": None, "key_source": None},
           f"legacy verdict wrong: {legacy}")

    # 7. a signature with nothing to verify against is a refusal, not a pass
    no_leaf = psi_verify_mldsa65_record({"mldsa65_signature": sig_a, "mldsa65_public_key": pk_a})
    expect(no_leaf["verified"] is False and "no Merkle leaf" in (no_leaf["error"] or ""),
           "missing-leaf verdict wrong")

    # 8. malformed material fails closed instead of raising
    expect(verify_mldsa65(leaf_a.encode(), "abcd", pk_a) is False, "short signature not refused")
    expect(verify_mldsa65(leaf_a.encode(), sig_a, "abcd") is False, "short key not refused")
    expect(verify_mldsa65(leaf_a.encode(), "zz" * 3309, pk_a) is False, "non-hex signature not refused")

    # 9. the shipped R11.7 checker drives psi_verify_post_quantum end to end
    seal_sig = {"pq_alg": "ML-DSA-65", "pq_value": sig_a}
    verdict = psi_verify_post_quantum(leaf_a, seal_sig, [psi_mldsa65_checker(pk_a)])
    expect(verdict["status"] == "verified", f"R11.7 checker verdict wrong: {verdict['status']}")
    verdict_bad = psi_verify_post_quantum(
        leaf_a, {"pq_alg": "ML-DSA-65", "pq_value": bad_sig}, [psi_mldsa65_checker(pk_a)]
    )
    expect(verdict_bad["status"] == "invalid", "R11.7 checker accepted a tampered signature")

    # 10. the pinned anchor key is the published anchor document's key
    anchor_path = Path(__file__).resolve().parents[3] / "public" / ".well-known" / "apex-psi-trust-anchor.json"
    anchor = json.loads(anchor_path.read_text())
    listed = next(k for k in anchor["keys"] if k["key_id"] == "apex-psi-mldsa65")
    expect(listed["public_key"] == PSI_MLDSA65_PUBLIC_KEY_HEX, "pinned key drifted from anchor keys[]")
    expect(anchor["mldsa65_public_key"] == PSI_MLDSA65_PUBLIC_KEY_HEX, "pinned key drifted from anchor field")

    # 11. NTT self-consistency: round-trip identity and negacyclic multiply
    rng = random.Random(7)
    w = [rng.randrange(_ML_Q) for _ in range(256)]
    expect(_ml_intt(_ml_ntt(w)) == w, "NTT round-trip failed")
    a = [rng.randrange(_ML_Q) for _ in range(256)]
    b = [rng.randrange(_ML_Q) for _ in range(256)]
    school = [0] * 256
    for i, x in enumerate(a):
        for j, y in enumerate(b):
            if i + j < 256:
                school[i + j] = (school[i + j] + x * y) % _ML_Q
            else:
                school[i + j - 256] = (school[i + j - 256] - x * y) % _ML_Q
    fast = _ml_intt([(x * y) % _ML_Q for x, y in zip(_ml_ntt(a), _ml_ntt(b))])
    expect(fast == school, "NTT multiply disagrees with schoolbook negacyclic multiply")

    if FAILURES:
        for failure in FAILURES:
            print("FAIL", failure)
        return 1
    print("all ML-DSA-65 verifier checks passed")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
