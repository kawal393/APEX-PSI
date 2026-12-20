// Standard OpenTimestamps detached SHA-256 file: magic, version, hash op, digest, timestamp.
import { base64ToBytes, buildDetachedProof } from "../_shared/ots.ts";

export function detachedSubmission(digest: string, timestampBase64: string): string {
  if (!/^[a-f0-9]{64}$/.test(digest)) throw new Error('digest must be 64 lowercase hexadecimal characters');
  return buildDetachedProof(digest, base64ToBytes(timestampBase64));
}
