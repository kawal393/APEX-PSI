// Standard OpenTimestamps detached SHA-256 file: magic, version, hash op, digest, timestamp.
export function detachedSubmission(digest: string, timestampBase64: string): string {
  if (!/^[a-f0-9]{64}$/.test(digest)) throw new Error('digest must be 64 lowercase hexadecimal characters');
  const magic = [0,79,112,101,110,84,105,109,101,115,116,97,109,112,115,0,0,80,114,111,111,102,0,191,137,226,232,132,232,146,148];
  const timestamp = Uint8Array.from(atob(timestampBase64), c => c.charCodeAt(0));
  if (!timestamp.length) throw new Error('Empty calendar timestamp');
  const bytes = new Uint8Array(magic.length + 2 + 32 + timestamp.length);
  bytes.set(magic);
  bytes[magic.length] = 1;
  bytes[magic.length + 1] = 8;
  bytes.set(Uint8Array.from(digest.match(/../g)!, h => parseInt(h, 16)), magic.length + 2);
  bytes.set(timestamp, magic.length + 34);
  return btoa(Array.from(bytes, b => String.fromCharCode(b)).join(''));
}
