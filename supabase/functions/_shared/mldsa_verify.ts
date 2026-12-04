// ═══════════════════════════════════════════════════════════════════════
// APEX PSI — ML-DSA-65 (NIST FIPS 204) verification for the public door.
//
// Every modern ledger row carries a stateless ML-DSA-65 signature over its
// Merkle leaf, produced at seal time by signMlDsa65Strict in psi_core.ts
// (same seed derivation as pqc-sign). Until now the public verify path
// neither returned nor checked it, so the strongest signature on the record
// was the one a stranger could not verify. This module is the verify side:
// it re-checks the stored signature against the stored leaf, using the same
// @noble/post-quantum build the seal path signs with.
//
// Key material, in order of preference:
//   1. the row's own mldsa65_public_key column (notarize-batch, psi-api and
//      the batch insert in notarize store it beside the signature);
//   2. the published trust-anchor key below — the /notarize single insert
//      stores the signature without the key, and the key is public by
//      design: it is the apex-psi-mldsa65 entry of
//      public/.well-known/apex-psi-trust-anchor.json. Pinning it here is
//      the same pattern the offline verifiers use for the Ed25519 anchors;
//      no new key-distribution mechanism is introduced.
//
// Verification is pure and local to this module: no network calls beyond
// the module import the seal path already performs, no telemetry.
// ═══════════════════════════════════════════════════════════════════════

export const MLDSA65_ALGORITHM = "ML-DSA-65" as const;
export const MLDSA65_STANDARD = "NIST FIPS 204 (ML-DSA, Aug 2024)";

/** ML-DSA-65 signature length in bytes (FIPS 204 Table 2). */
export const MLDSA65_SIGNATURE_BYTES = 3309;
/** ML-DSA-65 public key length in bytes (FIPS 204 Table 2). */
export const MLDSA65_PUBLIC_KEY_BYTES = 1952;

/**
 * The published institutional ML-DSA-65 public key (trust anchor entry
 * `apex-psi-mldsa65`). A test in mldsa_verify.test.ts pins this constant to
 * the anchor document so the two cannot drift apart silently.
 */
