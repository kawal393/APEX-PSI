"""psi-verifier — MIT licensed. Free forever.

Verifies that a PSI seal conforms, byte for byte, to the copyrighted
PSI-SEAL/1 canonical schema. Verification is open to everyone; producing
conformant seals requires the licensed APEX PSI Sealing Engine.

Zero dependencies. Python 3.8+.

v1.2.0 — PARITY RELEASE: ``verify()`` rejects non-conformant seals by default
(``enforce=True``) and every rejection line is byte-identical to the
TypeScript distribution, carrying a readable rule citation.

v1.3.0 — AUTHENTICITY RELEASE: R11 is now actually checked. A seal's Ed25519
signature is verified over the ASCII ``seal_hash`` against public keys the
CALLER supplies, and a seal whose signature was never checked can no longer
report a pass. ``conformant`` still means "the bytes match the schema";
``authentic`` is the new, separate answer to "did a trusted key sign this".
Rejection and acceptance lines stay byte-identical to the TypeScript build.

v1.6.0 — CONSISTENCY RELEASE: R13.2 verifies an RFC 9162 consistency proof
between two tree heads. Inclusion proves a receipt is in a tree; consistency
proves the tree never forgot it, which is what a single operator could not
fake.

v1.7.0 — KEY-ROTATION RELEASE: the institutional ledger key now has a secret
of its own, so a receipt signed under the new key must still verify against the
same published trust anchor. This release exports both ledger public keys, so a
stranger who reads the anchor can verify a receipt from before the rotation
and one from after it with the same package.
"""

from __future__ import annotations

import base64
import hashlib
import json
import re
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Sequence, Tuple, Union

__version__ = "1.7.0"
PSI_VERIFIER_VERSION = __version__

PSI_SCHEMA_ID = "PSI-SEAL/1.0.0"
PSI_SEAL_URL = "https://ai-governance-standard.com/seal"
PSI_SCHEMA_URL = "https://ai-governance-standard.com/.well-known/psi-schema.json"

PSI_SCHEMA_RULES: Sequence[str] = (
    "R1  Envelope serialisation: RFC 8785 JSON Canonicalization Scheme (JCS), UTF-8, no BOM.",
    "R2  Field set is closed. Unknown top-level fields render a seal non-conformant.",
    "R3  Field order in the emitted receipt: schema, schema_digest, sealed_at, subject, hash, merkle, signature, licence.",
    "R4  Digests: lowercase hexadecimal, exactly 64 characters, no 'sha256:' prefix inside the envelope.",
    "R5  Hash algorithm: SHA-256 over the raw octet stream of the subject; no transport encoding, no trailing padding.",
    "R6  sealed_at: RFC 3339 UTC with exactly three fractional digits and a literal 'Z' (e.g. 2026-08-17T09:00:00.000Z).",
    "R7  subject.size_bytes: non-negative integer, exact octet length. subject.name: NFC-normalised UTF-8 string.",
    "R8  Merkle assembly: binary tree over leaf digests in submission order; each parent = SHA-256(left_bytes || right_bytes) over 32-byte raw digests; an odd node is promoted, never duplicated.",
    "R9  merkle.leaf = SHA-256 of the ASCII string 'PSI1:' || hash. Domain separation is mandatory.",
    "R10 seal_hash = SHA-256(JCS(envelope minus the signature and licence members)).",
    "R11 Signature suite: Ed25519 over the ASCII seal_hash; optional hybrid post-quantum LMS-W4-SHA256 (NIST SP 800-208).",
    "R12 Every seal MUST carry schema and schema_digest. Only schema-conformant seals are considered PSI-compliant.",
)

# The seal schema is FROZEN. Its digest is carried by every seal ever issued
# and published at /.well-known/psi-schema.json; changing PSI_SCHEMA_RULES
# would make every existing seal non-conformant. Verifier-side interpretation
# rules live here instead.
PSI_VERIFIER_RULES: Sequence[str] = (
    "R11.6 A signature NAMES the digest it authenticates (binds: seal_hash | merkle_leaf) and the verifier RECOMPUTES that digest from the record. A declared digest is compared, never trusted. A record that does not say which digest it means and offers more than one is refused, not guessed.",
    "R11.7 A seal may DECLARE a post-quantum signature (signature.pq_alg / signature.pq_value). A declared post-quantum signature must itself be verified: the verifier checks it when the caller supplies a checker for that algorithm, and reports the seal `unverifiable` — never `verified` — when no checker is available for it. A post-quantum signature nobody checked is not a verified one.",
    "R13.1 An inclusion proof is recomputed from the leaf, the leaf index, the tree size and the audit path, walking the RFC 9162 sec 2.1.3.2 split (the largest power of two smaller than the tree size). The leaf-index parity shortcut is valid only when the tree size is a power of two.",
    "R13.2 A consistency proof is recomputed from the two tree heads it claims to relate, walking the RFC 9162 sec 2.1.4.2 procedure. It is reported `consistent` only when the head of the older tree AND the head of the newer tree are both recomputed from the supplied path. Inclusion proves a leaf is in a tree; only consistency proves the tree never forgets.",
)

PSI_BINDINGS: Sequence[str] = ("seal_hash", "merkle_leaf")
PSI_LEAF_FORMATS: Sequence[str] = ("leaf-v1",)

PSI_RULE_CITATIONS = {
    "not_object": "1.1",
    "closed_field_set": "2.1",
    "schema_identifier": "4.1",
    "schema_digest": "4.2",
    "hash_encoding": "5.1",
    "sealed_at": "6.1",
    "size_bytes": "7.1",
    "leaf_missing": "8.1",
    "leaf_mismatch": "9.1",
    "seal_hash": "10.1",
    "signature_absent": "11.1",
    "signature_empty": "11.2",
    "signature_invalid": "11.3",
    "signature_unverifiable": "11.4",
    "signature_alg": "11.5",
    "binding_declared_unknown": "11.6",
    "binding_ambiguous": "11.7",
    "binding_unresolvable": "11.8",
    "binding_not_recomputable": "11.9",
    "post_quantum_absent": "11.10",
    "post_quantum_unverifiable": "11.11",
    "post_quantum_invalid": "11.12",
    "post_quantum_empty": "11.13",
    "leaf_mismatch_ledger": "9.2",
    "inclusion_malformed": "13.1",
    "inclusion_mismatch": "13.2",
    "inclusion_ok": "13.3",
    "consistency_malformed": "13.4",
    "consistency_mismatch": "13.5",
    "consistency_ok": "13.6",
}


def reject_line(detail: str, rule: str) -> str:
    """Canonical single-line rejection. Byte-identical to the TypeScript build."""
    return f"PSI-SEAL v{PSI_VERIFIER_VERSION} REJECT: {detail} \u2014 rule {rule}"


_HEX64 = re.compile(r"^[0-9a-f]{64}$")
_RFC3339_MS = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$")
_ALLOWED = (
    "schema",
    "schema_digest",
    "sealed_at",
    "subject",
    "hash",
    "merkle",
    "signature",
    "licence",
)


def jcs(value: Any) -> str:
    """RFC 8785 (JCS) serialisation, minimal form matching the TS verifier."""
    if value is None or isinstance(value, (bool, int, float, str)):
        return json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    if isinstance(value, (list, tuple)):
        return "[" + ",".join(jcs(v) for v in value) + "]"
    if isinstance(value, dict):
        keys = sorted((k for k, v in value.items() if v is not None), key=lambda k: k)
        return "{" + ",".join(f"{json.dumps(k, ensure_ascii=False)}:{jcs(value[k])}" for k in keys) + "}"
    raise TypeError("JCS: unsupported value")


def _sha256_hex(data: Any) -> str:
    if isinstance(data, str):
        data = data.encode("utf-8")
    return hashlib.sha256(data).hexdigest()


def psi_schema_digest() -> str:
    return _sha256_hex(jcs({"id": PSI_SCHEMA_ID, "rules": list(PSI_SCHEMA_RULES)}))


def psi_schema_digest_from_document(doc: Any) -> str:
    """Digest a published schema document (e.g. /.well-known/psi-schema.json)
    using this verifier's own canonicalisation. Byte-identical to the
    TypeScript distribution's psiSchemaDigestFromDocument()."""
    if not isinstance(doc, dict) or not isinstance(doc.get("schema"), str) or not isinstance(doc.get("rules"), list):
        raise ValueError("PSI schema document must carry a string `schema` and a list of `rules`")
    return _sha256_hex(jcs({"id": doc["schema"], "rules": list(doc["rules"])}))


def psi_leaf(hash_hex: str) -> str:
    clean = re.sub(r"^sha256:", "", hash_hex, flags=re.I).lower()
    return _sha256_hex("PSI1:" + clean)


def psi_seal_hash(envelope: Dict[str, Any]) -> str:
    core = {k: v for k, v in envelope.items() if k not in ("signature", "licence")}
    return _sha256_hex(jcs(core))


# ── R11 AUTHENTICITY (added v1.3.0; mirrors the TypeScript distribution) ──
# A conformant envelope is not an authenticated one. Ed25519 over the ASCII
# `seal_hash`, checked only against public keys the CALLER chose to trust.
# This module never invents trust and never reports a pass it did not compute.

_SIG_HEX = re.compile(r"^[0-9a-fA-F]{128}$")


def _decode_material(value: str, byte_length: int) -> Optional[bytes]:
    """Accepts hex or standard / URL-safe base64, and requires the exact byte length."""
    text = str(value or "").strip()
    if len(text) == byte_length * 2 and re.fullmatch(r"[0-9a-fA-F]+", text):
        return bytes.fromhex(text)
    candidate = text.replace("-", "+").replace("_", "/")
    candidate += "=" * (-len(candidate) % 4)
    if not re.fullmatch(r"[A-Za-z0-9+/]*={0,2}", candidate):
        return None
    try:
        raw = base64.b64decode(candidate, validate=True)
    except (ValueError, TypeError):
        return None
    return raw if len(raw) == byte_length else None


