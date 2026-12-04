// ML-DSA-65 public verification: the proof that the verify side of the
// public door actually checks the signature the seal side makes.
//
// The implementation under test is supabase/functions/_shared/mldsa_verify.ts.
// Its production implementation imports @noble/post-quantum from esm.sh —
// the exact module psi_core.ts signs with. Vitest cannot resolve an https
// import, so these tests inject the npm build of the same library at the
// same version (root package.json: @noble/post-quantum ^0.6.1). Module
// resolution is the only substitution; every line of the record-shaping,
// key-selection and candidate logic under test is the production code.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
// @ts-expect-error — the npm build ships its own types under a .js subpath
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import {
  MLDSA65_PUBLIC_KEY_HEX,
  verifyMlDsa65Signature,
  verifyRecordMlDsa65,
  type MlDsa65Impl,
} from "./mldsa_verify";

const impl: MlDsa65Impl = {
  verify: (sig, msg, pk) => ml_dsa65.verify(sig, msg, pk),
};
const toHex = (b: Uint8Array) => Array.from(b).map((x) => x.toString(16).padStart(2, "0")).join("");
const sha256 = (s: string) => createHash("sha256").update(s).digest();

// Mirror psi_core.signMlDsa65Strict's key derivation with a TEST source, so
// the keypair here is structurally the production one and wholly worthless.
const keygen = (source: string) =>
  ml_dsa65.keygen(new Uint8Array(sha256(`APEX-PSI-PQC|mldsa|${source}`)));

const keys = keygen("mldsa-verify-test-seed");
const leaf = sha256("APEX-NTR-TEST|commit").toString("hex");
const signature = toHex(ml_dsa65.sign(new TextEncoder().encode(leaf), keys.secretKey));
const publicKey = toHex(keys.publicKey);

describe("ML-DSA-65 verify path (verify-hash)", () => {
  it("round-trips: a fresh seal-side signature verifies through the new code path", async () => {
    const result = await verifyRecordMlDsa65(
      { mldsa65_signature: signature, mldsa65_public_key: publicKey, merkle_leaf_hash: leaf },
      impl,
    );
    expect(result.present).toBe(true);
    expect(result.verified).toBe(true);
    expect(result.error).toBe(null);
    expect(result.key_source).toBe("record");
    expect(result.public_key).toBe(publicKey);
  });

  it("falls back to the trust-anchor key when the row stores no key column", async () => {
    const result = await verifyRecordMlDsa65(
      { mldsa65_signature: signature, merkle_leaf_hash: leaf },
      impl,
      publicKey, // stand-in anchor key: the fallback mechanism is what is tested
    );
    expect(result.verified).toBe(true);
    expect(result.key_source).toBe("trust_anchor");
  });

  it("tamper: flipping a signature byte fails verification", async () => {
    const bytes = Buffer.from(signature, "hex");
    bytes[100] ^= 0x01;
    const result = await verifyRecordMlDsa65(
      { mldsa65_signature: bytes.toString("hex"), mldsa65_public_key: publicKey, merkle_leaf_hash: leaf },
      impl,
    );
    expect(result.present).toBe(true);
    expect(result.verified).toBe(false);
    expect(result.error).toMatch(/failed verification/);
  });

  it("tamper: a different leaf (signed payload) fails verification", async () => {
    const otherLeaf = sha256("APEX-NTR-TEST|other-commit").toString("hex");
    const result = await verifyRecordMlDsa65(
      { mldsa65_signature: signature, mldsa65_public_key: publicKey, merkle_leaf_hash: otherLeaf },
      impl,
    );
    expect(result.verified).toBe(false);
  });

  it("legacy: a record without mldsa65_signature makes no ML-DSA claim", async () => {
    const result = await verifyRecordMlDsa65({ merkle_leaf_hash: leaf }, impl);
    expect(result.present).toBe(false);
    expect(result.verified).toBe(null);
    expect(result.error).toBe(null);
    expect(result.public_key).toBe(null);
  });

  it("malformed signature material fails closed instead of throwing", async () => {
    await expect(verifyMlDsa65Signature(leaf, "abcd", publicKey, impl)).resolves.toBe(false);
    await expect(verifyMlDsa65Signature(leaf, signature, "abcd", impl)).resolves.toBe(false);
  });

  it("pins the built-in anchor key to the published trust anchor document", () => {
    const anchor = JSON.parse(readFileSync("public/.well-known/apex-psi-trust-anchor.json", "utf8"));
    const listed = anchor.keys.find((k: { key_id: string }) => k.key_id === "apex-psi-mldsa65");
    expect(listed?.public_key).toBe(MLDSA65_PUBLIC_KEY_HEX);
    expect(anchor.mldsa65_public_key).toBe(MLDSA65_PUBLIC_KEY_HEX);
  });
});