export const MLDSA65_PUBLIC_KEY_HEX =
  "fa0322cc49200a676f4681e0b59859f730664139405793b440f8de5b16e7d7991be31736cb6562ea367bf7cbbc252423a4d31577d4bbaafcc4adb83cb004448521c6fe835b6b77b632af6193f3c5db9c3f41f628ce44c9f97e5a415aede16b5d4df9c8fcf8a73210edd977bd3be273b3261f1c5ac7284f88c169e45a2e85463ab1edf4b5ec42a44fa45f4352bec66e0513d945aceb8997382c940934553cf023a6912029e829c40de4fd20bf79f2a2a1e4703ea1777df880e6322f90957b1628104fb85f3f0e575926cacde4049797c7aab55fef12299943a79ee8d62d6f13a3648de5cb2bf61f2f47b6f98c5bed5f06b443846aaf2ae202552294b84c64ac77c82f8bc8118a1f3e7cecb3fbd799a4742a86e513b09d35b95adb5e8947d94f6bb382ff29b84e774718f816a0819ecc6ca9ebee95b1755d7f78d4dd8dd394b0d8979c92977a8a5e72b7e964abc3b4ac7879e54618a19e5300f8f9436fa8dc761f7a9a7ce8def5f82427aafa4ae890dee28b08512e349e3252a225308d1f4d2552ece477ef6e76c4d44f3310685f79e1f7ad24441c7dce5597a85bf1392195d6143fdfd66b430e14f935e278167daa75a9b5b505c08de58f4cd75156c176103a437170db5a7cd3ed4eef1668fa362bd1c8594c45ebd0daa1c39b14cc13b5b85530df24b913c9f1ac6eab943dfbe0f92656812ca58ca38bef1e256c2233de8f990cbadbe681ebbb153ed6617d4da25fd093d8e6afcbf79be88e1b52e73100acc2f8301eb53290f828e4dabe985ba70a282e64ac4eec8aa9d4064e262cc28a394ec0f7aa4b4803b961e49f4888fa56e9177f140e4c1d938db5232f38ab62cd2f7c684ba09bffff9ca582753f140723e09ce255b45200362e2d9e6305e5c23a242580abd4c06ec0c97fc354510d390d7261fd04e4b2f20a1081f1bba385c80f32eedcb1148f9b8356b235970194d847e21aeaff88076d71a5e0eda5d2fab991b5538b281a886d89e874bf2999fe59d1de5430d264294c1a4fda3c92a434bbace75717c2abc86ffaaff52d17aad7675d073c2ec89780c2aad63ffe688b49853a0c81ad49b7b1e29f9b13c182f6ab36ac3b8d96bbfe98cb357ff745bf7ddd47796241fbd2efb2bf09db426d60d2b7d29b0c71875ac8dd5da7e22decf7814906d70dd81bb378d5479a98b9062d0b902339ec59471f3b51ebd8ec28850acdee5fe35b8a56178d6db8579cc6e379071994d1241551f2529a05c1848d07e5a1475a872806096e1ddd89fb8bc6145d02d920d6d6068b7ccbc149ed0d92eb1de421b2bd88fb95211ac5be2609dbb6611ef8882a8b417a1e92708879620c7c02f82f377b410b8a1d3783dfa2b97d830bf035bc8077f3830a369bb8eb102464cecd46bdf4d0434cca7dd6f05b7b5df1d58c6885fae3ede52dfda6f0be3e965e9a8acef4852016be830aa36041c9e06a18ef9b6d2a57549bde978678642ea10a8bc3aa1650ed5e43f18ab2dc82d357db1a676e16cf38651783e256f054f24dd454f1d6242aa6386b97056256844d715e858759c53b7c24652f1868fb052511cbbae502d56ad03d11c5248df809e8a0fbcc4622d72bc7ea43f213290d426f8bcdc569b9cae4e391d4cf13e730d0fe2d91b407a44df2eb2fd96089cf385939d5d82a824f050fee126a6d566ec0036fed39ef7deec6abc113a385b5519cff4dd0ed4c87ddee650bb2d1c7a58825c0562f211ea18ee61a50ddd6c51526add2fb2024918a13a94bff029e09119e1006e8844b8298b4e95c2e845c9c8c3bf29659ca94090dc4f157eb5b923b409367f8ed7fb01ebc52afe50f9ab97bc147d387476705793f50357c3f41b196ea8176199d69839fa9ddbff19c794fcbb37755fe8a3f7d8e48dfea64a489c03e5ebc48c24d0923e59eff07389afd73274120a8dd491027ef8fef16ac6948b7bd1026bc2ba15713aeb7834bd83595b9c8ca063bacfc955e8a0e5217a453c3d026f701cc433b23899b1d6edb549e1bb8d01233a36fd26fdd6e774b20ba92ce9733cbb6f83dd9203dd165be4fd2332ca77dbf349da51b0dcb275dc798bb11f3ae34b05b06fa3f47ed37a175b643d2cbf02307bbbf95e7b07c384f3c0b10419a952b97e9a14105ac88ff3cc99e8014ae2c72d219dd5d42623ed7d1b6ef14246810f6dcd53154d48c83804db31434a2a0e1b893025180fd8160de310be27b6063c3adb66d4ac1a81767b2adcf564f7381f2cdb136b021181fbd318b39a0a0dabce8995d38d2fbc6dc9c3c58c558e5b87439d1ac1f76bb5d48e45bfb077981516a746b9acb8193a4254b50148b51762fffb4e6e997837fb4ea7a07c877041785ce66aca33d52865052a6381994f52d99cbb1349edb627f49776eed00387e0f6f08afb3bc9f234782b4c90f112b749948a33ad4b868484e15261a02f28b23ffaf37c0e1ea532cc09c3a8058b174dc568a331e3bd69567e3c278e7070f2edae6f7c77a1c1b895d1179a96c4a294e1111276365bc89b4ee580538a59674bc1077ef5529169245f4f9fba5adb3922fd4b65994f58292acb0f65701a90ba79d06f199b9a5b2883b46006e3bd46321cc3ff24a810e2aad3fbd2e2cba804c9bfcd0e21cc74e94f44c51a92aa89cdc6f1da559b5825dfdf3032958e400e1b7208cf64b197403c63a4c6bc081c0800570233eb6faa7b364d974cd59c3ea621ff5d23103c52fb43143a340ea0de119ab18d3170d1888e534880d962b5473f09d60b94c5a63c642";

/** The slice of @noble/post-quantum's ml_dsa65 this module relies on. */
export interface MlDsa65Impl {
  verify(signature: Uint8Array, message: Uint8Array, publicKey: Uint8Array): boolean;
}

