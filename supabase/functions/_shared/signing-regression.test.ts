import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error — the installed package exposes this typed ESM subpath at runtime.
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { SigningCache } from "./signing-cache";
import { deriveLMSKey, lmsSign, lmsSlot, lmsVerify } from "./pq_lms";
import { signMlDsa65Strict } from "./psi_core";

const { cachedKeygen } = vi.hoisted(() => ({ cachedKeygen: vi.fn() }));
vi.mock("npm:@noble/post-quantum@0.6.1/ml-dsa.js", async (importOriginal) => {
  const original = await importOriginal<{ ml_dsa65: typeof ml_dsa65 }>();
  cachedKeygen.mockImplementation(original.ml_dsa65.keygen);
  return { ml_dsa65: { ...original.ml_dsa65, keygen: cachedKeygen } };
});

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("bounded signing initialization", () => {
  it("initializes concurrent requests once", async () => {
    const cache = new SigningCache<number>(2);
    const initialize = vi.fn(async () => 42);
    expect(await Promise.all(Array.from({ length: 8 }, () => cache.get("epoch", initialize)))).toEqual(Array(8).fill(42));
    expect(initialize).toHaveBeenCalledTimes(1);
  });

  it("retries after failed initialization", async () => {
    const cache = new SigningCache<number>(1);
    const initialize = vi.fn().mockRejectedValueOnce(new Error("temporary")).mockResolvedValue(7);
    await expect(cache.get("key", initialize)).rejects.toThrow("temporary");
    expect(await cache.get("key", initialize)).toBe(7);
    expect(initialize).toHaveBeenCalledTimes(2);
  });

  it("evicts least recently used completed entries", async () => {
    const cache = new SigningCache<number>(2);
    const first = vi.fn(async () => 1);
    await cache.get("first", first);
    await cache.get("second", async () => 2);
    await cache.get("third", async () => 3);
    await cache.get("first", first);
    expect(first).toHaveBeenCalledTimes(2);
  });

  it("bounds pending work without duplicating an active initializer", async () => {
    const cache = new SigningCache<number>(1);
    let release: (n: number) => void = () => {};
    const pending = cache.get("first", () => new Promise<number>((resolve) => { release = resolve; }));
    await Promise.resolve();
    expect(cache.get("first", async () => 99)).toBe(pending);
    await expect(cache.get("second", async () => 2)).rejects.toThrow("capacity");
    release(1);
    expect(await pending).toBe(1);
  });
});

describe("LMS byte parity with pre-optimization Web Crypto implementation", () => {
  const message = new TextEncoder().encode("notary-resource-regression");
  // Recorded from the previous implementation using a disposable seed, not a signing identity.
  it.each([
    [0, 31, "5699dca9d3e71d9ab945232ef1cd981e575483f5b73c7703c8a506eb90dea5ab", "ab89b86a86a21e63087744d58fa224efc0b302619d5feba5fb68f7535a92daaf"],
    [1, 0, "4979bb73a4b3b42597dbdde7caee2a22e8cc1bdf3bb528d07bd05cc065f1d432", "83c3c0d05b9510ea54d155c42bf28c46868d1a4eda3300da260416356cc86cb1"],
  ])("preserves root and complete signature at epoch %s leaf %s", async (epoch, leaf, root, digest) => {
    const keys = await deriveLMSKey("ab".repeat(32), Number(epoch));
    const signature = await lmsSign(message, keys.privateKey, Number(leaf));
    expect(keys.publicKey).toBe(root);
    expect(createHash("sha256").update(JSON.stringify(signature)).digest("hex")).toBe(digest);
    expect(await lmsVerify(message, signature, root as string)).toBe(true);
    expect(await lmsVerify(new TextEncoder().encode("tampered"), signature, root as string)).toBe(false);
  });

  it("rotates the one-time leaf at the 32-slot boundary", () => {
    expect(lmsSlot(31)).toEqual({ epoch: 0, leaf: 31 });
    expect(lmsSlot(32)).toEqual({ epoch: 1, leaf: 0 });
  });
});

describe("ML-DSA institutional key initialization", () => {
  it("derives the same key once for concurrent signatures and rejects tampering", async () => {
    const original = await vi.importActual<{ ml_dsa65: typeof ml_dsa65 }>("@noble/post-quantum/ml-dsa.js");
    cachedKeygen.mockImplementation(original.ml_dsa65.keygen);
    const source = "notary-cache-test-seed";
    const seed = new Uint8Array(createHash("sha256").update(`APEX-PSI-PQC|mldsa|${source}`).digest());
    const baseline = original.ml_dsa65.keygen(seed);
    cachedKeygen.mockClear();
    vi.stubGlobal("Deno", { env: { get: (name: string) => name === "APEX_PSI_SIGNING_SEED" ? source : undefined } });
    const messages = ["first leaf", "second leaf", "third leaf"];
    const signatures = await Promise.all(messages.map(signMlDsa65Strict));
    expect(cachedKeygen).toHaveBeenCalledTimes(1);
    for (let i = 0; i < signatures.length; i++) {
      expect(signatures[i].pk).toBe(Buffer.from(baseline.publicKey).toString("hex"));
      const sig = new Uint8Array(Buffer.from(signatures[i].sig, "hex"));
      expect(ml_dsa65.verify(sig, new TextEncoder().encode(messages[i]), baseline.publicKey)).toBe(true);
      expect(ml_dsa65.verify(sig, new TextEncoder().encode("tampered"), baseline.publicKey)).toBe(false);
    }
  });
});