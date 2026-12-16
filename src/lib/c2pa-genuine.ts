// ═══════════════════════════════════════════════════════════════════════
// APEX PSI — GENUINE C2PA manifest store (EU Fix 3, 2026-12-16).
//
// The PSI in-band manifest (c2pa-inband.ts, PSI-INBAND-v1) is deliberately
// NOT C2PA: JCS-canonical JSON claims with Ed25519 + ML-DSA-65 signatures.
// Standard C2PA detectors (c2patool, Adobe Content Credentials Verify,
// the repo's own /verify-any reader) therefore find no valid manifest in
// a PSI-sealed file — the EU AI Office's first objection, and it is
// factually correct.
//
// This module adds a SECOND, genuine C2PA manifest store alongside the
// PSI box ("dual export"):
//
//   • a real JUMBF manifest store — assertion store, CBOR claim and a
//     COSE_Sign1 signature box, built with the repo's own deterministic
//     CBOR encoder (src/lib/cbor.ts);
//   • a c2pa.hash.data hard binding whose exclusions cover BOTH the
//     C2PA store itself and the PSI box, so a standard validator hashing
//     the final file recovers exactly the bytes this module hashed;
//   • an XMP packet carrying the IPTC DigitalSourceType, so the mark is
//     also visible to metadata readers that never parse C2PA.
//
// ── What is COMPLETE in this module ────────────────────────────────────
//   JUMBF store construction for JPEG (APP11, box instance 2 — the PSI
//   store uses instance 1) and PNG (caBX); CBOR claim + assertion store
//   with hashed-URI references; hash.data exclusions computed by a
//   two-pass fixpoint assembly; COSE_Sign1 construction (protected
//   headers with alg + x5chain); an ES256 signer on WebCrypto; a remote
//   signer client (POST the Sig_structure, receive the signature — the
//   same custody pattern as psi-pqc's pqc-sign edge function); a
//   callback signer for any other key custody; the XMP/IPTC writer.
//
// ── What is NOT in this module — the founder must supply it ───────────
//   1. AN X.509 CERTIFICATE CHAIN AND ITS PRIVATE KEY. C2PA claim
//      signatures are X.509-based; there is no certificate in this repo
//      and this module invents none. configureC2paSigner() must be
//      called with a real chain (DER, leaf first) plus a signing
//      implementation before buildDualExport() will run — until then it
//      throws C2paNotConfiguredError and the seal flow proceeds with the
//      PSI box only, exactly as today.
//   2. A signature algorithm C2PA accepts: ES256, Ed25519 or PS256.
//      The PSI hybrid identity (ML-DSA-65) is NOT a C2PA algorithm and
//      cannot sign this store; the C2PA key is a separate key.
//   3. Trust-list status. c2patool / Adobe Verify show full trust only
//      for chains rooted in the C2PA Trust List. A self-signed or
//      non-listed cert produces a cryptographically valid manifest that
//      tools display as an unknown/untrusted signer. Getting onto the
//      trust list is an external application, not code.
//   4. An RFC 3161 timestamp. This version embeds no sigTst timestamp
//      token; adding one needs a TSA endpoint in the signer path.
//      (Validators accept untimestamped manifests.)
//
// Byte-level conformance of the store layout is asserted ONLY by the
// acceptance tests in EU-FIX-PACKAGE.md (c2patool read + validation of
// a produced file), never by this header.
// ═══════════════════════════════════════════════════════════════════════

import { cborEncode } from "@/lib/cbor";

// The C2PA JUMBF content-type UUID (ISO 19566 / C2PA §JUMBF). Identical
// value to C2PA_UUID in c2pa-inband.ts — duplicated here so this module
// does not import its caller (c2pa-inband imports THIS module).
export const C2PA_BOX_UUID = new Uint8Array([
  0xd8, 0xfe, 0xc3, 0xd6, 0x1b, 0x0e, 0x48, 0x3c, 0x92, 0x97, 0x58, 0x28, 0x87, 0x7e, 0xc4, 0x81,
]);

