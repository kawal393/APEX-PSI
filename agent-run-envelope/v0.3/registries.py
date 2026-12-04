#!/usr/bin/env python3
"""APEX PSI Agent Run Envelope v0.3 — signed registries.

v0.1's revocation registry and v0.2's principal key registry were
plain local JSON files: whoever could write them could register a
principal or un-revoke a mandate, silently. v0.3 closes that hole
(named as weakest point 3 in v0.1's report and weakest point 4 in
v0.2's): both registries are now Ed25519-signed documents, and the
gate verifies the registry signature BEFORE trusting any entry.

Document shape (one format for both registries):

    {"format": "apex-envelope-signed-registry",
     "registry_version": "0.3",
     "kind": "principals" | "revocations",
     "signer": <operator name>,
     "updated_at": <epoch seconds>,
     "entries": {...},
     "signature": {"alg": "Ed25519", "kid": ..., "public_key": <b64>,
                   "sig": <b64>}}

The signature is Ed25519 over a domain-prefixed canonical form of the
document without the `signature` field:

    principals:  b"APEX-ENVELOPE-PRINCIPALS-V1\\n"  + canonical(body)
    revocations: b"APEX-ENVELOPE-REVOCATIONS-V1\\n" + canonical(body)

Entries:
  - principals:  {principal name -> {"kid", "alg", "public_key"}}
                 (exactly the v0.2 key-registry inner map)
  - revocations: {mandate_id -> {"revoked_at", "reason"}}
                 (exactly the v0.1 revocation inner map)

Verification is fail-closed. A registry that is unsigned, malformed,
of the wrong kind, signed by a key other than the pinned operator key
(when one is supplied), or whose signature does not verify is REFUSED
— the v0.3 gate denies every proposal with REGISTRY_UNTRUSTED rather
than fall back to trusting the file. In particular, tampering with a
revocation registry to remove a revocation invalidates the signature
and therefore blocks ALL runs: the failure mode is a stopped system,
never a silently un-revoked mandate.

CLI:
  python3 registries.py keygen-operator --name OPERATOR --keys operator-keys.json
  python3 registries.py sign --kind principals|revocations --entries entries.json \
      --keys operator-keys.json --out signed.json
  python3 registries.py verify --kind principals|revocations --doc signed.json \
      [--operator-keys operator-keys.json]
"""
import argparse, base64, json, pathlib, sys, time

sys.path.insert(0, str(pathlib.Path(__file__).parent.parent))
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "v0.2"))
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import envelope as E            # v0.1 (canonical form)
import envelope2 as E2          # v0.2 (kid derivation)
import ed25519                  # v0.2 pure-Python Ed25519 (interop-proven)

FORMAT = "apex-envelope-signed-registry"
REGISTRY_VERSION = "0.3"
KIND_PRINCIPALS = "principals"
KIND_REVOCATIONS = "revocations"
_PREFIXES = {
    KIND_PRINCIPALS: b"APEX-ENVELOPE-PRINCIPALS-V1\n",
    KIND_REVOCATIONS: b"APEX-ENVELOPE-REVOCATIONS-V1\n",
}


class RegistryError(Exception):
    """Raised when a registry document is refused. Carries the code."""

    def __init__(self, code, reason):
        super().__init__(f"{code}: {reason}")
        self.code = code
        self.reason = reason


# ---------------------------------------------------------------- signing

def _body(doc: dict) -> dict:
    return {k: v for k, v in doc.items() if k != "signature"}


def sign_registry(entries: dict, kind: str, signer: str, seed: bytes,
                  kid: str = None) -> dict:
    """Return a signed registry document over `entries`."""
    if kind not in _PREFIXES:
        raise ValueError(f"unknown registry kind {kind!r}")
    pub = ed25519.publickey(seed)
    doc = {"format": FORMAT, "registry_version": REGISTRY_VERSION,
           "kind": kind, "signer": signer, "updated_at": int(time.time()),
           "entries": entries}
    sig = ed25519.sign(_PREFIXES[kind] + E.canonical(_body(doc)), seed)
    doc["signature"] = {"alg": "Ed25519", "kid": kid or E2.kid_for(pub),
                        "public_key": base64.b64encode(pub).decode(),
                        "sig": base64.b64encode(sig).decode()}
    return doc


