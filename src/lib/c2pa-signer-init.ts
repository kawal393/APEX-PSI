// ═══════════════════════════════════════════════════════════════════════
// APEX PSI — C2PA signer activation (c2pa-signer-init.ts) — v2, POST-INCIDENT
//
// INCIDENT CLOSURE (24 Dec 2026): the previous version of this module
// embedded the APEX PSI C2PA Marking private key (PKCS#8) and certificate
// as constants in this public repository and in the shipped site bundle
// (commit 73846067730097409aa676ea6673fb5129f129db, 20 Dec 2026).
// That keypair is BURNED. It must never be used, restored from history,
// or re-issued. See C2PA-KEY-CLOSURE-PACK-24DEC.md.
//
// THIS MODULE EMBEDS NO KEY MATERIAL. There is no constant, fallback or
// bundled credential in this file, and there must never be one again:
// a browser bundle is public by definition, so any key placed in it is
// published, not stored.
//
// Current state: the genuine-C2PA signer is deliberately NOT configured
// here. configureC2paSigner() is never called, isC2paReady() stays false,
// and every seal ships the PSI box only — exactly the pre-activation
// behaviour the seal path already fails soft to.
//
// Genuine C2PA signing returns ONLY through the backend signer:
//   - The replacement marking key lives as a secret in the signing
//     backend (Supabase Edge Function `c2pa-sign`, secrets held in the
//     project's secret store — never in this repo, never in the bundle).
//   - The browser sends the bytes to be signed; the backend returns the
//     signature and the certificate chain. The private key never leaves
//     the backend and is never present in any client.
//   - Until that endpoint is live and tested, dual export stays OFF.
//     A missing C2PA manifest is an honest absence; a forged-looking one
//     under a burned key is a liability.
// ═══════════════════════════════════════════════════════════════════════

/**
 * Resolves immediately: no client-side signer configuration is attempted.
 * Kept as an exported promise because c2pa-inband.ts awaits it before
 * checking signer readiness; readiness will correctly report false.
 */
export const c2paSignerReady: Promise<void> = Promise.resolve();

/** Explicit entry point for callers that prefer a function over the promise. */
export function initC2paSigner(): Promise<void> {
  return c2paSignerReady;
}
