import { TIER_DAILY_LIMIT } from "./tiers.ts";

export function freeKeyTier(value: unknown): { tier: string; dailyLimit: number } | null {
  if (value !== "pro" && value !== "ultra") return null;
  return { tier: value, dailyLimit: TIER_DAILY_LIMIT[value] };
}