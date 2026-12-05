import { describe, expect, it } from "vitest";
import { contentRangeTotal, readAllPublishedArticles } from "../../scripts/article-pagination.mjs";

const rows = Array.from({ length: 1744 }, (_, index) => ({ id: `article-${index}` }));

function pagedRows(responseCap = 1000) {
  return async ({ offset, limit }: { offset: number; limit: number }) => ({
    rows: rows.slice(offset, offset + Math.min(limit, responseCap)),
    total: rows.length,
  });
}

describe("published article pagination", () => {
  it("reads all 1,744 rows when each response is capped at 1,000", async () => {
    const result = await readAllPublishedArticles(pagedRows());
    expect(result).toHaveLength(1744);
    expect(result[0].id).toBe("article-0");
    expect(result[1743].id).toBe("article-1743");
  });

  it("fails instead of passing a partial audit when the next page is missing", async () => {
    await expect(readAllPublishedArticles(async ({ offset }) => ({
      rows: offset === 0 ? rows.slice(0, 1000) : [],
      total: rows.length,
    }))).rejects.toThrow("stopped at 1000 of 1744");
  });

  it("rejects duplicate rows across pages", async () => {
    await expect(readAllPublishedArticles(async () => ({
      rows: [rows[0]],
      total: 2,
    }))).rejects.toThrow("appeared on more than one page");
  });

  it("reads the exact total from a PostgREST content range", () => {
    expect(contentRangeTotal("0-999/1744")).toBe(1744);
    expect(contentRangeTotal("*/0")).toBe(0);
    expect(contentRangeTotal("0-999/*")).toBeNull();
  });
});
