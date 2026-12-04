#!/usr/bin/env python3
"""Interop proof for the pure-Python Ed25519 in ed25519.py.

Checks (two independent implementations must agree, both directions):
  1. Node.js (OpenSSL) generates a keypair and signs -> this module
     derives the same public key from the seed and verifies the
     signature; a tampered message is rejected.
  2. This module signs with the same seed -> Node.js (OpenSSL)
     verifies; a tampered message is rejected.
  3. Round-trip self-consistency with a second, random keypair, and
     rejection of a signature under the wrong key.
Exits non-zero if any check fails.
"""
import json, os, pathlib, subprocess, sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import ed25519

NODE_HELPER = r"""
const crypto = require('crypto');
const SPKI  = Buffer.from('302a300506032b6570032100', 'hex');
const inp = JSON.parse(require('fs').readFileSync(0, 'utf8'));
if (inp.mode === 'gen-sign') {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const pkcs8 = privateKey.export({ type: 'pkcs8', format: 'der' });
  const spki = publicKey.export({ type: 'spki', format: 'der' });
  const msg = Buffer.from(inp.msg_hex, 'hex');
  const sig = crypto.sign(null, msg, privateKey);
  console.log(JSON.stringify({
    seed_hex: pkcs8.subarray(pkcs8.length - 32).toString('hex'),
    pub_hex: spki.subarray(spki.length - 32).toString('hex'),
    sig_hex: sig.toString('hex')}));
} else if (inp.mode === 'verify') {
  const pub = crypto.createPublicKey({ key: Buffer.concat([SPKI, Buffer.from(inp.pub_hex, 'hex')]),
                                       format: 'der', type: 'spki' });
  const ok = crypto.verify(null, Buffer.from(inp.msg_hex, 'hex'), pub,
                           Buffer.from(inp.sig_hex, 'hex'));
  console.log(JSON.stringify({ ok }));
}
"""


def node(payload: dict) -> dict:
    r = subprocess.run(["node", "-e", NODE_HELPER], input=json.dumps(payload),
                       capture_output=True, text=True, timeout=60)
    if r.returncode != 0:
        raise RuntimeError(f"node failed: {r.stderr}")
    return json.loads(r.stdout.strip())


def main():
    fails = []

    def check(name, cond):
        print(f"{'PASS' if cond else 'FAIL'}  {name}")
        if not cond:
            fails.append(name)

    msg = b"apex envelope interop message"

    # 1. Node signs -> Python verifies
    out = node({"mode": "gen-sign", "msg_hex": msg.hex()})
    nseed, npub, nsig = (bytes.fromhex(out["seed_hex"]), bytes.fromhex(out["pub_hex"]),
                         bytes.fromhex(out["sig_hex"]))
    check("python derives same pubkey from node seed", ed25519.publickey(nseed) == npub)
    check("python verifies node signature", ed25519.verify(nsig, msg, npub))
    check("python rejects node signature over tampered msg",
          not ed25519.verify(nsig, msg + b"!", npub))

    # 2. Python signs -> Node verifies
    psig = ed25519.sign(msg, nseed)
    v1 = node({"mode": "verify", "pub_hex": npub.hex(), "msg_hex": msg.hex(),
               "sig_hex": psig.hex()})
    check("node verifies python signature", v1["ok"] is True)
    v2 = node({"mode": "verify", "pub_hex": npub.hex(), "msg_hex": (msg + b"!").hex(),
               "sig_hex": psig.hex()})
    check("node rejects python signature over tampered msg", v2["ok"] is False)

    # 3. Random round-trip + wrong key rejection
    seed2 = os.urandom(32)
    pub2 = ed25519.publickey(seed2)
    sig2 = ed25519.sign(msg, seed2)
    check("random keypair round-trip verifies", ed25519.verify(sig2, msg, pub2))
    check("signature rejected under a different key", not ed25519.verify(sig2, msg, npub))
    check("garbage signature rejected", not ed25519.verify(b"\x00" * 64, msg, pub2))

    print("\nINTEROP RESULT:", "ALL PASSED" if not fails else f"FAILURES: {fails}")
    return 0 if not fails else 1


if __name__ == "__main__":
    sys.exit(main())