def psi_key_fingerprint(public_key: str) -> str:
    """Short readable label for a key: first 10 hex of SHA-256 over the raw key bytes."""
    raw = _decode_material(public_key, 32)
    if raw is None:
        raise ValueError("PSI R11: public key must be 32 bytes, as 64 hex characters or base64")
    return hashlib.sha256(raw).hexdigest()[:10]


def _ed25519_verifier() -> Optional[Any]:
    """Return ``cryptography``'s Ed25519 public-key class, or None if it is not installed."""
    try:
        from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey

        return Ed25519PublicKey
    except Exception:
        return None


def psi_verify_post_quantum(
    seal_hash: str,
    signature: Optional[Dict[str, Any]],
    checkers: Sequence[Dict[str, Any]] = (),
) -> Dict[str, Any]:
    """R11.7 — check the post-quantum half a seal DECLARES.

    A seal may carry ``signature.pq_alg`` and ``signature.pq_value``: a claim
    that it is also protected by a post-quantum signature. Measured 7 Nov 2026:
    the published verifier (npm apex-psi-verifier 1.3.0, PyPI psi-verifier 1.3.0)
    and the 1.4.0 source in this repository all read ``pq_alg`` and ``pq_value``
    without checking them, and reported a seal carrying 512 bytes of noise as
    ``conformant: True``, ``signature_status: "verified"``, ``authentic: True``
    with no failures at all. A claim is not a signature.

    The answer is never better than the check that ran:

    * no declaration          → ``absent``
    * declaration, no checker → ``unverifiable`` (nobody checked it)
    * declaration, check ran  → ``verified`` or ``invalid``

    The checker comes from the caller: ``{"alg": "ML-DSA-65",
    "public_key": "<hex>", "verify": fn}`` where ``fn(message_bytes,
    signature_text, public_key)`` returns True only on a genuine
    verification. For ML-DSA-65 itself this distribution now ships one —
    ``psi_mldsa65_checker()``, pure Python, no dependencies — so the
    ledger's own post-quantum signature no longer needs a foreign checker.
    """
    sig = signature if isinstance(signature, dict) else {}
    alg = str(sig.get("pq_alg") or "").strip()
    value = str(sig.get("pq_value") or "").strip()
    if not alg and not value:
        return {
            "status": "absent",
            "key_id": None,
            "detail": "seal declares no post-quantum signature",
            "rule": PSI_RULE_CITATIONS["post_quantum_absent"],
        }
    if not alg:
        return {
            "status": "invalid",
            "key_id": None,
            "detail": "signature.pq_value is present but signature.pq_alg does not say which algorithm produced it",
            "rule": PSI_RULE_CITATIONS["post_quantum_invalid"],
        }
    if not value:
        return {
            "status": "invalid",
            "key_id": None,
            "detail": f"signature.pq_value is empty — the seal declares a {alg} signature but carries none",
            "rule": PSI_RULE_CITATIONS["post_quantum_empty"],
        }
    checker = None
    for candidate in checkers or ():
        if not isinstance(candidate, dict):
            continue
        if str(candidate.get("alg") or "").strip().lower() == alg.lower():
            checker = candidate
            break
    if checker is None:
        return {
            "status": "unverifiable",
            "key_id": None,
            "detail": f"seal declares a post-quantum signature ({alg}) that this verifier cannot check: a claimed post-quantum signature nobody verified is not a verified one",
            "rule": PSI_RULE_CITATIONS["post_quantum_unverifiable"],
        }
    verify = checker.get("verify")
    if not callable(verify):
        return {
            "status": "unverifiable",
            "key_id": None,
            "detail": f"the {alg} checker could not run: no callable verify",
            "rule": PSI_RULE_CITATIONS["post_quantum_unverifiable"],
        }
    try:
        ok = bool(verify(str(seal_hash).encode("utf-8"), value, str(checker.get("public_key") or "")))
    except Exception as exc:  # a checker that could not run is not a checker that said no
        return {
            "status": "unverifiable",
            "key_id": None,
            "detail": f"the {alg} checker could not run: {exc}",
            "rule": PSI_RULE_CITATIONS["post_quantum_unverifiable"],
        }
    if not ok:
        return {
            "status": "invalid",
            "key_id": None,
            "detail": f"the declared post-quantum signature ({alg}) does not verify",
            "rule": PSI_RULE_CITATIONS["post_quantum_invalid"],
        }
    return {
        "status": "verified",
        "key_id": f"pq:{alg}",
        "detail": f"{alg} signature verified over the ASCII seal_hash",
        "rule": "11.7",
    }


def psi_verify_signature(
    seal_hash: str,
    signature: Optional[Dict[str, Any]],
    trust_roots: Sequence[Union[str, Dict[str, Any]]] = (),
    post_quantum: Sequence[Dict[str, Any]] = (),
) -> Dict[str, Any]:
    """Check R11. Returns ``unverifiable`` — never ``verified`` — when there is no
    trust root, this platform has no Ed25519 primitive, or the seal declares a
    post-quantum signature no checker was supplied for. ``invalid`` is reserved
    for a check that actually ran and said no."""
    # R11.7. The declared post-quantum half is examined on its own, apart from
    # the classical half. Measured 7 Nov 2026: a seal that DECLARES a
    # post-quantum signature but whose Ed25519 half does not verify came back
    # with ``post_quantum_status: "absent"`` \u2014 a verdict stating, wrongly, that
    # the seal declares no post-quantum signature at all. The declared half is
    # now reported whatever the classical half did.
    pq = psi_verify_post_quantum(seal_hash, signature, post_quantum)
    if not isinstance(signature, dict):
        return {
            "status": "absent",
            "key_id": None,
            "detail": "seal carries no signature member",
            "rule": PSI_RULE_CITATIONS["signature_absent"],
            "post_quantum_status": pq["status"],
            "post_quantum_detail": pq["detail"],
        }
    alg = str(signature.get("alg") or "").lower()
    if alg != "ed25519":
        return {
            "status": "invalid",
            "key_id": None,
            "detail": f'signature.alg is "{signature.get("alg") or ""}"; R11 requires Ed25519, so nothing here can be checked',
            "rule": PSI_RULE_CITATIONS["signature_alg"],
            "post_quantum_status": pq["status"],
            "post_quantum_detail": pq["detail"],
        }
    value = str(signature.get("value") or "").strip()
    if not value:
        return {
            "status": "invalid",
            "key_id": None,
            "detail": "signature.value is empty \u2014 no key signed this seal",
            "rule": PSI_RULE_CITATIONS["signature_empty"],
            "post_quantum_status": pq["status"],
            "post_quantum_detail": pq["detail"],
        }
    sig = _decode_material(value, 64)
    if sig is None:
        return {
            "status": "invalid",
            "key_id": None,
            "detail": "signature.value is neither 128 hex characters nor 64 base64 bytes, so it is not an Ed25519 signature",
            "rule": PSI_RULE_CITATIONS["signature_invalid"],
            "post_quantum_status": pq["status"],
            "post_quantum_detail": pq["detail"],
        }
    roots = [{"public_key": r} if isinstance(r, str) else dict(r) for r in trust_roots]
    if not roots:
        return {
            "status": "unverifiable",
            "key_id": None,
            "detail": "no trust root supplied: a signature nobody's public key was checked against proves nothing",
            "rule": PSI_RULE_CITATIONS["signature_unverifiable"],
            "post_quantum_status": pq["status"],
            "post_quantum_detail": pq["detail"],
        }
    message = str(seal_hash).encode("utf-8")
    ed25519 = _ed25519_verifier()
    if ed25519 is not None:
        from cryptography.exceptions import InvalidSignature

        def _check(sig_bytes: bytes, msg: bytes, raw_key: bytes) -> bool:
            try:
                ed25519.from_public_bytes(raw_key).verify(sig_bytes, msg)
                return True
            except InvalidSignature:
                return False
    else:
        # No `cryptography` wheel on this machine. Instead of refusing every
        # signature, fall back to the dependency-free RFC 8032 implementation
        # kept from the 1.3.0 build the website builder pushed on 17 Oct 2026 —
        # slower, but a regulator with plain Python can still check a seal.
        def _check(sig_bytes: bytes, msg: bytes, raw_key: bytes) -> bool:
            try:
                return verify_ed25519(msg, sig_bytes.hex(), raw_key.hex())
            except Exception:
                return False

    any_key_usable = False
    for root in roots:
        raw = _decode_material(root.get("public_key") or "", 32)
        if raw is None:
            continue
        any_key_usable = True
        if not _check(sig, message, raw):
            continue
        label = root.get("key_id") or f"ed25519:{raw.hex()[:10]}"
        if pq["status"] == "invalid":
            return {
                "status": "invalid",
                "key_id": label,
                "detail": pq["detail"],
                "rule": pq["rule"],
                "post_quantum_status": pq["status"],
                "post_quantum_detail": pq["detail"],
            }
        if pq["status"] == "unverifiable":
            return {
                "status": "unverifiable",
                "key_id": label,
                "detail": f"Ed25519 signature verified over the ASCII seal_hash against {label}; {pq['detail']}",
                "rule": pq["rule"],
                "post_quantum_status": pq["status"],
                "post_quantum_detail": pq["detail"],
            }
        return {
            "status": "verified",
            "key_id": label,
            "detail": (
                f"Ed25519 signature verified over the ASCII seal_hash against {label}; {pq['detail']}"
                if pq["status"] == "verified"
                else "Ed25519 signature verified over the ASCII seal_hash"
            ),
            "rule": "11",
            "post_quantum_status": pq["status"],
            "post_quantum_detail": pq["detail"],
        }
    if not any_key_usable:
        return {
            "status": "unverifiable",
            "key_id": None,
            "detail": "this platform exposes no Ed25519 verifier, so the signature was refused rather than assumed",
            "rule": PSI_RULE_CITATIONS["signature_unverifiable"],
            "post_quantum_status": pq["status"],
            "post_quantum_detail": pq["detail"],
        }
    return {
        "status": "invalid",
        "key_id": None,
        "detail": f"Ed25519 signature does not verify against any of the {len(roots)} supplied trust root(s)",
        "rule": PSI_RULE_CITATIONS["signature_invalid"],
        "post_quantum_status": pq["status"],
        "post_quantum_detail": pq["detail"],
    }