/** APP11 box-instance number for the genuine store (PSI store uses 1). */
export const C2PA_APP11_INSTANCE = 2;

const enc = new TextEncoder();
const dec = new TextDecoder();

// ── byte helpers (mirrors of c2pa-inband.ts, kept local to avoid a cycle)
function concat(...parts: Uint8Array[]): Uint8Array {
  const len = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(len);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
function u32be(n: number): Uint8Array {
  return new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
}
function readU32be(b: Uint8Array, o: number) {
  return ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3];
}

async function sha256Bytes(bytes: Uint8Array): Promise<Uint8Array> {
  // Realm-safe copy before digest() — same guard as c2pa-inband.sha256Hex.
  const copy = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) copy[i] = bytes[i] & 255;
  return new Uint8Array(await crypto.subtle.digest("SHA-256", copy));
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// ── signer ─────────────────────────────────────────────────────────────
export type C2paAlg = "es256" | "ed25519" | "ps256";

/** COSE algorithm identifiers (IANA COSE Algorithms registry). */
export const COSE_ALG: Record<C2paAlg, number> = { es256: -7, ed25519: -8, ps256: -37 };

export interface C2paSigner {
  alg: C2paAlg;
  /** DER-encoded X.509 certificate chain, leaf first. */
  certChainDer: Uint8Array[];
  /**
   * Sign the COSE Sig_structure bytes for the claim and return the raw
   * signature (ES256: IEEE P1363 r‖s, as WebCrypto returns; Ed25519: the
   * 64-byte signature; PS256: the RSA-PSS signature).
   */
  sign(sigStructure: Uint8Array): Promise<Uint8Array>;
}

export class C2paNotConfiguredError extends Error {
  constructor() {
    super(
      "Genuine C2PA export is not configured: no X.509 signer has been supplied. " +
      "See the header of c2pa-genuine.ts — a certificate chain and a C2PA-algorithm key are external inputs."
    );
    this.name = "C2paNotConfiguredError";
  }
}

let configuredSigner: C2paSigner | null = null;

/** Supply the C2PA signer (certificate chain + key access). Founder input. */
export function configureC2paSigner(signer: C2paSigner | null): void {
  configuredSigner = signer;
}

export function isC2paReady(): boolean {
  return configuredSigner !== null;
}

/** ES256 signer backed by a WebCrypto ECDSA P-256 key. */
export function createWebCryptoSigner(
  certChainDer: Uint8Array[],
  key: CryptoKey
): C2paSigner {
  return {
    alg: "es256",
    certChainDer,
    async sign(sigStructure: Uint8Array): Promise<Uint8Array> {
      const sig = await crypto.subtle.sign(
        { name: "ECDSA", hash: "SHA-256" },
        key,
        sigStructure.slice().buffer as ArrayBuffer
      );
      // WebCrypto returns ECDSA signatures in IEEE P1363 (r‖s) form,
      // which is exactly the form COSE_Sign1 carries for ES256.
      return new Uint8Array(sig);
    },
  };
}

/**
 * Remote signer: POSTs the Sig_structure to an endpoint that holds the
 * key (the custody pattern psi-pqc.ts already uses for the institutional
 * hybrid signer) and returns { signature: base64 }. The endpoint must
 * also be the source of truth for the cert chain it signs under; the
 * chain passed here is embedded in x5chain and MUST match that key.
 */
export function createRemoteSigner(
  endpoint: string,
  alg: C2paAlg,
  certChainDer: Uint8Array[],
  headers: Record<string, string> = {}
): C2paSigner {
  return {
    alg,
    certChainDer,
    async sign(sigStructure: Uint8Array): Promise<Uint8Array> {
      const body = {
        alg,
        sig_structure: btoa(String.fromCharCode(...sigStructure)),
      };
      const r = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error(`C2PA remote signer failed: HTTP ${r.status}`);
      const j = (await r.json()) as { signature: string };
      const bin = atob(j.signature);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    },
  };
}