def verify_registry(doc, kind: str, operator_pub: bytes = None):
    """Verify a signed registry document.

    Returns (ok: bool, code: str, reason: str). When operator_pub is
    given, the document's embedded key must equal it — a document
    signed by any other key, however valid the signature, is refused
    as REGISTRY_SIGNER_UNTRUSTED.
    """
    if not isinstance(doc, dict) or doc.get("format") != FORMAT \
            or not isinstance(doc.get("signature"), dict):
        return False, "REGISTRY_UNSIGNED", \
            "registry is not a signed v0.3 registry document"
    if doc.get("kind") != kind:
        return False, "REGISTRY_KIND_MISMATCH", \
            f"registry kind is {doc.get('kind')!r}, expected {kind!r}"
    sig = doc["signature"]
    if sig.get("alg") != "Ed25519" or not sig.get("sig") or not sig.get("public_key"):
        return False, "REGISTRY_UNSIGNED", "registry signature block is incomplete"
    try:
        pub = base64.b64decode(sig["public_key"])
        raw_sig = base64.b64decode(sig["sig"])
    except Exception:
        return False, "REGISTRY_SIGNATURE_INVALID", \
            "registry signature block is not valid base64"
    if operator_pub is not None and pub != operator_pub:
        return False, "REGISTRY_SIGNER_UNTRUSTED", \
            "registry was signed by a key other than the pinned operator key"
    if not ed25519.verify(raw_sig, _PREFIXES[kind] + E.canonical(_body(doc)), pub):
        return False, "REGISTRY_SIGNATURE_INVALID", \
            "Ed25519 signature does not verify over the registry entries"
    return True, "REGISTRY_OK", f"{kind} registry signature verified"


# ---------------------------------------------------------------- views

def verified_entries(doc, kind: str, operator_pub: bytes = None) -> dict:
    """The entries of a registry document, or RegistryError. The gate
    must obtain entries ONLY through here (or the views below)."""
    ok, code, reason = verify_registry(doc, kind, operator_pub)
    if not ok:
        raise RegistryError(code, reason)
    return doc["entries"]


def key_registry_view(doc, operator_pub: bytes = None) -> dict:
    """Verified entries in the v0.2 key-registry shape."""
    return {"principals": verified_entries(doc, KIND_PRINCIPALS, operator_pub)}


def revocation_view(doc, operator_pub: bytes = None) -> dict:
    """Verified entries in the v0.1 revocation-registry shape."""
    return {"revoked": verified_entries(doc, KIND_REVOCATIONS, operator_pub)}


# ---------------------------------------------------------------- io

def load_registry_doc(path) -> dict:
    return json.loads(pathlib.Path(path).read_text())


def save_registry_doc(path, doc: dict):
    pathlib.Path(path).write_text(json.dumps(doc, indent=2, sort_keys=True) + "\n")


def load_operator_keys(path) -> dict:
    """Operator keys file: {name: {"seed_hex", "public_key", "kid"}}."""
    return json.loads(pathlib.Path(path).read_text())


# ---------------------------------------------------------------- CLI

def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("keygen-operator")
    p.add_argument("--name", required=True)
    p.add_argument("--keys", required=True)
    p = sub.add_parser("sign")
    p.add_argument("--kind", required=True, choices=[KIND_PRINCIPALS, KIND_REVOCATIONS])
    p.add_argument("--entries", required=True)
    p.add_argument("--keys", required=True)
    p.add_argument("--operator", default=None,
                   help="operator name in the keys file (default: the only entry)")
    p.add_argument("--out", required=True)
    p = sub.add_parser("verify")
    p.add_argument("--kind", required=True, choices=[KIND_PRINCIPALS, KIND_REVOCATIONS])
    p.add_argument("--doc", required=True)
    p.add_argument("--operator-keys", default=None)
    a = ap.parse_args(argv)

    if a.cmd == "keygen-operator":
        seed, pub = E2.generate_keypair()
        kid = E2.kid_for(pub)
        keys = {}
        kp = pathlib.Path(a.keys)
        if kp.exists():
            keys = json.loads(kp.read_text())
        keys[a.name] = {"seed_hex": seed.hex(),
                        "public_key": base64.b64encode(pub).decode(), "kid": kid}
        kp.write_text(json.dumps(keys, indent=2, sort_keys=True) + "\n")
        print(f"operator keypair for {a.name!r} (kid {kid}) -> {a.keys}")
        print("WARNING: the keys file holds a private seed. Local operator "
              "material only; never publish it.")
        return 0

    if a.cmd == "sign":
        keys = load_operator_keys(a.keys)
        name = a.operator or next(iter(keys))
        entry = keys[name]
        entries = json.loads(pathlib.Path(a.entries).read_text())
        doc = sign_registry(entries, a.kind, name,
                            bytes.fromhex(entry["seed_hex"]), entry["kid"])
        save_registry_doc(a.out, doc)
        print(f"signed {a.kind} registry (signer {name!r}) -> {a.out}")
        return 0

    if a.cmd == "verify":
        doc = load_registry_doc(a.doc)
        op_pub = None
        if a.operator_keys:
            keys = load_operator_keys(a.operator_keys)
            entry = next(iter(keys.values()))
            op_pub = base64.b64decode(entry["public_key"])
        ok, code, reason = verify_registry(doc, a.kind, op_pub)
        print(f"{'OK  ' if ok else 'FAIL'}  {code}: {reason}")
        return 0 if ok else 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