# ── R11.6 NAMED BINDING (added v1.4.0) ─────────────────────────────────────
# A signature says nothing until it says WHAT it signed. Measured 2026-11-04
# against three real receipts from the public audit-mirror: the live ledger
# signs the Merkle leaf (3/3 open over merkle_leaf_hash, 0/3 over the R10
# seal_hash), so a verifier that only knows "the ASCII seal_hash" rejects our
# own published receipts (0/3) — and one that trusts a DECLARED seal_hash
# accepts a signature transplanted straight out of the public ledger.
#
# THE RULE. The signature names the digest it authenticates (`binds`) and the
# verifier RECOMPUTES that digest from the record. A declared digest is
# compared, never trusted. When a record does not say which digest it means
# and more than one is possible, the verifier refuses rather than guesses.


def _strip_signature_and_licence(record: Dict[str, Any]) -> Dict[str, Any]:
    return {k: v for k, v in record.items() if k not in ("signature", "licence")}


def psi_read_signature(record: Any) -> Optional[Dict[str, Any]]:
    """The signature of a record: an envelope member, or the ledger's flat column."""
    if not isinstance(record, dict):
        return None
    sig = record.get("signature")
    if isinstance(sig, dict):
        out: Dict[str, Any] = {
            "alg": str(sig.get("alg") or ""),
            "value": str(sig.get("value") or ""),
            "seal_hash": str(sig.get("seal_hash") or ""),
        }
        for key in ("binds", "leaf_format", "pq_alg", "pq_value"):
            if sig.get(key) is not None:
                out[key] = str(sig[key])
        return out
    flat = record.get("ed25519_signature")
    if isinstance(flat, str) and flat.strip():
        return {"alg": "ed25519", "value": flat, "seal_hash": ""}
    return None


def psi_declared_binding(record: Any, signature: Optional[Dict[str, Any]] = None) -> Optional[str]:
    sig = signature if signature is not None else psi_read_signature(record)
    if isinstance(sig, dict):
        declared = sig.get("binds")
        if isinstance(declared, str) and declared.strip():
            return declared.strip()
    if isinstance(record, dict):
        declared = record.get("signature_binds")
        if isinstance(declared, str) and declared.strip():
            return declared.strip()
    return None


def psi_resolve_binding(record: Any, declared: Optional[str] = None) -> Dict[str, Any]:
    """Resolve which digest a record's signature authenticates, and recompute it."""
    if not isinstance(record, dict):
        return {
            "binding": None,
            "digest": None,
            "candidates": [],
            "error": {"detail": "record is not a JSON object", "rule": PSI_RULE_CITATIONS["not_object"]},
        }
    signature = psi_read_signature(record)
    declaration = declared if declared is not None else psi_declared_binding(record, signature)

    candidates: List[str] = []
    digests: Dict[str, str] = {}

    merkle = record.get("merkle")
    if record.get("schema") == PSI_SCHEMA_ID and isinstance(merkle, dict):
        candidates.append("seal_hash")
        digests["seal_hash"] = _sha256_hex(jcs(_strip_signature_and_licence(record)))

    commit_id = record.get("commit_id")
    commit_hash = record.get("commit_hash")
    if isinstance(commit_id, str) and isinstance(commit_hash, str):
        candidates.append("merkle_leaf")
        digests["merkle_leaf"] = _sha256_hex(f"{commit_id}|{commit_hash}")

    def leaf_mismatch() -> Dict[str, Any]:
        return {
            "binding": None,
            "digest": None,
            "candidates": candidates,
            "error": {
                "detail": "merkle_leaf_hash does not equal the leaf recomputed from commit_id and commit_hash",
                "rule": PSI_RULE_CITATIONS["leaf_mismatch_ledger"],
            },
        }

    if declaration is not None:
        if declaration not in PSI_BINDINGS:
            return {
                "binding": None,
                "digest": None,
                "candidates": candidates,
                "error": {
                    "detail": f'signature.binds is "{declaration}"; the only bindings are {", ".join(PSI_BINDINGS)}',
                    "rule": PSI_RULE_CITATIONS["binding_declared_unknown"],
                },
            }
        digest = digests.get(declaration)
        if digest is None:
            return {
                "binding": None,
                "digest": None,
                "candidates": candidates,
                "error": {
                    "detail": f'signature.binds declares "{declaration}" but this record cannot recompute it',
                    "rule": PSI_RULE_CITATIONS["binding_not_recomputable"],
                },
            }
        if declaration == "merkle_leaf":
            stored = record.get("merkle_leaf_hash")
            if isinstance(stored, str) and stored.lower() != digest:
                return leaf_mismatch()
        return {"binding": declaration, "digest": digest, "candidates": candidates, "error": None}

    if not candidates:
        return {
            "binding": None,
            "digest": None,
            "candidates": candidates,
            "error": {
                "detail": "this record carries no digest a signature could bind: neither a PSI-SEAL/1 envelope nor a ledger row",
                "rule": PSI_RULE_CITATIONS["binding_unresolvable"],
            },
        }
    if len(candidates) > 1:
        return {
            "binding": None,
            "digest": None,
            "candidates": candidates,
            "error": {
                "detail": f'ambiguous binding: this record can mean {" or ".join(candidates)}; declare which one the signature covers',
                "rule": PSI_RULE_CITATIONS["binding_ambiguous"],
            },
        }
    binding = candidates[0]
    digest = digests[binding]
    if binding == "merkle_leaf":
        stored = record.get("merkle_leaf_hash")
        if isinstance(stored, str) and stored.lower() != digest:
            return leaf_mismatch()
    return {"binding": binding, "digest": digest, "candidates": candidates, "error": None}


def psi_verify_binding(
    record: Any,
    trust_roots: Sequence[Union[str, Dict[str, Any]]] = (),
    post_quantum: Sequence[Dict[str, Any]] = (),
) -> Dict[str, Any]:
    """Verify the signature of ANY record — a PSI-SEAL/1 envelope or a ledger row —
    against the digest the record names, recomputed from its own content.

    Never returns `verified` without a trust root the caller supplied.
    """
    signature = psi_read_signature(record)
    resolution = psi_resolve_binding(record)
    if resolution["error"]:
        rule = resolution["error"]["rule"]
        status = "unverifiable" if rule == PSI_RULE_CITATIONS["binding_unresolvable"] else "invalid"
        return {
            "status": status,
            "key_id": None,
            "detail": resolution["error"]["detail"],
            "rule": rule,
            "binding": None,
            "digest": None,
        }
    if not signature:
        return {
            "status": "absent",
            "key_id": None,
            "detail": "record carries no signature member",
            "rule": PSI_RULE_CITATIONS["signature_absent"],
            "binding": resolution["binding"],
            "digest": resolution["digest"],
        }
    check = psi_verify_signature(resolution["digest"], signature, trust_roots, post_quantum)
    out = dict(check)
    out["binding"] = resolution["binding"]
    out["digest"] = resolution["digest"]
    if check["status"] == "verified":
        pq_note = (
            f"; {check['post_quantum_detail']}" if check.get("post_quantum_status") == "verified" else ""
        )
        out["detail"] = f"Ed25519 signature verified over the ASCII {resolution['binding']}{pq_note}"
    return out


# ── RFC 9162 INCLUSION PROOF (added v1.4.0) ───────────────────────────────
#
# The public merkle-proof endpoint serves a receipt's leaf, its index in the
# window tree, the tree size, the audit path and the tree head. A third party
# must be able to recompute the head from the path.
#
# The common shortcut — take the parity of the leaf index to decide which side
# the running node sits on — reproduces the head for every tree whose size is a
# power of two (256, our live window) and FAILS for every other size. RFC 9162
# sec 2.1.3.2 splits the tree at the largest power of two smaller than the
# tree size, so the sibling's side is decided by that split, not by the leaf
# index. The verifier walks the split.


def _prefixed_hash(prefix: int, *parts: bytes) -> bytes:
    return hashlib.sha256(bytes([prefix]) + b"".join(parts)).digest()


def _strict_hex_bytes(value: Any) -> Optional[bytes]:
    text = str(value if value is not None else "").strip()
    if text.lower().startswith("sha256:"):
        text = text[7:]
    if len(text) % 2 != 0 or re.fullmatch(r"[0-9a-fA-F]*", text) is None:
        return None
    return bytes.fromhex(text)


