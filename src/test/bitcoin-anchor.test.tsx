import { describe, expect, it } from "vitest";
import { anchorPhase, anchorExplorerUrl } from "@/lib/bitcoin-anchor";
import { anchorSentence } from "@/components/psi/AnchorState";

const confirmed = { status: "confirmed", block_hash: "a".repeat(64), bitcoin_block_height: 980070, confirmations: 6, bitcoin_txid: null };

describe("Bitcoin anchor evidence", () => {
  it("recognizes confirmed block attestations without a transaction id", () => {
    expect(anchorPhase(confirmed)).toBe("CONFIRMED");
    expect(anchorSentence(confirmed)).toContain("Anchored in Bitcoin block 980070 — 6 confirmations.");
    expect(anchorSentence(confirmed)).not.toContain("Txid");
    expect(anchorExplorerUrl(confirmed)).toBe(`https://mempool.space/block/${confirmed.block_hash}`);
  });
  it("keeps older transaction-backed confirmations working", () => {
    const legacy = { ...confirmed, block_hash: null, bitcoin_txid: "b".repeat(64) };
    expect(anchorPhase(legacy)).toBe("CONFIRMED");
    expect(anchorExplorerUrl(legacy)).toBe(`https://mempool.space/tx/${legacy.bitcoin_txid}`);
  });
  it("does not promote pending or incomplete evidence to confirmed", () => {
    expect(anchorPhase({ ...confirmed, status: "pending", submitted_at: "2026-12-24T00:00:00Z" })).toBe("SUBMITTED");
    expect(anchorPhase({ status: "confirmed", bitcoin_block_height: 980070 })).toBe("NOT_ANCHORED");
    expect(anchorPhase({ ...confirmed, bitcoin_block_height: null })).toBe("NOT_ANCHORED");
    expect(anchorPhase(null)).toBe("NOT_ANCHORED");
  });
  it("shows calendar submission without inventing a transaction", () => {
    const submitted = { status: "pending", calendar_url: "https://calendar.example", created_at: "2026-12-24T00:00:00Z" };
    expect(anchorPhase(submitted)).toBe("SUBMITTED");
    expect(anchorSentence(submitted)).toContain("OpenTimestamps calendar");
    expect(anchorExplorerUrl(submitted)).toBeNull();
  });
  it("prefers block evidence when both identifiers are recorded", () => {
    expect(anchorExplorerUrl({ ...confirmed, bitcoin_txid: "b".repeat(64) })).toBe(`https://mempool.space/block/${confirmed.block_hash}`);
  });
});