/** Callback signer — plug in HSM, @noble, or platform key custody. */
export function createCallbackSigner(
  alg: C2paAlg,
  certChainDer: Uint8Array[],
  sign: (sigStructure: Uint8Array) => Promise<Uint8Array>
): C2paSigner {
  return { alg, certChainDer, sign };
}

// ── JUMBF construction ─────────────────────────────────────────────────
// c2patool (and C2PA validators generally) discover JUMBF boxes by the
// jumd TYPE UUID, not by label — each box kind carries its own type
// UUID. The first four bytes are the ASCII type code; the remaining
// twelve are the fixed JUMBF suffix 00110010800000aa00389b71. Values
// measured from c2patool 0.27.23's bundled sample
// (tools/c2patool/sample/C.jpg), which c2patool validates with exit 0
// — see AMENDMENT-REPORT.md. (C2PA_BOX_UUID above remains the PSI
// store's UUID, kept for parity with c2pa-inband.ts; it is NOT a valid
// discovery UUID for any box in this store.)
export type JumbfBoxType =
  | "store"
  | "manifest"
  | "assertionStore"
  | "claim"
  | "signature"
  | "cbor"
  | "json";

const JUMBF_TYPE_UUIDS: Record<JumbfBoxType, Uint8Array> = {
  store: new Uint8Array([0x63, 0x32, 0x70, 0x61, 0x00, 0x11, 0x00, 0x10, 0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71]), // "c2pa"
  manifest: new Uint8Array([0x63, 0x32, 0x6d, 0x61, 0x00, 0x11, 0x00, 0x10, 0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71]), // "c2ma"
  assertionStore: new Uint8Array([0x63, 0x32, 0x61, 0x73, 0x00, 0x11, 0x00, 0x10, 0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71]), // "c2as"
  claim: new Uint8Array([0x63, 0x32, 0x63, 0x6c, 0x00, 0x11, 0x00, 0x10, 0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71]), // "c2cl"
  signature: new Uint8Array([0x63, 0x32, 0x63, 0x73, 0x00, 0x11, 0x00, 0x10, 0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71]), // "c2cs"
  cbor: new Uint8Array([0x63, 0x62, 0x6f, 0x72, 0x00, 0x11, 0x00, 0x10, 0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71]), // "cbor"
  json: new Uint8Array([0x6a, 0x73, 0x6f, 0x6e, 0x00, 0x11, 0x00, 0x10, 0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71]), // "json"
};

function jumd(type: JumbfBoxType, label: string): Uint8Array {
  // jumd layout: type "jumd", the per-type UUID for this box kind,
  // toggles 0x03 (label present), NUL-terminated label.
  const body = concat(enc.encode("jumd"), JUMBF_TYPE_UUIDS[type], new Uint8Array([0x03]), enc.encode(label + "\0"));
  return concat(u32be(4 + body.length), body);
}

// Payload content box. The box TYPE names the payload encoding —
// "cbor" for CBOR payloads, "json" for JSON payloads — matching the
// reference structure c2patool validates (AMENDMENT-REPORT.md, second
// run): the reference carries its claim, signature and assertion
// payloads in "cbor" boxes and its JSON payload in a "json" box. A
// generic "bidb" box is rejected by c2patool ("Error: claim cbor box
// not valid") even when the store around it is discovered.
export type PayloadBoxType = "cbor" | "json";

function contentBox(data: Uint8Array, boxType: PayloadBoxType): Uint8Array {
  return concat(u32be(8 + data.length), enc.encode(boxType), data);
}

/** A JUMBF superbox whose single content box holds `data`, the content
 * box typed for the payload's encoding. Every payload this writer
 * emits today — both assertions, the claim, the COSE signature — is
 * CBOR, so every call site passes "cbor". */