def psi_inclusion_root(
    leaf: Any,
    leaf_index: Any,
    tree_size: Any,
    audit_path: Sequence[Any],
) -> Optional[str]:
    """Recompute the tree head from a leaf and its audit path.

    Walks the RFC 9162 sec 2.1.3.2 split: at each level k is the largest
    power of two smaller than the remaining tree size, and the sibling sits on
    the right when the leaf is in the left half, on the left when it is in the
    right. Returns None when the proof cannot describe such a tree.
    """
    leaf_bytes = _strict_hex_bytes(leaf)
    if leaf_bytes is None:
        return None
    if not isinstance(leaf_index, int) or isinstance(leaf_index, bool):
        return None
    if not isinstance(tree_size, int) or isinstance(tree_size, bool):
        return None
    if tree_size < 1 or leaf_index < 0 or leaf_index >= tree_size:
        return None

    node = _prefixed_hash(0x00, leaf_bytes)
    m = leaf_index
    n = tree_size
    for sibling in audit_path:
        if n <= 1:
            return None
        sib = _strict_hex_bytes(sibling)
        if sib is None:
            return None
        k = 1
        while k * 2 < n:
            k *= 2
        if m < k:
            node = _prefixed_hash(0x01, node, sib)
            n = k
        else:
            node = _prefixed_hash(0x01, sib, node)
            n -= k
            m -= k
    if n != 1:
        return None
    return node.hex()


def psi_verify_inclusion(proof: Dict[str, Any]) -> Dict[str, Any]:
    """Verify an inclusion proof against the head it claims to reproduce.

    `malformed` means the proof could not be checked at all. `mismatch` means
    the check ran and said no. Only `included` is a pass.
    """
    leaf = str((proof or {}).get("leaf", ""))
    root = str((proof or {}).get("root", "")).strip()
    if root.lower().startswith("sha256:"):
        root = root[7:]
    path = (proof or {}).get("audit_path")
    if not isinstance(path, (list, tuple)):
        path = []
    if _strict_hex_bytes(leaf) is None or _strict_hex_bytes(root) is None:
        return {
            "status": "malformed",
            "included": False,
            "recomputed_root": None,
            "detail": "leaf and root must both be 64 hex characters",
            "rule": PSI_RULE_CITATIONS["inclusion_malformed"],
        }
    leaf_index = (proof or {}).get("leaf_index")
    tree_size = (proof or {}).get("tree_size")
    if not isinstance(leaf_index, int) or isinstance(leaf_index, bool):
        leaf_index = None
    if not isinstance(tree_size, int) or isinstance(tree_size, bool):
        tree_size = None
    if leaf_index is None or tree_size is None:
        return {
            "status": "malformed",
            "included": False,
            "recomputed_root": None,
            "detail": "leaf_index and tree_size must both be integers",
            "rule": PSI_RULE_CITATIONS["inclusion_malformed"],
        }
    recomputed = psi_inclusion_root(leaf, leaf_index, tree_size, path)
    if recomputed is None:
        return {
            "status": "malformed",
            "included": False,
            "recomputed_root": None,
            "detail": (
                "the audit path does not describe a tree of this size: the leaf index "
                "must be inside the tree and the path must reach the root"
            ),
            "rule": PSI_RULE_CITATIONS["inclusion_malformed"],
        }
    if recomputed != root.lower():
        return {
            "status": "mismatch",
            "included": False,
            "recomputed_root": recomputed,
            "detail": (
                f"the head recomputed from the leaf and audit path is {recomputed}, "
                f"not the supplied {root.lower()}"
            ),
            "rule": PSI_RULE_CITATIONS["inclusion_mismatch"],
        }
    return {
        "status": "included",
        "included": True,
        "recomputed_root": recomputed,
        "detail": (
            f"leaf {leaf} is included: the head {recomputed} was recomputed from the "
            f"audit path over a tree of {tree_size} leaves"
        ),
        "rule": PSI_RULE_CITATIONS["inclusion_ok"],
    }


# ── RFC 9162 CONSISTENCY PROOF (added v1.6.0) ──────────────────────────────
#
# Inclusion proves a leaf is in a tree. It does not prove the tree never
# forgets: an operator who holds the log can show one client a tree that
# includes a receipt, and another client a different tree at the same moment.
# Only a consistency proof between two heads rules that out — it proves the
# older tree is a prefix of the newer one.
#
# RFC 9162 sec 2.1.4.1 defines the proof; sec 2.1.4.2 defines how a verifier
# checks one. The verifier below follows sec 2.1.4.2 step for step and never
# reports `consistent` unless the head of BOTH trees is recomputed from the
# supplied path and matches the head that was supplied.


def _rfc9162_head(leaves: Sequence[bytes]) -> bytes:
    """MTH of an ordered list of leaf hashes (RFC 9162 sec 2.1.3.1)."""
    if not leaves:
        return b""
    if len(leaves) == 1:
        return _prefixed_hash(0x00, leaves[0])
    k = 1
    while k * 2 < len(leaves):
        k *= 2
    return _prefixed_hash(0x01, _rfc9162_head(leaves[:k]), _rfc9162_head(leaves[k:]))


def psi_tree_head(leaves: Sequence[Any]) -> str:
    """RFC 9162 Merkle Tree Hash of an ordered list of leaf digests."""
    parsed: List[bytes] = []
    for leaf in leaves:
        raw = _strict_hex_bytes(leaf)
        if raw is None:
            raise ValueError("every leaf must be 64 hex characters")
        parsed.append(raw)
    return _rfc9162_head(parsed).hex()


def _consistency_subproof(m: int, leaves: Sequence[bytes], complete: bool) -> List[bytes]:
    """RFC 9162 sec 2.1.4.1 SUBPROOF(m, D_n, b)."""
    n = len(leaves)
    if m == n:
        return [] if complete else [_rfc9162_head(leaves)]
    k = 1
    while k * 2 < n:
        k *= 2
    if m <= k:
        return _consistency_subproof(m, leaves[:k], complete) + [_rfc9162_head(leaves[k:])]
    return _consistency_subproof(m - k, leaves[k:], False) + [_rfc9162_head(leaves[:k])]


def psi_consistency_path(old_leaves: Sequence[Any], new_leaves: Sequence[Any]) -> List[str]:
    """The RFC 9162 consistency proof between two ordered lists of leaf digests.

    `old_leaves` must be a prefix of `new_leaves`: the proof says the older
    tree is contained in the newer one, so there is nothing to prove when the
    older tree is not a prefix of the newer.
    """
    old: List[bytes] = []
    for leaf in old_leaves:
        raw = _strict_hex_bytes(leaf)
        if raw is None:
            raise ValueError("every leaf must be 64 hex characters")
        old.append(raw)
    new: List[bytes] = []
    for leaf in new_leaves:
        raw = _strict_hex_bytes(leaf)
        if raw is None:
            raise ValueError("every leaf must be 64 hex characters")
        new.append(raw)
    if not old or len(old) >= len(new):
        raise ValueError("the older tree must be smaller than the newer tree")
    if new[: len(old)] != old:
        raise ValueError("the older tree must be a prefix of the newer tree")
    return [node.hex() for node in _consistency_subproof(len(old), new, True)]


def psi_verify_consistency(proof: Dict[str, Any]) -> Dict[str, Any]:
    """Verify a consistency proof between two tree heads.

    `malformed` means the proof could not be checked at all. `mismatch` means
    the check ran and said no. Only `consistent` is a pass.
    """
    first_size = (proof or {}).get("first_size")
    second_size = (proof or {}).get("second_size")
    first_root = str((proof or {}).get("first_root") or "").strip()
    second_root = str((proof or {}).get("second_root") or "").strip()
    raw_path = (proof or {}).get("consistency_path")
    path = list(raw_path) if isinstance(raw_path, (list, tuple)) else []

    if not isinstance(first_size, int) or isinstance(first_size, bool):
        first_size = None
    if not isinstance(second_size, int) or isinstance(second_size, bool):
        second_size = None
    if first_size is None or second_size is None or first_size < 1 or second_size < first_size:
        return {
            "status": "malformed",
            "consistent": False,
            "recomputed_first_root": None,
            "recomputed_second_root": None,
            "detail": (
                "first_size and second_size must both be integers, "
                "with 1 <= first_size <= second_size"
            ),
            "rule": PSI_RULE_CITATIONS["consistency_malformed"],
        }

    first_bytes = _strict_hex_bytes(first_root)
    second_bytes = _strict_hex_bytes(second_root)
    if first_bytes is None or second_bytes is None:
        return {
            "status": "malformed",
            "consistent": False,
            "recomputed_first_root": None,
            "recomputed_second_root": None,
            "detail": "first_root and second_root must both be 64 hex characters",
            "rule": PSI_RULE_CITATIONS["consistency_malformed"],
        }

    nodes: List[bytes] = []
    for node in path:
        raw = _strict_hex_bytes(node)
        if raw is None:
            return {
                "status": "malformed",
                "consistent": False,
                "recomputed_first_root": None,
                "recomputed_second_root": None,
                "detail": "consistency_path must hold 64 hex characters",
                "rule": PSI_RULE_CITATIONS["consistency_malformed"],
            }
        nodes.append(raw)

    if first_size == second_size:
        if nodes:
            return {
                "status": "malformed",
                "consistent": False,
                "recomputed_first_root": None,
                "recomputed_second_root": None,
                "detail": "two heads of the same tree size must carry an empty consistency path",
                "rule": PSI_RULE_CITATIONS["consistency_malformed"],
            }
        if first_bytes != second_bytes:
            return {
                "status": "mismatch",
                "consistent": False,
                "recomputed_first_root": None,
                "recomputed_second_root": None,
                "detail": (
                    "the two heads claim the same tree size but carry different roots, "
                    "so one of them is not this tree"
                ),
                "rule": PSI_RULE_CITATIONS["consistency_mismatch"],
            }
        return {
            "status": "consistent",
            "consistent": True,
            "recomputed_first_root": first_bytes.hex(),
            "recomputed_second_root": second_bytes.hex(),
            "detail": f"both heads describe the same tree of {first_size} leaves",
            "rule": PSI_RULE_CITATIONS["consistency_ok"],
        }

    if not nodes:
        return {
            "status": "malformed",
            "consistent": False,
            "recomputed_first_root": None,
            "recomputed_second_root": None,
            "detail": "a consistency proof between two different trees must carry at least one node",
            "rule": PSI_RULE_CITATIONS["consistency_malformed"],
        }

    # RFC 9162 sec 2.1.4.2, step for step.
    # Step 2: when the older tree is an exact power of two its head is a
    # complete subtree, so the proof does not carry it and the verifier
    # prepends the supplied head. A caller who already included that head in
    # the path is not prepended twice — the check below is unchanged either way.
    if first_size & (first_size - 1) == 0 and not (nodes and nodes[0] == first_bytes):
        nodes = [first_bytes] + nodes
    fn = first_size - 1
    sn = second_size - 1
    while fn & 1:
        fn >>= 1
        sn >>= 1
    fr = sr = nodes[0]
    for node in nodes[1:]:
        if sn == 0:
            return {
                "status": "mismatch",
                "consistent": False,
                "recomputed_first_root": fr.hex(),
                "recomputed_second_root": sr.hex(),
                "detail": "the consistency path is longer than the two heads allow",
                "rule": PSI_RULE_CITATIONS["consistency_mismatch"],
            }
        if (fn & 1) or fn == sn:
            fr = _prefixed_hash(0x01, node, fr)
            sr = _prefixed_hash(0x01, node, sr)
            if not (fn & 1):
                while not (fn & 1) and fn != 0:
                    fn >>= 1
                    sn >>= 1
        else:
            sr = _prefixed_hash(0x01, sr, node)
        fn >>= 1
        sn >>= 1

    if fr != first_bytes or sr != second_bytes or sn != 0:
        return {
            "status": "mismatch",
            "consistent": False,
            "recomputed_first_root": fr.hex(),
            "recomputed_second_root": sr.hex(),
            "detail": (
                "the consistency proof does not reproduce the supplied heads: "
                f"recomputed {fr.hex()} and {sr.hex()}"
            ),
            "rule": PSI_RULE_CITATIONS["consistency_mismatch"],
        }
    return {
        "status": "consistent",
        "consistent": True,
        "recomputed_first_root": fr.hex(),
        "recomputed_second_root": sr.hex(),
        "detail": (
            f"the tree of {first_size} leaves is a prefix of the tree of {second_size} leaves: "
            "both heads were recomputed from the consistency proof"
        ),
        "rule": PSI_RULE_CITATIONS["consistency_ok"],
    }


