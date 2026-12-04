#!/usr/bin/env python3
"""APEX PSI Agent Run Envelope v0.2 — mandate signature wiring.

Builds on the v0.1 envelope (../envelope.py) without modifying it:
same six-stage hash chain, same door client, same revocation registry,
same SG-013 expiry semantics. v0.2 adds the piece v0.1 named as its
largest gap: the mandate itself is now authenticated.

Signature design (consistent with AuthorizationV1):
  - Algorithm: Ed25519 (AuthorizationV1's accepted algorithm).
  - The signed payload is the canonicalized mandate body with the
    `signature` field removed (AuthorizationV1: "the signed payload
    MUST be canonicalized before signing"; the signature never signs
    itself).
  - Preimage: b"APEX-ENVELOPE-MANDATE-V1\n" + canonical(body)
    (domain-prefixed, like AuthorizationV1 Encoding A's
    "OXDEAI_AUTH_V1\n" prefix).
  - The mandate carries `signature`: {"alg": "Ed25519", "kid": ...,
    "sig": <standard base64>, "public_key": <standard base64>}.
  - Trust comes from a principal key registry (the operator's trusted
    key set): {principal name -> {"kid", "alg", "public_key"}}. The
    gate verifies against the REGISTRY key, and the key embedded in
    the mandate must match it — a self-issued key in the mandate
    proves nothing.

Gate order in v0.2 (fail-closed, first failure decides):
  0. Signature — missing block/fields -> DENY / SIGNATURE_MISSING;
     unknown principal, kid/alg/key mismatch, or a signature that
     does not verify -> DENY / SIGNATURE_INVALID.
  1-5. The v0.1 checks, unchanged, in their existing order:
     linkage -> revocation -> expiry (SG-013) -> counterparty ->
     amount/currency.
A DENY at step 0 is appended and sealed as the policy_decision stage
exactly like any other denial (run_gate_v2 + seal_envelope).

CLI:
  python3 envelope2.py keygen --principal NAME --kid KID --keys keys.json --registry principals.json
  python3 envelope2.py sign   --mandate m.json --keys keys.json --out signed.json
"""
import argparse, base64, hashlib, json, os, pathlib, sys, time

sys.path.insert(0, str(pathlib.Path(__file__).parent.parent))
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import envelope as E          # v0.1 library (door, chain, gate, registry)
import ed25519                # v0.2 pure-Python Ed25519 (interop-proven)

DOMAIN_PREFIX = b"APEX-ENVELOPE-MANDATE-V1\n"
ENVELOPE_VERSION = "0.2"


# ---------------------------------------------------------------- keys

def generate_keypair() -> tuple:
    seed = os.urandom(32)
    return seed, ed25519.publickey(seed)


def kid_for(pub: bytes) -> str:
    return "key-" + hashlib.sha256(pub).hexdigest()[:16]


def signing_preimage(mandate_body: dict) -> bytes:
    body = {k: v for k, v in mandate_body.items() if k != "signature"}
    return DOMAIN_PREFIX + E.canonical(body)


def sign_mandate(mandate: dict, seed: bytes, kid: str = None) -> dict:
    """Return a copy of the mandate with a `signature` block appended."""
    pub = ed25519.publickey(seed)
    sig = ed25519.sign(signing_preimage(mandate), seed)
    out = dict(mandate)
    out["signature"] = {"alg": "Ed25519", "kid": kid or kid_for(pub),
                        "sig": base64.b64encode(sig).decode(),
                        "public_key": base64.b64encode(pub).decode()}
    return out


# ---------------------------------------------------------------- registry

def load_key_registry(path) -> dict:
    p = pathlib.Path(path)
    if p.exists():
        return json.loads(p.read_text())
    return {"principals": {}}


def save_key_registry(path, reg: dict):
    pathlib.Path(path).write_text(json.dumps(reg, indent=2, sort_keys=True) + "\n")


def register_principal(registry: dict, principal: str, pub: bytes, kid: str = None) -> dict:
    entry = {"kid": kid or kid_for(pub), "alg": "Ed25519",
             "public_key": base64.b64encode(pub).decode()}
    registry.setdefault("principals", {})[principal] = entry
    return entry


# ---------------------------------------------------------------- gate v2

