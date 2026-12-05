/**
 * The one public description of the hosted APEX PSI seal.
 * Every page that describes the seal reads this constant, so the wording cannot
 * drift between pages. It matches what the live verify-hash door returns in its
 * `algorithm` field for a modern receipt, which it checks signature by signature.
 */
export const SEAL_ALGORITHM = "SHA-256 + Ed25519 + ML-DSA-65 + LMS-W4-SHA256, under an RFC 6962 Merkle root";
