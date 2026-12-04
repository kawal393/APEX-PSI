/**
 * ML-DSA-65 tests for the shipped add-on module (src/mldsa.ts).
 *
 * Keys are derived from TEST source strings through the production
 * derivation shape — SHA-256 of "APEX-PSI-PQC|mldsa|<source>", exactly as
 * psi_core.signMlDsa65Strict derives the institutional keypair — so the
 * keypairs here are structurally the production ones and wholly
 * worthless. Signatures are produced by @noble/post-quantum 0.6.1, the
 * exact build the seal path signs with.
 *
 * Run: npm test  (node --test)
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
// @ts-expect-error — the npm build ships its own types under a .js subpath
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { psiVerifyPostQuantum } from "../src/index.ts";
import {
  PSI_MLDSA65_PUBLIC_KEY_HEX,
  psiMlDsa65Checker,
  psiVerifyMlDsa65Record,
  verifyMlDsa65,
} from "../src/mldsa.ts";

const sha256 = (s: string) => createHash("sha256").update(s).digest();
const toHex = (b: Uint8Array) => Array.from(b).map((x) => x.toString(16).padStart(2, "0")).join("");
const keygen = (source: string) =>
  ml_dsa65.keygen(new Uint8Array(sha256(`APEX-PSI-PQC|mldsa|${source}`)));

const keys = keygen("mldsa65-package-test-seed");
const leaf = sha256("APEX-NTR-TEST|package-leaf").toString("hex");
const signature = toHex(ml_dsa65.sign(new TextEncoder().encode(leaf), keys.secretKey));
const publicKey = toHex(keys.publicKey);
const flipHexByte = (text: string, at: number) => {
  const bytes = Buffer.from(text, "hex");
  bytes[at] ^= 0x01;
  return bytes.toString("hex");
};

test("record level: a genuine ledger ML-DSA-65 signature verifies offline", () => {
  const r = psiVerifyMlDsa65Record({ mldsa65_signature: signature, mldsa65_public_key: publicKey, merkle_leaf_hash: leaf });
  assert.equal(r.present, true);
  assert.equal(r.verified, true);
  assert.equal(r.key_source, "record");
  assert.equal(verifyMlDsa65(new TextEncoder().encode(leaf), signature, publicKey), true);
});

test("record level: anchor fallback when the row stores no key column", () => {
  const r = psiVerifyMlDsa65Record({ mldsa65_signature: signature, merkle_leaf_hash: leaf }, publicKey);
  assert.equal(r.verified, true);
  assert.equal(r.key_source, "trust_anchor");
});

test("tamper: flipped signature byte and different leaf are both refused", () => {
  const badSig = flipHexByte(signature, 100);
  assert.equal(verifyMlDsa65(new TextEncoder().encode(leaf), badSig, publicKey), false);
  const otherLeaf = sha256("APEX-NTR-TEST|other-leaf").toString("hex");
  const r = psiVerifyMlDsa65Record({ mldsa65_signature: signature, mldsa65_public_key: publicKey, merkle_leaf_hash: otherLeaf });
  assert.equal(r.verified, false);
});

test("legacy: a record without mldsa65_signature makes no ML-DSA claim", () => {
  const r = psiVerifyMlDsa65Record({ merkle_leaf_hash: leaf });
  assert.deepEqual(r, { present: false, verified: null, error: null, public_key: null, key_source: null });
  assert.equal(verifyMlDsa65(new TextEncoder().encode(leaf), "abcd", publicKey), false);
});

test("R11.7: the shipped checker drives psiVerifyPostQuantum", async () => {
  const sealHash = leaf; // the checker mechanics are what is tested: message bytes in, verdict out
  const sig = (pqValue: string) => ({
    alg: "Ed25519",
    value: "",
    seal_hash: sealHash,
    pq_alg: "ML-DSA-65",
    pq_value: pqValue,
  });
  const ok = await psiVerifyPostQuantum(sealHash, sig(signature), [psiMlDsa65Checker(publicKey)]);
  assert.equal(ok.status, "verified");
  const bad = await psiVerifyPostQuantum(sealHash, sig(flipHexByte(signature, 7)), [psiMlDsa65Checker(publicKey)]);
  assert.equal(bad.status, "invalid");
});

test("the pinned anchor key is the published trust anchor document's key", () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const anchor = JSON.parse(readFileSync(join(here, "../../../public/.well-known/apex-psi-trust-anchor.json"), "utf8"));
  const listed = anchor.keys.find((k: { key_id: string }) => k.key_id === "apex-psi-mldsa65");
  assert.equal(listed?.public_key, PSI_MLDSA65_PUBLIC_KEY_HEX);
  assert.equal(anchor.mldsa65_public_key, PSI_MLDSA65_PUBLIC_KEY_HEX);
});