function jumbfLeafBox(type: JumbfBoxType, label: string, data: Uint8Array, payloadType: PayloadBoxType): Uint8Array {
  const inner = concat(jumd(type, label), contentBox(data, payloadType));
  return concat(u32be(8 + inner.length), enc.encode("jumb"), inner);
}

/** A JUMBF superbox wrapping already-built child boxes. */
function jumbfSuperbox(type: JumbfBoxType, label: string, children: Uint8Array[]): Uint8Array {
  const inner = concat(jumd(type, label), ...children);
  return concat(u32be(8 + inner.length), enc.encode("jumb"), inner);
}

// ── container writers (JPEG APP11 / PNG caBX) ──────────────────────────
const APP11_MAX = 65000;

function jpegApp11Segments(store: Uint8Array, instance: number): Uint8Array[] {
  const segments: Uint8Array[] = [];
  let seq = 1;
  for (let off = 0; off < store.length; off += APP11_MAX) {
    const chunk = store.subarray(off, Math.min(off + APP11_MAX, store.length));
    const payload = concat(
      enc.encode("JP"),
      new Uint8Array([(instance >> 8) & 255, instance & 255]),
      u32be(seq++),
      chunk
    );
    const segLen = payload.length + 2;
    segments.push(
      concat(new Uint8Array([0xff, 0xeb]), new Uint8Array([(segLen >> 8) & 255, segLen & 255]), payload)
    );
  }
  return segments;
}

function embedStoreJpeg(src: Uint8Array, store: Uint8Array, instance: number): Uint8Array {
  if (!(src[0] === 0xff && src[1] === 0xd8)) throw new Error("Not a JPEG");
  return concat(src.subarray(0, 2), ...jpegApp11Segments(store, instance), src.subarray(2));
}

const PNG_SIG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

interface PngChunk { type: string; start: number; end: number; data: Uint8Array }
function pngChunks(src: Uint8Array): PngChunk[] {
  const chunks: PngChunk[] = [];
  let i = 8;
  while (i + 8 <= src.length) {
    const len = readU32be(src, i);
    const type = dec.decode(src.subarray(i + 4, i + 8));
    const end = i + 12 + len;
    if (end > src.length) break;
    chunks.push({ type, start: i, end, data: src.subarray(i + 8, i + 8 + len) });
    i = end;
    if (type === "IEND") break;
  }
  return chunks;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const body = concat(enc.encode(type), data);
  return concat(u32be(data.length), body, u32be(crc32(body)));
}

function embedStorePng(src: Uint8Array, store: Uint8Array): Uint8Array {
  if (!PNG_SIG.every((v, i) => src[i] === v)) throw new Error("Not a PNG");
  const chunks = pngChunks(src);
  const iend = chunks.find((c) => c.type === "IEND");
  const insertAt = iend ? iend.start : src.length;
  return concat(src.subarray(0, insertAt), pngChunk("caBX", store), src.subarray(insertAt));
}

// ── exclusion range finders ────────────────────────────────────────────
export interface ByteRange { offset: number; length: number }

