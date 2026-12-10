export type ManagedTier = "pro" | "ultra";

export function managedTier(value: unknown): ManagedTier | null {
  return value === "pro" || value === "ultra" ? value : null;
}

export function hostedAccessPath(tier: ManagedTier): string {
  return `/upgrade?tier=${tier}`;
}

export function hostedSignInPath(tier: ManagedTier): string {
  return `/auth?next=${encodeURIComponent(hostedAccessPath(tier))}`;
}