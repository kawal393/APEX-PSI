// ═══════════════════════════════════════════════════════════════════════
// APEX PSI — Real OpenTimestamps + Bitcoin anchoring helpers
//
// No simulation. Every value returned here comes from a live third party:
//   • OpenTimestamps public calendars  → the raw .ots timestamp proof bytes
//   • mempool.space (Esplora REST API) → real Bitcoin tip height / txids
//
// Two rules hold this module together:
//
//   1. BINDING. A proof is only evidence for a digest if it actually carries
//      that digest. The proof we hold for draft-singh-psi-agent-02 does not
//      carry it, so nothing in this module will confirm it.
//   2. NO SELF-SUPPORTED CONFIRMATION. A height is a lookup hint. A
//      confirmation requires the chain itself: the message the proof's
//      own operations compute at the attestation node must equal the
//      merkle root of the block the attestation names — the check the
//      OpenTimestamps reference client performs.
//
// A proof is `pending` until a real Bitcoin block confirms it. It is NEVER
// reported as `confirmed` on the calendar's say-so alone.
// ═══════════════════════════════════════════════════════════════════════

export const OTS_CALENDARS = [
  "https://a.pool.opentimestamps.org",
  "https://b.pool.opentimestamps.org",
  "https://alice.btc.calendar.opentimestamps.org",
];

