import { describe, expect, it, vi } from "vitest";

const { maybeSingle, select } = vi.hoisted(() => ({ maybeSingle: vi.fn(), select: vi.fn() }));
vi.mock("@/lib/mcp/supabase", () => ({
  supabaseForUser: () => ({ from: () => ({ select }) }),
}));
import tool from "@/lib/mcp/tools/anchor-status";

describe("anchor_status connector", () => {
  it("reports confirmed block evidence without requiring a transaction", async () => {
    const chain = { eq: () => chain, order: () => chain, limit: () => chain, maybeSingle };
    select.mockReturnValue(chain);
    maybeSingle.mockResolvedValue({ data: { status: "confirmed", bitcoin_block_height: 980070, block_hash: "a".repeat(64), bitcoin_txid: null }, error: null });
    const result = await tool.handler({ commit_id: "APEX-TEST" }, { isAuthenticated: () => true } as never);
    expect(select).toHaveBeenCalledWith(expect.stringContaining("block_hash"));
    expect(result.structuredContent).toMatchObject({ anchored: true, explorer_url: `https://mempool.space/block/${"a".repeat(64)}` });
  });
});