@dataclass
class ConformanceResult:
    conformant: bool
    schema_id: Optional[str]
    schema_digest_match: bool
    seal_hash_match: bool
    signature_valid: bool = False
    failures: List[str] = field(default_factory=list)
    signature_status: str = "absent"
    authentic: bool = False
    trusted_key_id: Optional[str] = None
    post_quantum_status: str = "absent"
    post_quantum_detail: Optional[str] = None


class PsiSealInvalidError(Exception):
    """Raised by ``verify()`` when enforcement is on (the default)."""

    code = "PSI_SEAL_INVALID"

    def __init__(self, result: ConformanceResult, canonical_digest: str) -> None:
        self.result = result
        self.canonical_digest = canonical_digest
        super().__init__(format_rejection(result, canonical_digest))


def format_rejection(result: ConformanceResult, canonical_digest: str) -> str:
    lines = [
        reject_line(f"seal is not conformant to {PSI_SCHEMA_ID}", PSI_RULE_CITATIONS["not_object"]),
        f"canonical schema digest: {canonical_digest}",
        f"received schema: {result.schema_id or '(none)'} (digest match: {'true' if result.schema_digest_match else 'false'})",
        "findings:",
    ]
    lines += [f"  {f}" for f in result.failures]
    lines += [
        f"generate a conformant seal: {PSI_SEAL_URL}",
        f"canonical schema: {PSI_SCHEMA_URL}",
        "legacy escape hatch (report-only): enforce=false",
        "verified, not asserted; trust the math, not the maker.",
    ]
    return "\n".join(lines)


def format_acceptance(signature_status: str = "verified", key_id: Optional[str] = None) -> str:
    """Canonical acceptance line. Byte-identical to the TypeScript distribution.

    Since v1.3.0 it cannot print a pass for a seal whose signature was never
    checked: only ``verified`` produces ACCEPT.
    """
    if signature_status == "verified":
        suffix = f" against {key_id}" if key_id else ""
        return f"PSI-SEAL v{PSI_VERIFIER_VERSION} ACCEPT: conformant seal; Ed25519 signature verified{suffix}"
    return (
        f"PSI-SEAL v{PSI_VERIFIER_VERSION} PARTIAL: conformant to the schema, "
        f"authenticity {signature_status} \u2014 a seal no key has signed is a formatting check, "
        "not a verification"
    )


# ── Ed25519 verification, RFC 8032 (pure Python, zero dependencies) ──
# Kept from the 1.3.0 the website builder pushed to GitHub on 17 Oct 2026,
# because it needs no third-party crypto library: a regulator with a plain
# Python install can check a real signature. In this merge it becomes the
# fallback primitive under psi_verify_signature, used when `cryptography` is not
# installed. The published key below is EXPORTED for callers who choose to
# trust it — it is not trusted by default, so the verifier never silently
# grades its own maker's homework.
PSI_PUBLIC_KEY_HEX = "59304685328b3cfa6ec712d66250d0f964bb9f92161e65e2e5835a873f104724"

# Every institutional ledger key a receipt may be signed under, oldest first.
# The first signed every receipt issued before the signing seed became a secret
# of its own; the second signs from that day. Neither is trusted by default —
# hand these to the verifier yourself.
PSI_PUBLIC_KEY_HEXES = (
    PSI_PUBLIC_KEY_HEX,
    "111284cd6462a1eeeae71f58d68745e75a7c3de7a69b7328d5953af1fe840e46",
)

