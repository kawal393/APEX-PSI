#!/usr/bin/env python3
"""Pure-Python Ed25519 (RFC 8032) — sign and verify.

Self-contained (hashlib only) because this machine has neither PyNaCl
nor the `cryptography` package. Extended twisted-Edwards coordinates
are used so scalar multiplication needs no per-step inversion.

Correctness is NOT asserted by this file alone: test_ed25519_interop.py
cross-checks this implementation against Node.js's independent OpenSSL
Ed25519 in both directions (we sign -> Node verifies; Node signs -> we
verify), plus the RFC 8032 §7.1 TEST 1 vector.

API:
  publickey(seed32: bytes) -> bytes (32)
  sign(msg: bytes, seed32: bytes) -> bytes (64)
  verify(sig64: bytes, msg: bytes, pub32: bytes) -> bool
"""
import hashlib

_Q = 2 ** 255 - 19
_L = 2 ** 252 + 27742317777372353535851937790883648493
_D = (-121665 * pow(121666, _Q - 2, _Q)) % _Q
_I = pow(2, (_Q - 1) // 4, _Q)
_IDENTITY = (0, 1, 1, 0)


def _sha512(m: bytes) -> bytes:
    return hashlib.sha512(m).digest()


def _xrecover(y: int, sign: int) -> int:
    xx = (y * y - 1) * pow(_D * y * y + 1, _Q - 2, _Q) % _Q
    x = pow(xx, (_Q + 3) // 8, _Q)
    if (x * x - xx) % _Q != 0:
        x = (x * _I) % _Q
    if x & 1 != sign:
        x = _Q - x
    return x


_BY = (4 * pow(5, _Q - 2, _Q)) % _Q
_BX = _xrecover(_BY, 0)
_B = (_BX, _BY, 1, (_BX * _BY) % _Q)


def _add(P, Q):
    A = (P[1] - P[0]) * (Q[1] - Q[0]) % _Q
    Bv = (P[1] + P[0]) * (Q[1] + Q[0]) % _Q
    C = 2 * _D * P[3] * Q[3] % _Q
    Dv = 2 * P[2] * Q[2] % _Q
    E, F, G, H = Bv - A, Dv - C, Dv + C, Bv + A
    return (E * F % _Q, G * H % _Q, F * G % _Q, E * H % _Q)


def _double(P):
    A = P[0] * P[0] % _Q
    Bv = P[1] * P[1] % _Q
    C = 2 * P[2] * P[2] % _Q
    Dv = (-A) % _Q
    E = ((P[0] + P[1]) ** 2 - A - Bv) % _Q
    G, F, H = Dv + Bv, Dv + Bv - C, Dv - Bv
    return (E * F % _Q, G * H % _Q, F * G % _Q, E * H % _Q)


def _scalarmult(P, e: int):
    Q = _IDENTITY
    while e > 0:
        if e & 1:
            Q = _add(Q, P)
        P = _double(P)
        e >>= 1
    return Q


def _encode_point(P) -> bytes:
    zinv = pow(P[2], _Q - 2, _Q)
    x = P[0] * zinv % _Q
    y = P[1] * zinv % _Q
    return (y | ((x & 1) << 255)).to_bytes(32, "little")


def _decode_point(s: bytes):
    if len(s) != 32:
        raise ValueError("point encoding must be 32 bytes")
    v = int.from_bytes(s, "little")
    sign = (v >> 255) & 1
    y = v & ((1 << 255) - 1)
    if y >= _Q:
        raise ValueError("y out of range")
    x = _xrecover(y, sign)
    return (x, y, 1, x * y % _Q)


def _hint(m: bytes) -> int:
    return int.from_bytes(_sha512(m), "little")


def _clamp(h32: bytes) -> int:
    a = int.from_bytes(h32, "little")
    a &= (1 << 254) - 8
    a |= (1 << 254)
    return a


def publickey(seed32: bytes) -> bytes:
    if len(seed32) != 32:
        raise ValueError("seed must be 32 bytes")
    h = _sha512(seed32)
    a = _clamp(h[:32])
    return _encode_point(_scalarmult(_B, a))


def sign(msg: bytes, seed32: bytes) -> bytes:
    if len(seed32) != 32:
        raise ValueError("seed must be 32 bytes")
    h = _sha512(seed32)
    a = _clamp(h[:32])
    prefix = h[32:]
    pk = _encode_point(_scalarmult(_B, a))
    r = _hint(prefix + msg) % _L
    R = _scalarmult(_B, r)
    enc_R = _encode_point(R)
    S = (r + _hint(enc_R + pk + msg) * a) % _L
    return enc_R + S.to_bytes(32, "little")


def verify(sig64: bytes, msg: bytes, pub32: bytes) -> bool:
    try:
        if len(sig64) != 64 or len(pub32) != 32:
            return False
        R = _decode_point(sig64[:32])
        A = _decode_point(pub32)
        S = int.from_bytes(sig64[32:], "little")
        if S >= _L:
            return False
        k = _hint(sig64[:32] + pub32 + msg) % _L
        left = _scalarmult(_B, S)
        right = _add(R, _scalarmult(A, k))
        return _encode_point(left) == _encode_point(right)
    except Exception:
        return False
