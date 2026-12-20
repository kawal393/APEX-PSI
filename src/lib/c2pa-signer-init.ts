// ═══════════════════════════════════════════════════════════════════════
// APEX PSI — genuine C2PA signer activation (c2pa-signer-init.ts)
//
// Supplies the X.509 signer that c2pa-genuine.ts has always required as
// an external input. Until this module existed, configureC2paSigner()
// was never called anywhere, isC2paReady() stayed false, and every seal
// shipped the PSI box only. Importing this module (c2pa-inband.ts does,
// at module scope) starts the key import; embedInBandCredentials()
// awaits c2paSignerReady before it checks readiness, so the signer is
// always configured before dual export is attempted.
//
// THE KEY. The certificate below is a DEDICATED MARKING credential:
//   subject  O=ROCKYFILMS888 PTY LTD, CN=APEX PSI C2PA Marking
//   ECDSA P-256, self-signed, CA:FALSE, keyUsage=digitalSignature,
//   extendedKeyUsage=codeSigning+emailProtection, validity 3650 days
//   from 2026-12-17. (emailProtection is required, not decorative:
//   c2pa-rs's certificate profile rejects a codeSigning-only EKU as
//   "certificate missing required EKU" — proven in TEST-REPORT.md §D.)
// It exists for one purpose only — signing C2PA claims in files this
// tool marks — and is deliberately unrelated to every PSI ledger key:
// the ledger's Ed25519/ML-DSA keys never leave their custody route,
// and compromise or rotation of this marking key touches nothing but
// the marking credential. Because it is self-signed, third-party
// validators complete validation of our manifests but report the one
// certificate item that is a property of ANY self-signed chain:
// signingCredential.untrusted — the chain anchors in no trust store.
// A chained production certificate replaces this one by swapping the
// two constants below and re-issuing; no code changes.
//
// The private key is imported non-extractable (extractable: false):
// after import, no code — including this module — can read it back
// out of WebCrypto; it can only be used to sign.
// ═══════════════════════════════════════════════════════════════════════

import { configureC2paSigner, createWebCryptoSigner } from "@/lib/c2pa-genuine";

/** DER of the APEX PSI C2PA Marking certificate (single self-signed cert, leaf = root). */
const CERT_DER_B64 =
  "MIICAjCCAaegAwIBAgIUSPiKHFERoey1DAhH8slRB5u3yWQwCgYIKoZIzj0EAwIwQDEeMBwGA1UECgwVUk9DS1lGSUxNUzg4OCBQ" +
  "VFkgTFREMR4wHAYDVQQDDBVBUEVYIFBTSSBDMlBBIE1hcmtpbmcwHhcNMjYxMjE3MDMzOTM3WhcNMzYxMjE0MDMzOTM3WjBAMR4w" +
  "HAYDVQQKDBVST0NLWUZJTE1TODg4IFBUWSBMVEQxHjAcBgNVBAMMFUFQRVggUFNJIEMyUEEgTWFya2luZzBZMBMGByqGSM49AgEG" +
  "CCqGSM49AwEHA0IABFbBPyfICb/DzuqP7FuMSmVNlF4ytQUF3en9ri7HKQgcuWEzauan9Uq3E8Y+Vh33PibiBqyA8HjIkbYHxPdT" +
  "FxWjfzB9MAwGA1UdEwEB/wQCMAAwDgYDVR0PAQH/BAQDAgeAMB0GA1UdJQQWMBQGCCsGAQUFBwMDBggrBgEFBQcDBDAdBgNVHQ4E" +
  "FgQU9/pocRwgEG0sCKog3Zjk7eH0GRIwHwYDVR0jBBgwFoAU9/pocRwgEG0sCKog3Zjk7eH0GRIwCgYIKoZIzj0EAwIDSQAwRgIh" +
  "AP0iVnFD8WBt1Ils3ahSsWUDv/hLC09ksQMclEHpSxNHAiEAi17OwPU0dQWoocYcJuf4ASkGD+xSIy/pVz0StqXF72Y=";

/** PKCS#8 DER of the matching ECDSA P-256 private key. */
const KEY_PKCS8_B64 =
  "MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgQx+SXXCmcS4UvUF0Ib7o8y6kdWRCNMLe0/0yl4l2gxyhRANCAARW" +
  "wT8nyAm/w87qj+xbjEplTZReMrUFBd3p/a4uxykIHLlhM2rmp/VKtxPGPlYd9z4m4gasgPB4yJG2B8T3UxcV";

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function initC2paSignerOnce(): Promise<void> {
  try {
    const keyDer = base64ToBytes(KEY_PKCS8_B64);
    const key = await crypto.subtle.importKey(
      "pkcs8",
      keyDer.slice().buffer as ArrayBuffer,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["sign"]
    );
    configureC2paSigner(createWebCryptoSigner([base64ToBytes(CERT_DER_B64)], key));
  } catch {
    // No WebCrypto, or the embedded material failed to import: leave
    // the signer unconfigured. Sealing then proceeds PSI-only, exactly
    // as it did before activation — never a hard failure of the seal.
  }
}

/**
 * Resolves once the signer is configured (or once configuration has
 * failed soft, above). Awaited by the seal path before dual export.
 */
export const c2paSignerReady: Promise<void> = initC2paSignerOnce();

/** Explicit entry point for callers that prefer a function over the promise. */
export function initC2paSigner(): Promise<void> {
  return c2paSignerReady;
}