# ── Ed25519 verification, RFC 8032 (pure Python, zero dependencies) ──
_P = 2**255 - 19
_L = 2**252 + 27742317777372353535851937790883648493
_D = -121665 * pow(121666, _P - 2, _P) % _P
_I = pow(2, (_P - 1) // 4, _P)


def _xrecover(y: int, sign: int) -> Optional[int]:
    xx = (y * y - 1) * pow(_D * y * y + 1, _P - 2, _P) % _P
    x = pow(xx, (_P + 3) // 8, _P)
    if (x * x - xx) % _P:
        x = x * _I % _P
    if (x * x - xx) % _P:
        return None
    if x == 0 and sign:
        return None
    if x & 1 != sign:
        x = _P - x
    return x


def _padd(a, b):
    x1, y1, z1, t1 = a
    x2, y2, z2, t2 = b
    A = (y1 - x1) * (y2 - x2) % _P
    B = (y1 + x1) * (y2 + x2) % _P
    C = 2 * t1 * t2 * _D % _P
    Dd = 2 * z1 * z2 % _P
    E, F, G, H = B - A, Dd - C, Dd + C, B + A
    return (E * F % _P, G * H % _P, F * G % _P, E * H % _P)


def _pmul(s: int, p):
    q = (0, 1, 1, 0)
    while s:
        if s & 1:
            q = _padd(q, p)
        p = _padd(p, p)
        s >>= 1
    return q


def _pdecode(b: bytes):
    if len(b) != 32:
        return None
    y = int.from_bytes(b, "little")
    sign = y >> 255
    y &= (1 << 255) - 1
    if y >= _P:
        return None
    x = _xrecover(y, sign)
    if x is None:
        return None
    return (x, y, 1, x * y % _P)


def _pequal(a, b) -> bool:
    return (a[0] * b[2] - b[0] * a[2]) % _P == 0 and (a[1] * b[2] - b[1] * a[2]) % _P == 0


_GY = 4 * pow(5, _P - 2, _P) % _P
_GX = _xrecover(_GY, 0)
_G = (_GX, _GY, 1, _GX * _GY % _P)


def verify_ed25519(message: bytes, signature_hex: str, public_key_hex: str) -> bool:
    """RFC 8032 Ed25519 verification. Never raises."""
    try:
        sig = bytes.fromhex(signature_hex or "")
        pub = bytes.fromhex(public_key_hex or "")
    except ValueError:
        return False
    if len(sig) != 64 or len(pub) != 32:
        return False
    A = _pdecode(pub)
    R = _pdecode(sig[:32])
    if A is None or R is None:
        return False
    s = int.from_bytes(sig[32:], "little")
    if s >= _L:
        return False
    k = int.from_bytes(hashlib.sha512(sig[:32] + pub + message).digest(), "little") % _L
    return _pequal(_pmul(s, _G), _padd(R, _pmul(k, A)))


def verify_seal(
    seal: Any,
    trust_roots: Union[str, Sequence[Union[str, Dict[str, Any]]], None] = None,
    require_valid_signature: bool = True,
    public_key_hex: Optional[str] = None,
    post_quantum: Sequence[Dict[str, Any]] = (),
) -> ConformanceResult:
    """Conformance check plus the R11 authenticity verdict. Never raises.

    Back-compat with v1.2.x, which took one hex key here: `verify_seal(seal,
    "5930…")` positionally, or `public_key_hex="5930…"`. Both spellings are read
    as one trusted key. Nothing is trusted by default — call it with no key and
    a signed seal comes back `unverifiable`, never as a pass.

    `post_quantum` supplies post-quantum checkers for R11.7: a seal that
    DECLARES a post-quantum signature is only reported as verified when that
    declaration was itself checked.
    """
    roots: List[Union[str, Dict[str, Any]]] = []
    if isinstance(trust_roots, str):
        roots.append(trust_roots)
    elif trust_roots:
        roots.extend(trust_roots)
    if public_key_hex:
        roots.append(public_key_hex)
    if not isinstance(seal, dict):
        return ConformanceResult(
            False, None, False, False,
            [reject_line("input is not a JSON object", PSI_RULE_CITATIONS["not_object"])],
        )

    failures: List[str] = []
    expected = psi_schema_digest()

    if seal.get("schema") != PSI_SCHEMA_ID:
        failures.append(
            reject_line(
                f"schema identifier mismatch, expected {PSI_SCHEMA_ID}",
                PSI_RULE_CITATIONS["schema_identifier"],
            )
        )
    digest_match = seal.get("schema_digest") == expected
    if not digest_match:
        failures.append(reject_line("schema_digest mismatch", PSI_RULE_CITATIONS["schema_digest"]))

    extra = [k for k in seal if k not in _ALLOWED]
    if extra:
        failures.append(
            reject_line("unknown top-level fields: " + ", ".join(extra), PSI_RULE_CITATIONS["closed_field_set"])
        )
    if not _RFC3339_MS.match(str(seal.get("sealed_at") or "")):
        failures.append(
            reject_line(
                "sealed_at is not RFC 3339 UTC with three fractional digits",
                PSI_RULE_CITATIONS["sealed_at"],
            )
        )
    hash_hex = str(seal.get("hash") or "")
    if not _HEX64.match(hash_hex):
        failures.append(
            reject_line("hash is not 64 lowercase hexadecimal characters", PSI_RULE_CITATIONS["hash_encoding"])
        )

    subject = seal.get("subject")
    size = subject.get("size_bytes") if isinstance(subject, dict) else None
    if not isinstance(size, int) or isinstance(size, bool) or size < 0:
        failures.append(
            reject_line("subject.size_bytes is not a non-negative integer", PSI_RULE_CITATIONS["size_bytes"])
        )

    seal_hash_match = False
    computed_seal_hash = ""
    signature = seal.get("signature") if isinstance(seal.get("signature"), dict) else None
    merkle = seal.get("merkle") if isinstance(seal.get("merkle"), dict) else None
    if _HEX64.match(hash_hex) and merkle and merkle.get("leaf"):
        if psi_leaf(hash_hex) != merkle["leaf"]:
            failures.append(reject_line("merkle.leaf mismatch", PSI_RULE_CITATIONS["leaf_mismatch"]))
        if signature and signature.get("seal_hash"):
            computed_seal_hash = psi_seal_hash(seal)
            seal_hash_match = computed_seal_hash == signature["seal_hash"]
            if not seal_hash_match:
                failures.append(reject_line("seal_hash mismatch", PSI_RULE_CITATIONS["seal_hash"]))
        # v1.2.x put a second, coarser signature check here (one caller key, one
        # boolean, rule numbers 11.1/11.2 that clashed with the published rule
        # set). Removed in the 1.3.0 merge: running both emitted two rejection
        # lines for one defect, and the TypeScript and Python distributions then
        # stopped printing byte-identical verdicts. The single authority for R11
        # is psi_verify_signature below, shared with the TypeScript package.
    else:
        failures.append(reject_line("merkle.leaf missing", PSI_RULE_CITATIONS["leaf_missing"]))

    # R11 — authenticity, checked against the hash THIS verifier recomputed and
    # only against keys the caller supplied.
    check = psi_verify_signature(computed_seal_hash, signature, roots, post_quantum)
    if check["status"] == "invalid" or (require_valid_signature and check["status"] != "verified"):
        failures.append(reject_line(check["detail"], check["rule"]))

    schema_id = seal.get("schema")
    return ConformanceResult(
        conformant=not failures,
        schema_id=schema_id if isinstance(schema_id, str) else None,
        schema_digest_match=digest_match,
        seal_hash_match=seal_hash_match,
        # Back-compat for the v1.2.x boolean: true only when the signature was
        # actually checked and passed. Identical to `authentic`.
        signature_valid=check["status"] == "verified",
        failures=failures,
        signature_status=check["status"],
        authentic=check["status"] == "verified",
        trusted_key_id=check["key_id"],
        post_quantum_status=check.get("post_quantum_status", "absent"),
        post_quantum_detail=check.get("post_quantum_detail"),
    )


def verify(
    seal: Any,
    enforce: bool = True,
    trust_roots: Union[str, Sequence[Union[str, Dict[str, Any]]], None] = None,
    require_valid_signature: bool = True,
    public_key_hex: Optional[str] = None,
    post_quantum: Sequence[Dict[str, Any]] = (),
) -> ConformanceResult:
    """Primary entry point. Enforced by default (since v1.1.0).

    Raises ``PsiSealInvalidError`` when the seal is not PSI-SEAL/1 conformant.
    From v1.3.0 an unauthenticated seal is not conformant unless
    ``require_valid_signature=False`` is passed explicitly.
    """
    result = verify_seal(seal, trust_roots, require_valid_signature, public_key_hex, post_quantum)
    if not result.conformant and enforce:
        raise PsiSealInvalidError(result, psi_schema_digest())
    return result


def is_conformant(
    seal: Any,
    trust_roots: Sequence[Union[str, Dict[str, Any]]] = (),
    require_valid_signature: bool = True,
) -> bool:
    return verify_seal(seal, trust_roots, require_valid_signature).conformant


def merkle_root(leaves: Sequence[str]) -> str:
    """Canonical Merkle root (R8) — promoted odd node, raw 32-byte concatenation."""
    if not leaves:
        raise ValueError("R8: at least one leaf required")
    level = [bytes.fromhex(leaf.lower()) for leaf in leaves]
    while len(level) > 1:
        nxt = []
        for i in range(0, len(level), 2):
            if i + 1 == len(level):
                nxt.append(level[i])
            else:
                nxt.append(hashlib.sha256(level[i] + level[i + 1]).digest())
        level = nxt
    return level[0].hex()



# ── ML-DSA-65 (NIST FIPS 204) — the ledger's stateless post-quantum half ──
#
# Every modern ledger row carries an ML-DSA-65 signature over its Merkle
# leaf, made at seal time under the published trust-anchor key (key id
# ``apex-psi-mldsa65``). Before this section existed, this verifier could
# check a receipt's Ed25519 binding and its hashes but not that signature:
# the strongest signature on the record was the one a stranger could not
# verify offline. The implementation below is FIPS 204 verification in pure
# Python — stdlib ``hashlib`` SHAKE only, no dependencies, no network, no
# telemetry, like everything else in this distribution. It is cross-checked
# against @noble/post-quantum 0.6.1, the exact build the seal path signs
# with, in test/mldsa65_verify_test.py.

MLDSA65_ALGORITHM = "ML-DSA-65"
MLDSA65_STANDARD = "NIST FIPS 204 (ML-DSA, Aug 2024)"
MLDSA65_SIGNATURE_BYTES = 3309
MLDSA65_PUBLIC_KEY_BYTES = 1952
PSI_MLDSA65_KEY_ID = "apex-psi-mldsa65"

#: The published institutional ML-DSA-65 public key (trust-anchor entry
#: ``apex-psi-mldsa65`` in /.well-known/apex-psi-trust-anchor.json), pinned
#: here the way the examples pin the Ed25519 anchors: read the anchor once,
#: pin it, verify offline forever. test/mldsa65_verify_test.py pins this
#: constant to the anchor document so the two cannot drift apart silently.
PSI_MLDSA65_PUBLIC_KEY_HEX = "fa0322cc49200a676f4681e0b59859f730664139405793b440f8de5b16e7d7991be31736cb6562ea367bf7cbbc252423a4d31577d4bbaafcc4adb83cb004448521c6fe835b6b77b632af6193f3c5db9c3f41f628ce44c9f97e5a415aede16b5d4df9c8fcf8a73210edd977bd3be273b3261f1c5ac7284f88c169e45a2e85463ab1edf4b5ec42a44fa45f4352bec66e0513d945aceb8997382c940934553cf023a6912029e829c40de4fd20bf79f2a2a1e4703ea1777df880e6322f90957b1628104fb85f3f0e575926cacde4049797c7aab55fef12299943a79ee8d62d6f13a3648de5cb2bf61f2f47b6f98c5bed5f06b443846aaf2ae202552294b84c64ac77c82f8bc8118a1f3e7cecb3fbd799a4742a86e513b09d35b95adb5e8947d94f6bb382ff29b84e774718f816a0819ecc6ca9ebee95b1755d7f78d4dd8dd394b0d8979c92977a8a5e72b7e964abc3b4ac7879e54618a19e5300f8f9436fa8dc761f7a9a7ce8def5f82427aafa4ae890dee28b08512e349e3252a225308d1f4d2552ece477ef6e76c4d44f3310685f79e1f7ad24441c7dce5597a85bf1392195d6143fdfd66b430e14f935e278167daa75a9b5b505c08de58f4cd75156c176103a437170db5a7cd3ed4eef1668fa362bd1c8594c45ebd0daa1c39b14cc13b5b85530df24b913c9f1ac6eab943dfbe0f92656812ca58ca38bef1e256c2233de8f990cbadbe681ebbb153ed6617d4da25fd093d8e6afcbf79be88e1b52e73100acc2f8301eb53290f828e4dabe985ba70a282e64ac4eec8aa9d4064e262cc28a394ec0f7aa4b4803b961e49f4888fa56e9177f140e4c1d938db5232f38ab62cd2f7c684ba09bffff9ca582753f140723e09ce255b45200362e2d9e6305e5c23a242580abd4c06ec0c97fc354510d390d7261fd04e4b2f20a1081f1bba385c80f32eedcb1148f9b8356b235970194d847e21aeaff88076d71a5e0eda5d2fab991b5538b281a886d89e874bf2999fe59d1de5430d264294c1a4fda3c92a434bbace75717c2abc86ffaaff52d17aad7675d073c2ec89780c2aad63ffe688b49853a0c81ad49b7b1e29f9b13c182f6ab36ac3b8d96bbfe98cb357ff745bf7ddd47796241fbd2efb2bf09db426d60d2b7d29b0c71875ac8dd5da7e22decf7814906d70dd81bb378d5479a98b9062d0b902339ec59471f3b51ebd8ec28850acdee5fe35b8a56178d6db8579cc6e379071994d1241551f2529a05c1848d07e5a1475a872806096e1ddd89fb8bc6145d02d920d6d6068b7ccbc149ed0d92eb1de421b2bd88fb95211ac5be2609dbb6611ef8882a8b417a1e92708879620c7c02f82f377b410b8a1d3783dfa2b97d830bf035bc8077f3830a369bb8eb102464cecd46bdf4d0434cca7dd6f05b7b5df1d58c6885fae3ede52dfda6f0be3e965e9a8acef4852016be830aa36041c9e06a18ef9b6d2a57549bde978678642ea10a8bc3aa1650ed5e43f18ab2dc82d357db1a676e16cf38651783e256f054f24dd454f1d6242aa6386b97056256844d715e858759c53b7c24652f1868fb052511cbbae502d56ad03d11c5248df809e8a0fbcc4622d72bc7ea43f213290d426f8bcdc569b9cae4e391d4cf13e730d0fe2d91b407a44df2eb2fd96089cf385939d5d82a824f050fee126a6d566ec0036fed39ef7deec6abc113a385b5519cff4dd0ed4c87ddee650bb2d1c7a58825c0562f211ea18ee61a50ddd6c51526add2fb2024918a13a94bff029e09119e1006e8844b8298b4e95c2e845c9c8c3bf29659ca94090dc4f157eb5b923b409367f8ed7fb01ebc52afe50f9ab97bc147d387476705793f50357c3f41b196ea8176199d69839fa9ddbff19c794fcbb37755fe8a3f7d8e48dfea64a489c03e5ebc48c24d0923e59eff07389afd73274120a8dd491027ef8fef16ac6948b7bd1026bc2ba15713aeb7834bd83595b9c8ca063bacfc955e8a0e5217a453c3d026f701cc433b23899b1d6edb549e1bb8d01233a36fd26fdd6e774b20ba92ce9733cbb6f83dd9203dd165be4fd2332ca77dbf349da51b0dcb275dc798bb11f3ae34b05b06fa3f47ed37a175b643d2cbf02307bbbf95e7b07c384f3c0b10419a952b97e9a14105ac88ff3cc99e8014ae2c72d219dd5d42623ed7d1b6ef14246810f6dcd53154d48c83804db31434a2a0e1b893025180fd8160de310be27b6063c3adb66d4ac1a81767b2adcf564f7381f2cdb136b021181fbd318b39a0a0dabce8995d38d2fbc6dc9c3c58c558e5b87439d1ac1f76bb5d48e45bfb077981516a746b9acb8193a4254b50148b51762fffb4e6e997837fb4ea7a07c877041785ce66aca33d52865052a6381994f52d99cbb1349edb627f49776eed00387e0f6f08afb3bc9f234782b4c90f112b749948a33ad4b868484e15261a02f28b23ffaf37c0e1ea532cc09c3a8058b174dc568a331e3bd69567e3c278e7070f2edae6f7c77a1c1b895d1179a96c4a294e1111276365bc89b4ee580538a59674bc1077ef5529169245f4f9fba5adb3922fd4b65994f58292acb0f65701a90ba79d06f199b9a5b2883b46006e3bd46321cc3ff24a810e2aad3fbd2e2cba804c9bfcd0e21cc74e94f44c51a92aa89cdc6f1da559b5825dfdf3032958e400e1b7208cf64b197403c63a4c6bc081c0800570233eb6faa7b364d974cd59c3ea621ff5d23103c52fb43143a340ea0de119ab18d3170d1888e534880d962b5473f09d60b94c5a63c642"

_ML_Q = 8380417
_ML_K = 6
_ML_L = 5
_ML_D = 13
_ML_TAU = 49
_ML_GAMMA1 = 1 << 19
_ML_GAMMA2 = (_ML_Q - 1) // 32  # 261888
_ML_BETA = 196
_ML_OMEGA = 55
_ML_CTILDE_BYTES = 48
_ML_ZETA = 1753


def _ml_shake128(data: bytes, out_len: int) -> bytes:
    return hashlib.shake_128(data).digest(out_len)


def _ml_shake256(data: bytes, out_len: int) -> bytes:
    return hashlib.shake_256(data).digest(out_len)


def _ml_bitrev8(x: int) -> int:
    return int("{:08b}".format(x)[::-1], 2)


_ML_ZETAS = [pow(_ML_ZETA, _ml_bitrev8(m), _ML_Q) for m in range(256)]
_ML_INV256 = pow(256, -1, _ML_Q)


def _ml_ntt(w: Sequence[int]) -> List[int]:
    """FIPS 204 Algorithm 41 (NTT)."""
    w = list(w)
    m = 0
    length = 128
    while length >= 1:
        start = 0
        while start < 256:
            m += 1
            z = _ML_ZETAS[m]
            for j in range(start, start + length):
                t = (z * w[j + length]) % _ML_Q
                w[j + length] = (w[j] - t) % _ML_Q
                w[j] = (w[j] + t) % _ML_Q
            start += 2 * length
        length //= 2
    return w


def _ml_intt(w: Sequence[int]) -> List[int]:
    """FIPS 204 Algorithm 42 (NTT^-1)."""
    w = list(w)
    m = 256
    length = 1
    while length < 256:
        start = 0
        while start < 256:
            m -= 1
            z = (-_ML_ZETAS[m]) % _ML_Q
            for j in range(start, start + length):
                t = w[j]
                w[j] = (t + w[j + length]) % _ML_Q
                w[j + length] = (z * ((t - w[j + length]) % _ML_Q)) % _ML_Q
            start += 2 * length
        length *= 2
    return [(x * _ML_INV256) % _ML_Q for x in w]


def _ml_rej_ntt_poly(rho: bytes, col: int, row: int) -> List[int]:
    """FIPS 204 Algorithm 30 (RejNTTPoly) over SHAKE128(rho || col || row)."""
    seed = rho + bytes([col, row])
    out: List[int] = []
    buf = _ml_shake128(seed, 4096)
    pos = 0
    while len(out) < 256:
        if pos + 3 > len(buf):
            buf = _ml_shake128(seed, len(buf) * 2)
        v = buf[pos] | (buf[pos + 1] << 8) | ((buf[pos + 2] & 0x7F) << 16)
        pos += 3
        if v < _ML_Q:
            out.append(v)
    return out


def _ml_expand_a(rho: bytes) -> List[List[List[int]]]:
    """FIPS 204 Algorithm 32 (ExpandA): the public matrix, in NTT form."""
    return [[_ml_rej_ntt_poly(rho, j, i) for j in range(_ML_L)] for i in range(_ML_K)]


def _ml_sample_in_ball(ctilde: bytes) -> List[int]:
    """FIPS 204 Algorithm 29 (SampleInBall), tau = 49 nonzero +-1 entries."""
    stream = _ml_shake256(ctilde, 1024)
    signs = int.from_bytes(stream[:8], "little")
    c = [0] * 256
    pos = 8
    for i in range(256 - _ML_TAU, 256):
        while True:
            if pos >= len(stream):
                stream = _ml_shake256(ctilde, len(stream) * 2)
            j = stream[pos]
            pos += 1
            if j <= i:
                break
        c[i] = c[j]
        c[j] = -1 if (signs & 1) else 1
        signs >>= 1
    return c


def _ml_bit_unpack(data: bytes, bits: int, count: int) -> List[int]:
    """LSB-first simple bit unpacking (FIPS 204 SimpleBitUnpack)."""
    out: List[int] = []
    acc = 0
    acc_bits = 0
    idx = 0
    mask = (1 << bits) - 1
    while len(out) < count:
        while acc_bits < bits:
            acc |= data[idx] << acc_bits
            idx += 1
            acc_bits += 8
        out.append(acc & mask)
        acc >>= bits
        acc_bits -= bits
    return out


def _ml_bit_pack4(values: Sequence[int]) -> bytes:
    """W1Encode packing: 4 bits per coefficient, LSB-first (128 bytes)."""
    out = bytearray()
    acc = 0
    acc_bits = 0
    for v in values:
        acc |= (v & 0xF) << acc_bits
        acc_bits += 4
        while acc_bits >= 8:
            out.append(acc & 0xFF)
            acc >>= 8
            acc_bits -= 8
    if acc_bits:
        out.append(acc & 0xFF)
    return bytes(out)


def _ml_decode_pk(pk: bytes) -> Tuple[bytes, List[List[int]]]:
    rho = pk[:32]
    t1 = []
    off = 32
    for _ in range(_ML_K):
        t1.append(_ml_bit_unpack(pk[off:off + 320], 10, 256))
        off += 320
    return rho, t1


def _ml_decode_sig(sig: bytes) -> Optional[Tuple[bytes, List[List[int]], List[List[int]]]]:
    """SigDecode with the hint-encoding validity rules enforced.

    Returns None for a malformed encoding: cumulative hint offsets that
    decrease, a hint total beyond omega, indices not strictly increasing
    inside one polynomial, or nonzero padding after the last hint index.
    """
    ctilde = sig[:_ML_CTILDE_BYTES]
    z: List[List[int]] = []
    off = _ML_CTILDE_BYTES
    for _ in range(_ML_L):
        packed = _ml_bit_unpack(sig[off:off + 640], 20, 256)
        z.append([_ML_GAMMA1 - v for v in packed])
        off += 640
    h_bytes = sig[off:off + _ML_OMEGA + _ML_K]
    if len(h_bytes) != _ML_OMEGA + _ML_K:
        return None
    s = [0] + list(h_bytes[_ML_OMEGA:_ML_OMEGA + _ML_K])
    if s[_ML_K] > _ML_OMEGA or any(s[i] > s[i + 1] for i in range(_ML_K)):
        return None
    hints: List[List[int]] = []
    for i in range(_ML_K):
        idxs = list(h_bytes[s[i]:s[i + 1]])
        if any(idxs[t] >= idxs[t + 1] for t in range(len(idxs) - 1)):
            return None
        hints.append(idxs)
    if any(b != 0 for b in h_bytes[s[_ML_K]:_ML_OMEGA]):
        return None
    return ctilde, z, hints


def _ml_decompose(r: int) -> Tuple[int, int]:
    """FIPS 204 Algorithm 36 (Decompose) for alpha = 2*gamma2."""
    r = r % _ML_Q
    alpha = 2 * _ML_GAMMA2
    r0 = r % alpha
    if r0 > alpha // 2:
        r0 -= alpha
    if r - r0 == _ML_Q - 1:
        return 0, r0 - 1
    return (r - r0) // alpha, r0


def _ml_use_hint(hint: int, r: int) -> int:
    """FIPS 204 Algorithm 39 (UseHint)."""
    r1, r0 = _ml_decompose(r)
    if hint == 0:
        return r1
    if r0 > 0:
        return (r1 + 1) % 16
    return (r1 - 1) % 16


def _ml_verify_bytes(message: bytes, signature: bytes, public_key: bytes) -> bool:
    """FIPS 204 Verify_internal for ML-DSA-65, empty context — the exact
    construction the seal path's @noble/post-quantum signer produces
    (M' = 0x00 || len(ctx)=0 || message)."""
    if len(signature) != MLDSA65_SIGNATURE_BYTES or len(public_key) != MLDSA65_PUBLIC_KEY_BYTES:
        return False
    decoded = _ml_decode_sig(signature)
    if decoded is None:
        return False
    ctilde, z, hints = decoded
    if any(abs(v) >= _ML_GAMMA1 - _ML_BETA for poly in z for v in poly):
        return False
    rho, t1 = _ml_decode_pk(public_key)
    tr = _ml_shake256(public_key, 64)
    mu = _ml_shake256(tr + b"\x00\x00" + message, 64)
    a = _ml_expand_a(rho)
    c_ntt = _ml_ntt(_ml_sample_in_ball(ctilde))
    z_ntt = [_ml_ntt(p) for p in z]
    w1: List[List[int]] = []
    for i in range(_ML_K):
        acc = [0] * 256
        for j in range(_ML_L):
            aij = a[i][j]
            zj = z_ntt[j]
            for t in range(256):
                acc[t] = (acc[t] + aij[t] * zj[t]) % _ML_Q
        t1_ntt = _ml_ntt([(v << _ML_D) % _ML_Q for v in t1[i]])
        for t in range(256):
            acc[t] = (acc[t] - c_ntt[t] * t1_ntt[t]) % _ML_Q
        w_prime = _ml_intt(acc)
        hint_set = set(hints[i])
        w1.append([_ml_use_hint(1 if t in hint_set else 0, w_prime[t]) for t in range(256)])
    w1_enc = b"".join(_ml_bit_pack4(poly) for poly in w1)
    return _ml_shake256(mu + w1_enc, _ML_CTILDE_BYTES) == ctilde


def _ml_material(value: Any, byte_length: int) -> Optional[bytes]:
    if isinstance(value, (bytes, bytearray)):
        raw = bytes(value)
        return raw if len(raw) == byte_length else None
    if isinstance(value, str):
        return _decode_material(value, byte_length)
    return None


def verify_mldsa65(message: bytes, signature: Any, public_key: Any) -> bool:
    """Verify one ML-DSA-65 (FIPS 204) signature, fully offline.

    ``message`` is the exact byte string that was signed — for a ledger
    receipt, the UTF-8 bytes of its Merkle leaf. ``signature`` and
    ``public_key`` accept raw bytes or hex/base64 text of exactly 3,309 /
    1,952 bytes. Returns False — never raises — on malformed material or a
    failed check: a checker whose product is not lying about state does not
    turn a bad signature into an exception.
    """
    sig = _ml_material(signature, MLDSA65_SIGNATURE_BYTES)
    pk = _ml_material(public_key, MLDSA65_PUBLIC_KEY_BYTES)
    if sig is None or pk is None or not isinstance(message, (bytes, bytearray)):
        return False
    try:
        return _ml_verify_bytes(bytes(message), sig, pk)
    except Exception:
        return False


def psi_mldsa65_checker(public_key: Optional[str] = None) -> Dict[str, Any]:
    """The R11.7 checker for ML-DSA-65, shipped with this distribution.

    ``psi_verify_post_quantum`` and ``verify_seal`` check a seal's declared
    post-quantum half only when the caller supplies a checker; until now
    that checker had to come from a foreign library. This one is the pure
    Python implementation above. ``public_key`` defaults to the published
    trust-anchor key (``PSI_MLDSA65_PUBLIC_KEY_HEX``); pass another key to
    check signatures under a different issuer.
    """
    key = str(public_key) if public_key else PSI_MLDSA65_PUBLIC_KEY_HEX

    def _verify(message: bytes, signature_text: str, public_key_text: str) -> bool:
        return verify_mldsa65(message, signature_text, public_key_text or key)

    return {"alg": MLDSA65_ALGORITHM, "public_key": key, "verify": _verify}


def psi_verify_mldsa65_record(
    record: Any,
    anchor_public_key: str = PSI_MLDSA65_PUBLIC_KEY_HEX,
) -> Dict[str, Any]:
    """Verify a ledger row's ML-DSA-65 signature over its Merkle leaf.

    The record is a ledger row (or a public verify response) as a dict:
    ``mldsa65_signature``, optionally ``mldsa65_public_key``, and
    ``merkle_leaf_hash``. Rows sealed before the key column was stored are
    checked against the published trust-anchor key instead. The seal path
    signs the bare hex leaf; the "sha256:"-prefixed form is also accepted,
    mirroring the LMS path in the public verifier.

    The answer is never better than the check that ran:

    * no ``mldsa65_signature`` → ``present`` False, ``verified`` None
      (a legacy row: no ML-DSA claim is made about it either way)
    * signature present, check ran → ``verified`` True or False
    """
    entry = record if isinstance(record, dict) else {}
    signature = entry.get("mldsa65_signature")
    signature = signature.strip() if isinstance(signature, str) else ""
    if not signature:
        return {"present": False, "verified": None, "error": None, "public_key": None, "key_source": None}
    record_key = entry.get("mldsa65_public_key")
    record_key = record_key.strip() if isinstance(record_key, str) else ""
    public_key = record_key or anchor_public_key
    key_source = "record" if record_key else "trust_anchor"
    leaf = entry.get("merkle_leaf_hash")
    leaf = leaf if isinstance(leaf, str) else ""
    if not leaf:
        return {
            "present": True,
            "verified": False,
            "error": "ML-DSA-65 signature present but the row carries no Merkle leaf to verify it against",
            "public_key": public_key,
            "key_source": key_source,
        }
    bare = re.sub(r"^sha256:", "", leaf, flags=re.IGNORECASE)
    for candidate in (bare, "sha256:" + bare):
        if verify_mldsa65(candidate.encode("utf-8"), signature, public_key):
            return {"present": True, "verified": True, "error": None, "public_key": public_key, "key_source": key_source}
    return {
        "present": True,
        "verified": False,
        "error": "ML-DSA-65 signature failed verification",
        "public_key": public_key,
        "key_source": key_source,
    }


__all__ = [
    "PSI_SCHEMA_ID",
    "PSI_RULE_CITATIONS",
    "PSI_VERIFIER_VERSION",
    "PSI_BINDINGS",
    "PSI_LEAF_FORMATS",
    "reject_line",
    "PSI_SCHEMA_RULES",
    "PSI_SEAL_URL",
    "PSI_SCHEMA_URL",
    "ConformanceResult",
    "PsiSealInvalidError",
    "format_acceptance",
    "format_rejection",
    "is_conformant",
    "jcs",
    "merkle_root",
    "psi_key_fingerprint",
    "psi_leaf",
    "psi_schema_digest",
    "psi_schema_digest_from_document",
    "psi_seal_hash",
    "psi_declared_binding",
    "psi_consistency_path",
    "psi_inclusion_root",
    "psi_read_signature",
    "psi_resolve_binding",
    "psi_tree_head",
    "psi_verify_binding",
    "psi_verify_consistency",
    "psi_verify_inclusion",
    "psi_verify_signature",
    "verify_ed25519",
    "PSI_PUBLIC_KEY_HEX",
    "PSI_PUBLIC_KEY_HEXES",
    "verify",
    "verify_seal",
    "MLDSA65_ALGORITHM",
    "MLDSA65_STANDARD",
    "PSI_MLDSA65_KEY_ID",
    "PSI_MLDSA65_PUBLIC_KEY_HEX",
    "verify_mldsa65",
    "psi_mldsa65_checker",
    "psi_verify_mldsa65_record",
    "__version__",
]
