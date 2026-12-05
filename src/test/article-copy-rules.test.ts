import { describe, expect, it } from "vitest";
import { applyCopyRulesToField } from "../../scripts/article-copy-rules.mjs";

describe("article copy field correction", () => {
  it("corrects every keyword in the array, not only article body text", () => {
    expect(applyCopyRulesToField([
      "cryptographic truth",
      "tamper-proof logs",
      "unchanged",
    ])).toEqual([
      "cryptographic evidence",
      "tamper-evident logs",
      "unchanged",
    ]);
  });

  it("corrects reader-facing text with grammatical articles", () => {
    expect(applyCopyRulesToField("An unbreakable chain")).toBe("A tamper-evident chain");
  });
});