export const ESPLORA_ENDPOINTS = [
  "https://mempool.space/api",
  "https://blockstream.info/api",
];

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().replace(/^0x/i, "").replace(/^sha256:/i, "");
  if (!/^[0-9a-fA-F]+$/.test(clean) || clean.length % 2 !== 0) {
    throw new Error("Invalid hex digest");
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.substring(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

export async function sha256Hex(input: string | Uint8Array): Promise<string> {
  const data = typeof input === "string" ? new TextEncoder().encode(input) : input;
  const bytes = Uint8Array.from(data);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export interface OtsSubmission {
  ok: boolean;
  calendar_url?: string;
  ots_base64?: string;
  ots_bytes_length?: number;
  error?: string;
}

/**
 * Submit a 32-byte SHA-256 digest to the OpenTimestamps calendars and CAPTURE
 * the returned timestamp serialization. Earlier revisions discarded this body,
 * which is why proofs could not be downloaded or independently verified.
 */
export async function submitDigestToCalendars(digestHex: string): Promise<OtsSubmission> {
  const digest = hexToBytes(digestHex);
  if (digest.length !== 32) {
    return { ok: false, error: `Digest must be 32 bytes, got ${digest.length}` };
  }

  const errors: string[] = [];
  for (const base of OTS_CALENDARS) {
    try {
      const res = await fetch(`${base}/digest`, {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          Accept: "application/octet-stream",
        },
        body: Uint8Array.from(digest).buffer,
      });
      if (!res.ok) {
        errors.push(`${base} -> ${res.status} ${await res.text()}`);
        continue;
      }
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.length === 0) {
        errors.push(`${base} -> empty timestamp body`);
        continue;
      }
      return {
        ok: true,
        calendar_url: base,
        ots_base64: bytesToBase64(bytes),
        ots_bytes_length: bytes.length,
      };
    } catch (e) {
      errors.push(`${base} -> ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return { ok: false, error: errors.join(" | ") };
}

export interface BitcoinTip {
  height: number;
  hash: string;
  source: string;
}

/** Read the real Bitcoin chain tip. Throws if no explorer answers. */
export async function getBitcoinTip(): Promise<BitcoinTip> {
  const errors: string[] = [];
  for (const base of ESPLORA_ENDPOINTS) {
    try {
      const [hRes, hashRes] = await Promise.all([
        fetch(`${base}/blocks/tip/height`),
        fetch(`${base}/blocks/tip/hash`),
      ]);
      if (!hRes.ok || !hashRes.ok) {
        errors.push(`${base} -> ${hRes.status}/${hashRes.status}`);
        continue;
      }
      const height = Number((await hRes.text()).trim());
      const hash = (await hashRes.text()).trim();
      if (!Number.isFinite(height) || height <= 0) {
        errors.push(`${base} -> bad height`);
        continue;
      }
      return { height, hash, source: base };
    } catch (e) {
      errors.push(`${base} -> ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  throw new Error(`No Bitcoin explorer reachable: ${errors.join(" | ")}`);
}

export interface TxStatus {
  found: boolean;
  confirmed: boolean;
  block_height?: number;
  block_time?: number;
  explorer_url?: string;
  error?: string;
}

/** Look up a real Bitcoin transaction. `confirmed` only when a block contains it. */
export async function getTransactionStatus(txid: string): Promise<TxStatus> {
  if (!/^[0-9a-fA-F]{64}$/.test(txid)) {
    return { found: false, confirmed: false, error: "Invalid txid format" };
  }
  const errors: string[] = [];
  for (const base of ESPLORA_ENDPOINTS) {
    try {
      const res = await fetch(`${base}/tx/${txid}/status`);
      if (res.status === 404) {
        return { found: false, confirmed: false, error: "Transaction not found" };
      }
      if (!res.ok) {
        errors.push(`${base} -> ${res.status}`);
        continue;
      }
      const status = await res.json();
      return {
        found: true,
        confirmed: status.confirmed === true,
        block_height: status.block_height ?? undefined,
        block_time: status.block_time ?? undefined,
        explorer_url: `https://mempool.space/tx/${txid}`,
      };
    } catch (e) {
      errors.push(`${base} -> ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return { found: false, confirmed: false, error: errors.join(" | ") };
}

/**
 * The Bitcoin attestation inside an OpenTimestamps proof.
 *
 * The attestation is the 8-byte tag below, followed by a length-prefixed
 * payload. The payload holds ONLY a base-128 varint block height — that is
 * the whole of the BitcoinBlockHeaderAttestation format. There is no
 * transaction id in it: none is read from it and none is ever invented for
 * it. Confirmation compares the message the proof computes at this node
 * against the named block's merkle root (see verifyBitcoinAttestation).
 */
const BITCOIN_ATTESTATION_TAG = [0x05, 0x88, 0x96, 0x0d, 0x73, 0xd7, 0x19, 0x01];

const MIN_PLAUSIBLE_HEIGHT = 100000;
const MAX_PLAUSIBLE_HEIGHT = 1500000;

export interface BitcoinAttestation {
  /** Block height the calendar attested, or null when the proof names none. */
  height: number | null;
  /**
   * Always null. The Bitcoin attestation payload carries no transaction
   * id — the field remains only so older callers keep compiling, and it
   * must never be populated from the payload or anywhere else.
   */
  txid: string | null;
}

/**
 * Bitcoin CompactSize (the varint Bitcoin and OpenTimestamps both use):
 * one byte below 0xfd, then 2, 4 or 8 little-endian bytes. Reading this as a
 * 7-bit continuation scheme misreads every block: a 2,717-transaction block
 * reads as 167,805 and the walker derails on the first transaction.
 */
function readVarint(bytes: Uint8Array, offset: number): { value: number; next: number } | null {
  if (offset >= bytes.length) return null;
  const first = bytes[offset];
  if (first < 0xfd) return { value: first, next: offset + 1 };
  const width = first === 0xfd ? 2 : first === 0xfe ? 4 : 8;
  if (offset + 1 + width > bytes.length) return null;
  let value = 0;
  for (let i = 0; i < width; i++) value += bytes[offset + 1 + i] * Math.pow(2, 8 * i);
  if (!Number.isSafeInteger(value)) return null;
  return { value, next: offset + 1 + width };
}

/** Base-128 varint (7 bits per byte, least significant first). */
function readBase128Varint(bytes: Uint8Array, offset: number): { value: number; next: number } | null {
  let value = 0;
  let shift = 0;
  let p = offset;
  while (p < bytes.length) {
    const b = bytes[p++];
    value += (b & 0x7f) * Math.pow(2, shift);
    if ((b & 0x80) === 0) return { value, next: p };
    shift += 7;
    if (shift > 42) return null;
  }
  return null;
}

/**
 * The payload bytes that may follow an attestation tag.
 *
 * A calendar's proof length-prefixes the payload. A proof assembled by a
 * client may not. Both framings are offered to the reader, and the reader
 * accepts neither on faith: the height and the transaction id have to fall
 * out of the payload cleanly before anything is returned.
 */
function attestationPayloads(bytes: Uint8Array, at: number): Uint8Array[] {
  const out: Uint8Array[] = [];
  const len = readVarint(bytes, at);
  if (len && len.value > 0 && len.value <= 64 && len.next + len.value <= bytes.length) {
    out.push(bytes.slice(len.next, len.next + len.value));
  }
  out.push(bytes.slice(at, Math.min(at + 64, bytes.length)));
  return out;
}

/**
 * Read the Bitcoin attestation out of a proof.
 *
 * Only the height comes out. The height is a lookup hint: nothing is
 * confirmed by it until `verifyBitcoinAttestation` matches the proof's
 * attested message against that block's merkle root.
 */
export function readBitcoinAttestation(bytes: Uint8Array): BitcoinAttestation {
  const none: BitcoinAttestation = { height: null, txid: null };
  const tag = BITCOIN_ATTESTATION_TAG;
  for (let i = 0; i + tag.length <= bytes.length; i++) {
    let match = true;
    for (let j = 0; j < tag.length; j++) {
      if (bytes[i + j] !== tag[j]) {
        match = false;
        break;
      }
    }
    if (!match) continue;

    for (const payload of attestationPayloads(bytes, i + tag.length)) {
      const height = readBase128Varint(payload, 0);
      if (!height) continue;
      if (height.value < MIN_PLAUSIBLE_HEIGHT || height.value > MAX_PLAUSIBLE_HEIGHT) continue;
      return { height: height.value, txid: null };
    }
  }
  return none;
}

/** The attested block height, or null when the proof carries no attestation. */
export function extractBitcoinBlockHeight(otsBytes: Uint8Array): number | null {
  return readBitcoinAttestation(otsBytes).height;
}

const BITCOIN_ATTESTATION_TAG_HEX = "0588960d73d71901";

export interface AttestedMessage {
  /** The message value at the node carrying the Bitcoin attestation. */
  message: Uint8Array;
  /** The block height that attestation names. */
  height: number;
}

/**
 * Walk a timestamp serialization from its digest and return the message at
 * the node carrying the Bitcoin attestation, with the height it names.
 * Same op coverage as the pending-commitment walker below: SHA-256 /
 * append / prepend / fork — the ops the public calendars actually emit.
 */
export async function attestedMessage(
  tsBytes: Uint8Array,
  digestHex: string,
): Promise<AttestedMessage | null> {
  const timestamp = timestampSerialization(tsBytes, digestHex).timestamp;
  let found: AttestedMessage | null = null;

  const walk = async (msg: Uint8Array, start: number): Promise<number> => {
    let i = start;
    let current = msg;
    while (i < timestamp.length) {
      const tag = timestamp[i++];
      if (tag === 0xff) {
        i = await walk(current, i);
        continue;
      }
      if (tag === 0x00) {
        const attTag = toHex(timestamp.slice(i, i + 8));
        i += 8;
        const len = readBase128Varint(timestamp, i);
        if (!len) return timestamp.length;
        i = len.next;
        const payload = timestamp.slice(i, i + len.value);
        i += len.value;
        if (attTag === BITCOIN_ATTESTATION_TAG_HEX && !found) {
          const height = readBase128Varint(payload, 0);
          if (
            height &&
            height.value >= MIN_PLAUSIBLE_HEIGHT &&
            height.value <= MAX_PLAUSIBLE_HEIGHT
          ) {
            found = { message: current, height: height.value };
          }
        }
        return i; // An attestation terminates this branch, not its siblings.
      }
      if (tag === 0xf0 || tag === 0xf1) {
        const len = readBase128Varint(timestamp, i);
        if (!len) return timestamp.length;
        const arg = timestamp.slice(len.next, len.next + len.value);
        i = len.next + len.value;
        current = tag === 0xf0 ? concat(current, arg) : concat(arg, current);
        continue;
      }
      if (tag === 0x08) {
        current = await sha256Bytes(current);
        continue;
      }
      // Unknown / unsupported opcode — stop this branch honestly.
      return timestamp.length;
    }
    return i;
  };

  await walk(hexToBytes(digestHex), 0);
  return found;
}

export interface BitcoinAttestationCheck {
  confirmed: boolean;
  height?: number;
  block_hash?: string;
  source?: string;
  error?: string;
}

/** Reverse the byte order of a hex string (display order ↔ internal order). */
function reverseHexBytes(hex: string): string {
  const bytes = hexToBytes(hex);
  let out = "";
  for (let i = bytes.length - 1; i >= 0; i--) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

/**
 * Confirm a proof's Bitcoin attestation the way the OpenTimestamps
 * reference client does: compute the message at the attestation node and
 * compare it with the merkle root of the block the attestation names.
 * Both Esplora endpoints are asked; when both answer they must agree on
 * the block, or the proof is not confirmed. A txid is never fabricated —
 * OTS attestations do not carry one.
 */
export async function verifyBitcoinAttestation(
  tsBytes: Uint8Array,
  digestHex: string,
): Promise<BitcoinAttestationCheck> {
  let attested: AttestedMessage | null;
  try {
    attested = await attestedMessage(tsBytes, digestHex);
  } catch (e) {
    return { confirmed: false, error: e instanceof Error ? e.message : String(e) };
  }
  if (!attested) {
    return { confirmed: false, error: "No Bitcoin attestation in proof" };
  }
  const height = attested.height;
  const messageHex = toHex(attested.message);

  const errors: string[] = [];
  let agreedHash: string | null = null;
  let agreedSource: string | null = null;
  let disagreement = false;

  for (const base of ESPLORA_ENDPOINTS) {
    try {
      const hashRes = await fetch(`${base}/block-height/${height}`);
      if (!hashRes.ok) {
        errors.push(`${base} -> block-height ${hashRes.status}`);
        continue;
      }
      const blockHash = (await hashRes.text()).trim().toLowerCase();
      if (!/^[0-9a-f]{64}$/.test(blockHash)) {
        errors.push(`${base} -> bad block hash`);
        continue;
      }
      if (agreedHash !== null && agreedHash !== blockHash) {
        disagreement = true;
        errors.push(`${base} -> names a different block for height ${height}`);
        continue;
      }
      const blockRes = await fetch(`${base}/block/${blockHash}`);
      if (!blockRes.ok) {
        errors.push(`${base} -> block ${blockRes.status}`);
        continue;
      }
      const block = await blockRes.json();
      const merkleRoot = String(block?.merkle_root ?? "").toLowerCase();
      if (!/^[0-9a-f]{64}$/.test(merkleRoot)) {
        errors.push(`${base} -> block carries no merkle root`);
        continue;
      }
      if (reverseHexBytes(merkleRoot) !== messageHex) {
        return {
          confirmed: false,
          height,
          error: `${base} -> attested message does not match block ${height} merkle root`,
        };
      }
      agreedHash = blockHash;
      agreedSource = base;
    } catch (e) {
      errors.push(`${base} -> ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  if (disagreement) {
    return {
      confirmed: false,
      height,
      error: `Explorers disagree on block ${height}: ${errors.join(" | ")}`,
    };
  }
  if (agreedHash && agreedSource) {
    return { confirmed: true, height, block_hash: agreedHash, source: agreedSource };
  }
  return { confirmed: false, height, error: errors.join(" | ") || "No explorer answered" };
}

/**
 * True when the proof carries this digest.
 *
 * An OpenTimestamps proof is a chain that starts at the digest, so a proof
 * that does not contain the digest is not a proof of that digest. The search
 * is byte-aligned on purpose: a half-byte hit is a coincidence, not a
 * commitment. A hex search that is not aligned will happily "find" a
 * commitment that is not in the proof at all.
 */
export function proofCoversDigest(bytes: Uint8Array, digestHex: string): boolean {
  let digest: Uint8Array;
  try {
    digest = hexToBytes(digestHex);
  } catch {
    return false;
  }
  if (digest.length !== 32) return false;
  outer: for (let i = 0; i + digest.length <= bytes.length; i++) {
    for (let j = 0; j < digest.length; j++) {
      if (bytes[i + j] !== digest[j]) continue outer;
    }
    return true;
  }
  return false;
}

export interface AttestationCheck {
  confirmed: boolean;
  block_hash?: string;
  source?: string;
  error?: string;
}

/**
 * Confirm an attested transaction against the Bitcoin chain.
 *
 * Two independent facts are required from the same explorer: the transaction
 * reports itself confirmed IN THE NAMED BLOCK, and the block's own list of
 * transactions contains it. A status endpoint that says "confirmed" on its own
 * is not enough — that is the same endpoint that could be wrong.
 */
export async function verifyAttestedTransaction(
  height: number,
  txid: string,
): Promise<AttestationCheck> {
  if (!/^[0-9a-fA-F]{64}$/.test(txid)) {
    return { confirmed: false, error: "Invalid txid format" };
  }
  const errors: string[] = [];
  for (const base of ESPLORA_ENDPOINTS) {
    try {
      const [statusRes, hashRes] = await Promise.all([
        fetch(`${base}/tx/${txid}/status`),
        fetch(`${base}/block-height/${height}`),
      ]);
      if (!statusRes.ok) {
        errors.push(`${base} -> tx status ${statusRes.status}`);
        continue;
      }
      const status = await statusRes.json();
      if (status?.confirmed !== true) {
        errors.push(`${base} -> transaction not confirmed`);
        continue;
      }
      if (status.block_height !== height) {
        errors.push(`${base} -> confirmed in block ${status.block_height}, not ${height}`);
        continue;
      }
      if (!hashRes.ok) {
        errors.push(`${base} -> block-height ${hashRes.status}`);
        continue;
      }
      const blockHash = (await hashRes.text()).trim();
      const txidsRes = await fetch(`${base}/block/${blockHash}/txids`);
      if (!txidsRes.ok) {
        errors.push(`${base} -> block txids ${txidsRes.status}`);
        continue;
      }
      const txids = await txidsRes.json();
      if (
        !Array.isArray(txids) ||
        !txids.some((t: string) => String(t).toLowerCase() === txid.toLowerCase())
      ) {
        errors.push(`${base} -> transaction not listed in block ${height}`);
        continue;
      }
      return { confirmed: true, block_hash: blockHash, source: base };
    } catch (e) {
      errors.push(`${base} -> ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return { confirmed: false, error: errors.join(" | ") };
}


const OTS_MAGIC = new Uint8Array([0,79,112,101,110,84,105,109,101,115,116,97,109,112,115,0,0,80,114,111,111,102,0,191,137,226,232,132,232,146,148]);
const LEGACY_MAGIC = new TextEncoder().encode("\u0000OpenTimestamps\u0000");

/** Separate file framing from calendar operations, checking the filed digest. */
export function timestampSerialization(bytes: Uint8Array, digestHex?: string): { timestamp: Uint8Array; digest: Uint8Array | null } {
  const startsWith = (prefix: Uint8Array) => prefix.every((b, i) => bytes[i] === b);
  const standard = startsWith(OTS_MAGIC);
  const legacy = !standard && startsWith(LEGACY_MAGIC);
  if (!standard && !legacy) return { timestamp: bytes, digest: null };
  const offset = standard ? OTS_MAGIC.length : LEGACY_MAGIC.length;
  if (bytes.length <= offset + 34 || bytes[offset] !== (standard ? 1 : 0) || bytes[offset + 1] !== 8) {
    throw new Error("Invalid detached OpenTimestamps header");
  }
  const digest = bytes.slice(offset + 2, offset + 34);
  if (digestHex && toHex(digest) !== toHex(hexToBytes(digestHex))) {
    throw new Error("Detached proof digest does not match filed digest");
  }
  // Older downloads wrapped already-detached files; accept only matching layers.
  const nested = timestampSerialization(bytes.slice(offset + 34), toHex(digest));
  return { timestamp: nested.timestamp, digest };
}

/** Build one standard version-1 detached file; already-framed inputs are idempotent. */
export function buildDetachedProof(digestHex: string, tsBytes: Uint8Array): string {
  const digest = hexToBytes(digestHex);
  if (digest.length !== 32) throw new Error(`Digest must be 32 bytes, got ${digest.length}`);
  tsBytes = timestampSerialization(tsBytes, digestHex).timestamp;
  if (!tsBytes.length) throw new Error("Empty calendar timestamp");
  const header = OTS_MAGIC;
  const out = new Uint8Array(header.length + 2 + digest.length + tsBytes.length);
  let o = 0;
  out.set(header, o);
  o += header.length;
  out[o++] = 0x01; // version
  out[o++] = 0x08; // SHA-256
  out.set(digest, o);
  o += digest.length;
  out.set(tsBytes, o);
  return bytesToBase64(out);
}

export interface OtsUpgrade {
  ok: boolean;
  ots_base64?: string;
  bytes?: Uint8Array;
  error?: string;
}

const PENDING_ATTESTATION_TAG = "83dfe30d2ef90c8e";

async function sha256Bytes(data: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", Uint8Array.from(data)));
}

function concat(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

function toHex(b: Uint8Array): string {
  return Array.from(b).map((x) => x.toString(16).padStart(2, "0")).join("");
}

export interface PendingCommitment {
  calendar: string;
  commitment: string;
}

interface PendingBranch extends PendingCommitment { start: number; end: number }

/**
 * Walk an OTS timestamp serialization from its initial digest and collect every
 * pending calendar attestation with the commitment the calendar knows about.
 * Only SHA-256 / append / prepend / fork opcodes are handled — the ops the
 * public calendars actually emit.
 */
export async function collectPendingCommitments(
  digestHex: string,
  tsBytes: Uint8Array,
): Promise<PendingCommitment[]> {
  const timestamp = timestampSerialization(tsBytes, digestHex).timestamp;
  return (await collectPendingBranches(digestHex, timestamp)).map(({ calendar, commitment }) => ({ calendar, commitment }));
}

async function collectPendingBranches(digestHex: string, tsBytes: Uint8Array): Promise<PendingBranch[]> {
  const found: PendingBranch[] = [];
  const decoder = new TextDecoder();

  const walk = async (msg: Uint8Array, start: number): Promise<number> => {
    let i = start;
    let current = msg;
    while (i < tsBytes.length) {
      const opStart = i;
      const tag = tsBytes[i++];
      if (tag === 0xff) {
        i = await walk(current, i);
        continue;
      }
      if (tag === 0x00) {
        const attTag = toHex(tsBytes.slice(i, i + 8));
        i += 8;
        const len = readBase128Varint(tsBytes, i);
        if (!len) return tsBytes.length;
        i = len.next;
        const payload = tsBytes.slice(i, i + len.value);
        i += len.value;
        if (attTag === PENDING_ATTESTATION_TAG) {
          const url = readBase128Varint(payload, 0);
          if (url) {
            found.push({
              calendar: decoder.decode(payload.slice(url.next, url.next + url.value)),
              commitment: toHex(current),
              start: opStart,
              end: i,
            });
          }
        }
        return i; // An attestation terminates this branch, not its siblings.
      }
      if (tag === 0xf0 || tag === 0xf1) {
        const len = readBase128Varint(tsBytes, i);
        if (!len) return tsBytes.length;
        const arg = tsBytes.slice(len.next, len.next + len.value);
        i = len.next + len.value;
        current = tag === 0xf0 ? concat(current, arg) : concat(arg, current);
        continue;
      }
      if (tag === 0x08) {
        current = await sha256Bytes(current);
        continue;
      }
      // Unknown / unsupported opcode — stop this branch honestly.
      return tsBytes.length;
    }
    return i;
  };

  await walk(hexToBytes(digestHex), 0);
  return found;
}

/**
 * Ask a calendar to upgrade an existing timestamp to its Bitcoin attestation.
 * First tries the calendar upgrade endpoint with the raw bytes; if that is not
 * available it walks the stored timestamp and requests the upgraded timestamp
 * for each pending commitment the calendar issued.
 */
export async function upgradeTimestamp(
  calendarUrl: string,
  tsBytes: Uint8Array,
  digestHex?: string,
): Promise<OtsUpgrade> {
  const base = calendarUrl.replace(/\/$/, "");
  const errors: string[] = [];
  let framed: ReturnType<typeof timestampSerialization>;
  try {
    framed = timestampSerialization(tsBytes, digestHex);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
  const timestamp = framed.timestamp;
  const digest = digestHex ?? (framed.digest ? toHex(framed.digest) : undefined);
  const result = (raw: Uint8Array): OtsUpgrade => {
    const bytes = framed.digest ? base64ToBytes(buildDetachedProof(toHex(framed.digest), raw)) : raw;
    return { ok: true, bytes, ots_base64: bytesToBase64(bytes) };
  };
  try {
    const res = await fetch(`${base}/upgrade`, {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        Accept: "application/octet-stream",
      },
      body: Uint8Array.from(timestamp).buffer,
    });
    if (res.ok) {
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.length > 0) return result(timestampSerialization(bytes, digest).timestamp);
      errors.push(`${base}/upgrade -> empty body`);
    } else {
      errors.push(`${base}/upgrade -> ${res.status} ${(await res.text()).slice(0, 120)}`);
    }
  } catch (e) {
    errors.push(`${base}/upgrade -> ${e instanceof Error ? e.message : String(e)}`);
  }

  if (digest) {
    let pending: Awaited<ReturnType<typeof collectPendingBranches>> = [];
    try {
      pending = await collectPendingBranches(digest, timestamp);
    } catch (e) {
      errors.push(`walk -> ${e instanceof Error ? e.message : String(e)}`);
    }
    for (const p of pending) {
      const target = (p.calendar || base).replace(/\/$/, "");
      try {
        const res = await fetch(`${target}/timestamp/${p.commitment}`, {
          headers: { Accept: "application/octet-stream" },
        });
        if (!res.ok) {
          errors.push(`${target}/timestamp -> ${res.status} ${(await res.text()).slice(0, 120)}`);
          continue;
        }
        const bytes = new Uint8Array(await res.arrayBuffer());
        if (bytes.length === 0) {
          errors.push(`${target}/timestamp -> empty body`);
          continue;
        }
        // /timestamp returns a subtree starting at the pending commitment, not
        // the original digest. Preserve the original operations and siblings.
        const subtree = timestampSerialization(bytes, p.commitment).timestamp;
        return result(concat(concat(timestamp.slice(0, p.start), subtree), timestamp.slice(p.end)));
      } catch (e) {
        errors.push(`${target}/timestamp -> ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }

  return { ok: false, error: errors.join(" | ") };
}


export function base64ToBytes(b64: string): Uint8Array {
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
