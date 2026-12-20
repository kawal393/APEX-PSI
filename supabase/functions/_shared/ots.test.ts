import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { webcrypto } from "node:crypto";
import { base64ToBytes, buildDetachedProof, bytesToBase64, collectPendingCommitments, timestampSerialization, upgradeTimestamp } from "./ots";
import { detachedSubmission } from "../blockchain-anchor/submission";

const digest = "11".repeat(32);
const calendar = "https://a.pool.opentimestamps.org";
const url = new TextEncoder().encode(calendar);
const pending = new Uint8Array([0, 0x83, 0xdf, 0xe3, 0x0d, 0x2e, 0xf9, 0x0c, 0x8e, url.length + 1, url.length, ...url]);
const prefix = new Uint8Array([0xf0, 2, 2, 3, 8]);
const raw = new Uint8Array([...prefix, ...pending]);
const detached = base64ToBytes(detachedSubmission(digest, bytesToBase64(raw)));
const attestation = new Uint8Array([0, 5, 0x88, 0x96, 0x0d, 0x73, 0xd7, 0x19, 1, 3, 0xb0, 0xbf, 0x3b]);
const legacy = (ts: Uint8Array) => new Uint8Array([...new TextEncoder().encode("\0OpenTimestamps\0"), 0, 8, ...Buffer.from(digest, "hex"), ...ts]);

beforeEach(() => vi.stubGlobal("crypto", webcrypto));
afterEach(() => vi.unstubAllGlobals());

describe("OpenTimestamps framing compatibility", () => {
  it("downloads exactly one standard header with unchanged digest and calendar operations", () => {
    const download = base64ToBytes(buildDetachedProof(digest, detached));
    expect(download).toEqual(detached);
    expect([...download.slice(31, 33)]).toEqual([1, 8]);
    expect(Buffer.from(download.slice(33, 65)).toString("hex")).toBe(digest);
    expect(download.slice(65)).toEqual(raw);
  });

  it("wraps old raw calendar rows in the same standard detached format", () => {
    expect(base64ToBytes(buildDetachedProof(digest, raw))).toEqual(detached);
  });

  it("normalizes old short-header and double-header downloads without altering operations", () => {
    expect(base64ToBytes(buildDetachedProof(digest, legacy(raw)))).toEqual(detached);
    expect(base64ToBytes(buildDetachedProof(digest, legacy(detached)))).toEqual(detached);
  });

  it("rejects a mismatched filed digest rather than relabeling a detached proof", async () => {
    expect(() => buildDetachedProof("22".repeat(32), detached)).toThrow("digest");
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect((await upgradeTimestamp(calendar, detached, "22".repeat(32))).ok).toBe(false);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects malformed detached versions and truncated files", () => {
    const bad = detached.slice();
    bad[31] = 2;
    expect(() => buildDetachedProof(digest, bad)).toThrow("header");
    expect(() => buildDetachedProof(digest, detached.slice(0, 65))).toThrow("header");
  });

  it("finds the same pending commitment in raw, detached and legacy rows", async () => {
    const expected = await collectPendingCommitments(digest, raw);
    expect(expected).toHaveLength(1);
    const hash = await crypto.subtle.digest("SHA-256", new Uint8Array([...Buffer.from(digest, "hex"), 2, 3]));
    expect(expected[0]).toEqual({ calendar, commitment: Buffer.from(hash).toString("hex") });
    expect(await collectPendingCommitments(digest, detached)).toEqual(expected);
    expect(await collectPendingCommitments(digest, legacy(raw))).toEqual(expected);
  });
});

describe("OpenTimestamps upgrade transport and operation preservation", () => {
  it("posts only timestamp operations to /upgrade and returns a digest-bound file", async () => {
    const upgraded = new Uint8Array([...prefix, ...attestation]);
    const fetcher = vi.fn().mockResolvedValue(new Response(upgraded));
    vi.stubGlobal("fetch", fetcher);
    const result = await upgradeTimestamp(calendar, detached, digest);
    expect(fetcher.mock.calls[0][0]).toBe(`${calendar}/upgrade`);
    expect(new Uint8Array(fetcher.mock.calls[0][1].body)).toEqual(raw);
    expect(result.ok).toBe(true);
    expect(result.bytes).toEqual(base64ToBytes(buildDetachedProof(digest, upgraded)));
  });

  it("requests the pending commitment and grafts its upgraded subtree onto the original operations", async () => {
    const [{ commitment }] = await collectPendingCommitments(digest, raw);
    const fetcher = vi.fn().mockResolvedValueOnce(new Response("unsupported", { status: 404 }))
      .mockResolvedValueOnce(new Response(attestation));
    vi.stubGlobal("fetch", fetcher);
    const result = await upgradeTimestamp(calendar, detached, digest);
    expect(fetcher.mock.calls[1][0]).toBe(`${calendar}/timestamp/${commitment}`);
    expect(result.ok).toBe(true);
    expect(timestampSerialization(result.bytes!, digest).timestamp).toEqual(new Uint8Array([...prefix, ...attestation]));
  });

  it("preserves sibling branches while upgrading a pending attestation", async () => {
    const fork = new Uint8Array([0xff, ...pending, ...prefix, ...pending]);
    const file = base64ToBytes(buildDetachedProof(digest, fork));
    expect(await collectPendingCommitments(digest, file)).toHaveLength(2);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response("unsupported", { status: 404 }))
      .mockResolvedValueOnce(new Response(attestation)));
    const result = await upgradeTimestamp(calendar, file, digest);
    expect(timestampSerialization(result.bytes!, digest).timestamp).toEqual(new Uint8Array([0xff, ...attestation, ...prefix, ...pending]));
  });

  it("retains raw framing for older stored rows and leaves inputs unchanged on calendar failure", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(attestation)));
    expect((await upgradeTimestamp(calendar, raw, digest)).bytes).toEqual(attestation);
    const before = detached.slice();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("unavailable", { status: 503 })));
    expect((await upgradeTimestamp(calendar, detached, digest)).ok).toBe(false);
    expect(detached).toEqual(before);
  });
});