/**
 * The production implementation: the exact module the seal path imports
 * (psi_core.ts signMlDsa65Strict), so verify and sign can never drift to
 * different builds of the algorithm. Tests inject the npm build of the same
 * library and version instead — module resolution is the only difference.
 */
async function nobleMlDsa65(): Promise<MlDsa65Impl> {
  const { ml_dsa65 } = await import("https://esm.sh/@noble/post-quantum@0.6.1/ml-dsa");
  return ml_dsa65 as MlDsa65Impl;
}

const strictHexBytes = (value: string, byteLength: number): Uint8Array | null => {
  const clean = String(value ?? "").trim();
  if (clean.length !== byteLength * 2 || !/^[0-9a-f]*$/i.test(clean)) return null;
  const out = new Uint8Array(byteLength);
  for (let i = 0; i < byteLength; i++) out[i] = parseInt(clean.substr(i * 2, 2), 16);
  return out;
};

/**
 * Verify one ML-DSA-65 signature over the UTF-8 bytes of `message`.
 * Returns false — never throws — on malformed material or a failed check:
 * a checker whose product is not lying about state does not turn a bad
 * signature into a 500.
 */
export async function verifyMlDsa65Signature(
  message: string,
  signatureHex: string,
  publicKeyHex: string,
  impl?: MlDsa65Impl,
): Promise<boolean> {
  const sig = strictHexBytes(signatureHex, MLDSA65_SIGNATURE_BYTES);
  const pk = strictHexBytes(publicKeyHex, MLDSA65_PUBLIC_KEY_BYTES);
  if (!sig || !pk) return false;
  try {
    const ml = impl ?? (await nobleMlDsa65());
    return Boolean(ml.verify(sig, new TextEncoder().encode(message), pk));
  } catch {
    return false;
  }
}

export interface MlDsa65Verification {
  /** The row carries an mldsa65_signature at all. */
  present: boolean;
  /** True/false when a check ran; null when there was nothing to check. */
  verified: boolean | null;
  /** Why the check failed, when it ran and said no (or could not run). */
  error: string | null;
  /** The public key the check used or would use; null when absent. */
  public_key: string | null;
  /** Where that key came from: the row itself, or the published anchor. */
  key_source: "record" | "trust_anchor" | null;
}

/**
 * Verify a ledger row's ML-DSA-65 signature over its Merkle leaf.
 *
 * The seal path signs the bare hex leaf; the LMS path in verify-hash also
 * accepts the "sha256:"-prefixed form for older rows, so both encodings are
 * tried here too. A row without the signature is a legacy row: `present`
 * is false and no claim is made about it either way.
 */
export async function verifyRecordMlDsa65(
  entry: {
    mldsa65_signature?: unknown;
    mldsa65_public_key?: unknown;
    merkle_leaf_hash?: unknown;
  },
  impl?: MlDsa65Impl,
  anchorPublicKeyHex: string = MLDSA65_PUBLIC_KEY_HEX,
): Promise<MlDsa65Verification> {
  const signature = typeof entry?.mldsa65_signature === "string" ? entry.mldsa65_signature.trim() : "";
  if (!signature) {
    return { present: false, verified: null, error: null, public_key: null, key_source: null };
  }
  const recordKey = typeof entry?.mldsa65_public_key === "string" ? entry.mldsa65_public_key.trim() : "";
  const publicKey = recordKey || anchorPublicKeyHex;
  const keySource = recordKey ? "record" : "trust_anchor";
  const leaf = typeof entry?.merkle_leaf_hash === "string" ? entry.merkle_leaf_hash : "";
  if (!leaf) {
    return {
      present: true,
      verified: false,
      error: "ML-DSA-65 signature present but the row carries no Merkle leaf to verify it against",
      public_key: publicKey,
      key_source: keySource,
    };
  }
  const bare = leaf.replace(/^sha256:/i, "");
  const candidates = [bare, `sha256:${bare}`];
  for (const candidate of candidates) {
    if (await verifyMlDsa65Signature(candidate, signature, publicKey, impl)) {
      return { present: true, verified: true, error: null, public_key: publicKey, key_source: keySource };
    }
  }
  return {
    present: true,
    verified: false,
    error: "ML-DSA-65 signature failed verification",
    public_key: publicKey,
    key_source: keySource,
  };
}