def verify_mandate_signature(mandate: dict, key_registry: dict):
    """Returns (ok: bool, code: str, reason: str)."""
    sig = mandate.get("signature")
    if not isinstance(sig, dict) or not sig.get("sig"):
        return False, "SIGNATURE_MISSING", "mandate carries no signature block"
    principal = mandate.get("principal")
    entry = (key_registry.get("principals") or {}).get(principal)
    if entry is None:
        return False, "SIGNATURE_INVALID", f"no trusted key registered for principal {principal!r}"
    if sig.get("alg") != "Ed25519" or entry.get("alg") != "Ed25519":
        return False, "SIGNATURE_INVALID", "signature algorithm is not Ed25519"
    if sig.get("kid") != entry.get("kid"):
        return False, "SIGNATURE_INVALID", "signature kid does not match the registered key id"
    if sig.get("public_key") != entry.get("public_key"):
        return False, "SIGNATURE_INVALID", "mandate's embedded key does not match the registered key"
    try:
        pub = base64.b64decode(entry["public_key"])
        raw_sig = base64.b64decode(sig["sig"])
    except Exception:
        return False, "SIGNATURE_INVALID", "signature block is not valid base64"
    if not ed25519.verify(raw_sig, signing_preimage(mandate), pub):
        return False, "SIGNATURE_INVALID", "Ed25519 signature does not verify over the mandate body"
    return True, "SIGNATURE_OK", "principal signature verified against the key registry"


def gate_check_v2(mandate: dict, proposal: dict, registry: dict,
                  key_registry: dict, now: int = None) -> dict:
    """v0.2 gate: signature first, then the v0.1 checks in their order."""
    now = int(time.time()) if now is None else now
    ok, code, reason = verify_mandate_signature(mandate, key_registry)
    if not ok:
        return {"decision": "DENY", "code": code, "checked_at": now,
                "mandate_id": mandate.get("mandate_id"), "reasons": [reason],
                "proposal_summary": {k: proposal.get(k) for k in
                                     ("counterparty", "amount", "currency")}}
    decision = E.gate_check(mandate, proposal, registry, now=now)
    decision["reasons"] = ["principal signature verified (Ed25519, key registry)"] + decision["reasons"]
    return decision


def new_envelope_v2(mandate: dict) -> dict:
    env = E.new_envelope(mandate)
    env["envelope_version"] = ENVELOPE_VERSION
    return env


def run_gate_v2(env: dict, registry: dict, key_registry: dict, now: int = None) -> dict:
    stages = {s["stage"]: s["content"] for s in env["stages"]}
    if "mandate" not in stages or "proposal" not in stages:
        raise ValueError("gate needs mandate and proposal stages first")
    if "policy_decision" in stages:
        raise ValueError("gate has already run on this envelope")
    decision = gate_check_v2(stages["mandate"], stages["proposal"], registry,
                             key_registry, now=now)
    E.append_stage(env, "policy_decision", decision)
    env["status"] = "allowed" if decision["decision"] == "ALLOW" else "denied"
    return decision


# ---------------------------------------------------------------- CLI

def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("keygen"); p.add_argument("--principal", required=True)
    p.add_argument("--kid"); p.add_argument("--keys", required=True); p.add_argument("--registry", required=True)
    p = sub.add_parser("sign"); p.add_argument("--mandate", required=True)
    p.add_argument("--keys", required=True); p.add_argument("--out", required=True)
    a = ap.parse_args(argv)

    if a.cmd == "keygen":
        seed, pub = generate_keypair()
        kid = a.kid or kid_for(pub)
        keys = {}
        kp = pathlib.Path(a.keys)
        if kp.exists():
            keys = json.loads(kp.read_text())
        keys[a.principal] = {"seed_hex": seed.hex(), "public_key": base64.b64encode(pub).decode(),
                             "kid": kid}
        kp.write_text(json.dumps(keys, indent=2, sort_keys=True) + "\n")
        reg = load_key_registry(a.registry)
        register_principal(reg, a.principal, pub, kid)
        save_key_registry(a.registry, reg)
        print(f"keypair for {a.principal!r} (kid {kid}) -> {a.keys}; public key registered -> {a.registry}")
        print("WARNING: the keys file holds a private seed. Local demo material only; never publish it.")
    elif a.cmd == "sign":
        mandate = json.loads(pathlib.Path(a.mandate).read_text())
        keys = json.loads(pathlib.Path(a.keys).read_text())
        entry = keys.get(mandate.get("principal"))
        if entry is None:
            print(f"no key for principal {mandate.get('principal')!r} in {a.keys}", file=sys.stderr)
            return 1
        signed = sign_mandate(mandate, bytes.fromhex(entry["seed_hex"]), entry["kid"])
        pathlib.Path(a.out).write_text(json.dumps(signed, indent=2, sort_keys=True) + "\n")
        print(f"signed mandate {signed.get('mandate_id')} -> {a.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
