import { describe, expect, it } from "vitest";
import { hostedAccessPath, hostedSignInPath, managedTier } from "../lib/hosted-access";
import { freeKeyTier } from "../../supabase/functions/_shared/free-key-tier";

describe("free managed access", () => {
  it("grants Pro 2,000 daily receipts", () => {
    expect(freeKeyTier("pro")).toEqual({ tier: "pro", dailyLimit: 2000 });
  });
  it("grants Ultra 20,000 daily receipts", () => {
    expect(freeKeyTier("ultra")).toEqual({ tier: "ultra", dailyLimit: 20000 });
  });
  it("does not self-serve institutional or arbitrary tiers", () => {
    for (const value of ["institutional", "free", "admin", null, { tier: "ultra" }]) expect(freeKeyTier(value)).toBeNull();
  });
  it("preserves the selected tier through sign-in", () => {
    for (const tier of ["pro", "ultra"] as const) {
      const url = new URL(hostedSignInPath(tier), "https://apex.invalid");
      expect(url.searchParams.get("next")).toBe(hostedAccessPath(tier));
      expect(managedTier(tier)).toBe(tier);
    }
    expect(managedTier("institutional")).toBeNull();
  });
});