/** Byte ranges of every JPEG APP11 segment carrying `instance`. */
export function findJpegApp11Ranges(bytes: Uint8Array, instance: number): ByteRange[] {
  const ranges: ByteRange[] = [];
  if (!(bytes[0] === 0xff && bytes[1] === 0xd8)) return ranges;
  let i = 2;
  while (i + 4 <= bytes.length) {
    if (bytes[i] !== 0xff) { i++; continue; }
    const marker = bytes[i + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
    if (marker === 0xda || marker === 0xd9) break;
    const len = (bytes[i + 2] << 8) + bytes[i + 3];
    if (len < 2) break;
    if (marker === 0xeb) {
      const p = i + 4; // payload start: "JP" | instance(2) | seq(4) | data
      if (bytes[p] === 0x4a && bytes[p + 1] === 0x50) {
        const inst = (bytes[p + 2] << 8) + bytes[p + 3];
        if (inst === instance) ranges.push({ offset: i, length: 2 + len });
      }
    }
    i += 2 + len;
  }
  return ranges;
}

/**
 * Byte ranges of PNG caBX chunks whose data matches `kind`:
 *  "psi"  — data begins with the PSI box magic (written by c2pa-inband)
 *  "c2pa" — data begins with a JUMBF superbox header (this module)
 */
export function findPngCaBxRanges(bytes: Uint8Array, kind: "psi" | "c2pa"): ByteRange[] {
  const ranges: ByteRange[] = [];
  if (!PNG_SIG.every((v, i) => bytes[i] === v)) return ranges;
  for (const c of pngChunks(bytes)) {
    if (c.type !== "caBX") continue;
    const isJumb = c.data.length > 8 && dec.decode(c.data.subarray(4, 8)) === "jumb";
    const isPsi = dec.decode(c.data.subarray(0, 15)) === "APEXPSI-C2PA-V1";
    if ((kind === "c2pa" && isJumb) || (kind === "psi" && isPsi))
      ranges.push({ offset: c.start, length: c.end - c.start });
  }
  return ranges;
}

async function hashWithExclusions(bytes: Uint8Array, ranges: ByteRange[]): Promise<Uint8Array> {
  const sorted = [...ranges].sort((a, b) => a.offset - b.offset);
  const parts: Uint8Array[] = [];
  let cursor = 0;
  for (const r of sorted) {
    if (r.offset > cursor) parts.push(bytes.subarray(cursor, r.offset));
    cursor = Math.max(cursor, r.offset + r.length);
  }
  if (cursor < bytes.length) parts.push(bytes.subarray(cursor));
  return sha256Bytes(concat(...parts));
}

// ── XMP / IPTC DigitalSourceType ───────────────────────────────────────
/**
 * Minimal XMP packet carrying the IPTC DigitalSourceType — the same URI
 * the PSI claim declares in its c2pa.actions assertion, here in the
 * place generic metadata readers actually look.
 */
export function buildXmpPacket(digitalSourceTypeUri: string): string {
  return (
    `<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="APEX PSI">` +
    `<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">` +
    `<rdf:Description rdf:about="" ` +
    `xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/">` +
    `<Iptc4xmpExt:DigitalSourceType>${digitalSourceTypeUri}</Iptc4xmpExt:DigitalSourceType>` +
    `</rdf:Description></rdf:RDF></x:xmpmeta>`
  );
}

const XMP_APP1_HEADER = enc.encode("http://ns.adobe.com/xap/1.0/\0");

function embedXmpJpeg(src: Uint8Array, packet: string): Uint8Array {
  if (!(src[0] === 0xff && src[1] === 0xd8)) throw new Error("Not a JPEG");
  const payload = concat(XMP_APP1_HEADER, enc.encode(packet));
  const segLen = payload.length + 2;
  const seg = concat(
    new Uint8Array([0xff, 0xe1]),
    new Uint8Array([(segLen >> 8) & 255, segLen & 255]),
    payload
  );
  return concat(src.subarray(0, 2), seg, src.subarray(2));
}

function embedXmpPng(src: Uint8Array, packet: string): Uint8Array {
  if (!PNG_SIG.every((v, i) => src[i] === v)) throw new Error("Not a PNG");
  // iTXt: keyword \0 compression-flag(0) compression-method(0) lang \0 translated \0 text
  const data = concat(
    enc.encode("XML:com.adobe.xmp"),
    new Uint8Array([0, 0, 0, 0, 0]),
    enc.encode(packet)
  );
  const chunk = pngChunk("iTXt", data);
  const chunks = pngChunks(src);
  const idat = chunks.find((c) => c.type === "IDAT");
  const iend = chunks.find((c) => c.type === "IEND");
  const insertAt = idat ? idat.start : iend ? iend.start : src.length;
  return concat(src.subarray(0, insertAt), chunk, src.subarray(insertAt));
}

export function embedXmp(bytes: Uint8Array, container: "jpeg" | "png", digitalSourceTypeUri: string): Uint8Array {
  const packet = buildXmpPacket(digitalSourceTypeUri);
  return container === "jpeg" ? embedXmpJpeg(bytes, packet) : embedXmpPng(bytes, packet);
}

// ── assertions, claim, COSE ────────────────────────────────────────────
export interface DualExportOptions {
  /** IPTC DigitalSourceType URI (reuse DIGITAL_SOURCE_TYPES from c2pa-inband). */
  digitalSourceType: string;
  /** The asset's file name — carried in the claim as "dc:title" (required by c2pa-rs). */
  title: string;
  /** The asset's media type, e.g. "image/jpeg" — carried in the claim as "dc:format" (required by c2pa-rs). */
  format: string;
  /** claim_generator string, e.g. "APEX-PSI/1.0 (apex-pramaan)". */
  generator: string;
  /** ISO timestamp for the c2pa.created action. */
  when: string;
  /** Defaults to the configured signer; throws C2paNotConfiguredError if none. */
  signer?: C2paSigner;
}

export interface DualExportResult {
  /** Final asset bytes: input + XMP + genuine C2PA store. */
  bytes: Uint8Array;
  /** The manifest instance ID (also its JUMBF label). */
  manifestInstanceId: string;
  /** SHA-256 hard binding the store carries (hex). */
  assetHashHex: string;
}

interface BuiltAssertion {
  label: string; // full assertion label, e.g. "c2pa.actions"
  box: Uint8Array; // the assertion JUMBF box inside the store
  ref: Map<string, unknown>; // hashed-URI reference for the claim
}

async function buildAssertion(
  manifestId: string,
  label: string,
  cborValue: unknown
): Promise<BuiltAssertion> {
  const data = cborEncode(cborValue);
  // Per the C2PA spec the assertion box's jumd label is the assertion
  // label itself ("c2pa.actions"); "c2pa.assertions" appears only in
  // the hashed-URI URL path below, never in a box label.
  const box = jumbfLeafBox("cbor", label, data, "cbor");
  // The claim's hashed-URI reference hash uses the CURRENT c2pa-rs
  // scheme (Claim::calc_assertion_box_hash): sha256 over the assertion
  // superbox's PAYLOAD — the description box + content box exactly as
  // emitted, i.e. the box bytes minus its 8-byte length+type header.
  // Hashing the bare CBOR payload instead is the pre-1.0 legacy scheme:
  // c2pa-rs's reader tests for exactly that equality
  // (Store::is_old_assertion) and rejects the whole store with
  // "Error: Prerelease claim found". Verified byte-for-byte against
  // c2patool's reference sample (all four recorded assertion hashes
  // reproduce under this construction, none under the legacy one) —
  // see AMENDMENT-REPORT.md, fifth run.
  const hash = await sha256Bytes(box.subarray(8));
  const ref = new Map<string, unknown>([
    ["url", `self#jumbf=/c2pa/${manifestId}/c2pa.assertions/${label}`],
    ["hash", hash],
    ["alg", "sha256"],
  ]);
  return { label, box, ref };
}

function actionsAssertion(opts: DualExportOptions): Map<string, unknown> {
  const action = new Map<string, unknown>([
    ["action", "c2pa.created"],
    ["when", opts.when],
    ["digitalSourceType", opts.digitalSourceType],
    ["softwareAgent", opts.generator],
  ]);
  return new Map<string, unknown>([["actions", [action]]]);
}

function hashDataAssertion(hash: Uint8Array, ranges: ByteRange[]): Map<string, unknown> {
  // The exclusions must be FLAT {start, length} entries — one per
  // excluded range, start = the range's offset. c2pa-rs's DataHash
  // deserialization requires a `start` field on each exclusion; the
  // legacy shape this writer previously emitted (a single exclusion
  // carrying a `subset` of {offset, length} entries plus
  // `version: "1"`) is rejected with "missing field `start`" after
  // the claim signature has validated, before the asset data hash
  // is verified. The reference file's exclusions are flat
  // ([{start: 20, length: 51179}]). See AMENDMENT-REPORT.md,
  // sixth run.
  //
  // The assertion must also carry `name` and `pad`, in the
  // reference's form and key order (exclusions, name, alg, hash,
  // pad): with the flat exclusions in place, c2pa-rs's decode
  // proceeded past `start` and failed with "missing field `pad`" —
  // DataHash requires the field. The reference carries
  // name "jumbf manifest" and a pad of nine zero bytes; both are
  // emitted exactly so. See AMENDMENT-REPORT.md, seventh run.
  const exclusions = ranges.map(
    (r) => new Map<string, unknown>([["start", r.offset], ["length", r.length]])
  );
  return new Map<string, unknown>([
    ["exclusions", exclusions],
    ["name", "jumbf manifest"],
    ["alg", "sha256"],
    ["hash", hash],
    ["pad", new Uint8Array(9)],
  ]);
}

async function buildStore(
  manifestId: string,
  opts: DualExportOptions,
  hashAssertion: BuiltAssertion,
  signer: C2paSigner
): Promise<Uint8Array> {
  const actions = await buildAssertion(manifestId, "c2pa.actions", actionsAssertion(opts));
  const assertionStore = jumbfSuperbox("assertionStore", "c2pa.assertions", [actions.box, hashAssertion.box]);

  const claim = new Map<string, unknown>([
    ["dc:title", opts.title],
    ["dc:format", opts.format],
    ["claim_generator", opts.generator],
    ["instanceID", manifestId],
    ["signature", `self#jumbf=/c2pa/${manifestId}/c2pa.signature`],
    ["assertions", [actions.ref, hashAssertion.ref]],
    ["alg", "sha256"],
  ]);
  const claimBytes = cborEncode(claim);
  const claimBox = jumbfLeafBox("claim", "c2pa.claim", claimBytes, "cbor");

  // COSE_Sign1 with detached payload: the claim lives in its own box;
  // the Sig_structure is built over the claim bytes.
  const protectedBytes = cborEncode(
    new Map<number, unknown>([
      [1, COSE_ALG[signer.alg]],
      [33, signer.certChainDer.length === 1 ? signer.certChainDer[0] : signer.certChainDer],
    ])
  );
  const sigStructure = cborEncode(["Signature1", protectedBytes, new Uint8Array(0), claimBytes]);
  const signature = await signer.sign(sigStructure);
  // The STORED COSE_Sign1 must be CBOR-tagged: c2pa-rs deserializes a
  // tagged COSE_Sign1 (CBOR tag 18), so the stored bytes are 0xd2
  // followed by the 4-element array (d2 84 …), exactly as the
  // reference file carries them. Storing the bare array (84 …) makes
  // parse_cose_sign1 fail with "got array, expected tag", no signing
  // time can be established, and c2patool exits with "could not
  // generate a trusted time stamp". Only the stored serialization is
  // prefixed — the Sig_structure signed above is built from the
  // untagged components and does not change. See AMENDMENT-REPORT.md,
  // fifth run.
  const coseBody = cborEncode([protectedBytes, new Map<string, unknown>(), null, signature]);
  const cose = new Uint8Array(coseBody.length + 1);
  cose[0] = 0xd2; // CBOR tag 18 — COSE_Sign1
  cose.set(coseBody, 1);
  const signatureBox = jumbfLeafBox("signature", "c2pa.signature", cose, "cbor");

  const manifest = jumbfSuperbox("manifest", manifestId, [assertionStore, claimBox, signatureBox]);
  // The manifest STORE is an outer superbox whose jumd label is "c2pa",
  // containing the manifest superbox(es) — that outer box is what
  // standard readers (c2patool et al.) scan for; without it they report
  // "No claim found" even when a manifest is present.
  return jumbfSuperbox("store", "c2pa", [manifest]);
}

// ── orchestration ──────────────────────────────────────────────────────
/**
 * Add the genuine C2PA store + XMP DigitalSourceType to an image that
 * ALREADY carries its PSI box (the seal flow embeds PSI first, then
 * calls this — so the C2PA hard binding can exclude both stores and a
 * standard validator recovers exactly the pre-PSI-box bytes, which are
 * also what the PSI hard binding binds).
 *
 * JPEG and PNG only — the formats the EU objections concern.
 *
 * Throws C2paNotConfiguredError when no signer is available; callers
 * treat that as "dual export not yet enabled" and ship the PSI-only
 * file, never a half-built store.
 */
export async function buildDualExport(
  assetWithPsiBox: Uint8Array,
  container: "jpeg" | "png",
  opts: DualExportOptions
): Promise<DualExportResult> {
  const signer = opts.signer ?? configuredSigner;
  if (!signer) throw new C2paNotConfiguredError();

  const manifestId = `urn:c2pa:${crypto.randomUUID()}`;

  // 1. XMP first: it is part of the hashed asset (not excluded), so it
  //    must be in place before any range is measured.
  const withXmp = embedXmp(assetWithPsiBox, container, opts.digitalSourceType);

  // 2. Locate the PSI box in the XMP-shifted bytes — its ranges are
  //    excluded from the C2PA hard binding alongside the store's own.
  const psiRanges =
    container === "jpeg"
      ? findJpegApp11Ranges(withXmp, 1)
      : findPngCaBxRanges(withXmp, "psi");

  // 3. Fixpoint assembly. The hash.data assertion contains the store's
  //    own ranges, which exist only once the store is embedded; iterate
  //    embed → measure → rebuild until the ranges used are the ranges
  //    measured. Byte lengths are stable across passes (the hash is a
  //    fixed 32-byte string; range integers keep their magnitude class),
  //    so this converges — and it refuses to return if it does not.
  let exclusions: ByteRange[] = psiRanges;
  let hash: Uint8Array = new Uint8Array(32);
  for (let pass = 0; pass < 5; pass++) {
    const hashAssertion = await buildAssertion(
      manifestId,
      "c2pa.hash.data",
      hashDataAssertion(hash, exclusions)
    );
    const store = await buildStore(manifestId, opts, hashAssertion, signer);
    const assembled =
      container === "jpeg"
        ? embedStoreJpeg(withXmp, store, C2PA_APP11_INSTANCE)
        : embedStorePng(withXmp, store);
    const storeRanges =
      container === "jpeg"
        ? findJpegApp11Ranges(assembled, C2PA_APP11_INSTANCE)
        : findPngCaBxRanges(assembled, "c2pa");
    const allRanges = [...psiRanges, ...storeRanges];
    const realHash = await hashWithExclusions(assembled, allRanges);
    const sameRanges =
      allRanges.length === exclusions.length &&
      allRanges.every(
        (r, i) => r.offset === exclusions[i].offset && r.length === exclusions[i].length
      );
    const sameHash = realHash.every((b, i) => b === hash[i]);
    if (sameRanges && sameHash) {
      return {
        bytes: assembled,
        manifestInstanceId: manifestId,
        assetHashHex: Array.from(realHash).map((b) => b.toString(16).padStart(2, "0")).join(""),
      };
    }
    exclusions = allRanges;
    hash = realHash;
  }
  throw new Error("C2PA store assembly did not converge after 5 passes — refusing to emit an unverifiable store");
}
