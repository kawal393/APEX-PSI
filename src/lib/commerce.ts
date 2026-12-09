// APEX PSI — access model and hosted product ladder.
//
// The commons are free forever: the specification, independent verification,
// local proof creation and self-hosting are never metered.
// The APEX-hosted service has a free public allowance (20 receipts per minute,
// 100 per day) and two higher-capacity tiers, Pro and Ultra — also free
// forever. No hosted tier is sold. Institutional is by agreement.
//
// Doctrine: a higher tier changes capacity only. Nothing that changes a
// finding is offered at any tier, at any price.

/** Plain statement rendered wherever a price or plan appears. */
export const FREE_ACCESS_STATEMENT =
  "Independent verification is free forever. The public hosted service includes up to 20 receipts per minute and 100 per day without an account; Pro and Ultra raise hosted capacity, and every hosted tier is free forever. A higher tier adds capacity, never a finding.";

export const HOSTED_FREE_LIMIT = 100;
export const HOSTED_RATE_LIMIT = 20;

/**
 * The APEX PSI listing on the RapidAPI marketplace, where the plan names are
 * published. The prices shown there predate the free-forever position and are
 * the operator's to correct on the marketplace itself; nothing on this site
 * offers that address as a purchase.
 *
 * A listing, not a till we control. No function under supabase/functions
 * recognises a marketplace key, so a subscription bought there cannot raise the
 * capacity our hosted doors enforce — a buyer there would pay and still hit the
 * public allowance. scripts/commerce-truth-check.mjs fails any copy that offers
 * this address as a purchase until that provisioning exists.
 */
export const RAPIDAPI_LISTING_URL = "https://rapidapi.com/apex-psi-apex-psi-default/api/apex-psi/pricing";

/** Direct contact used for Institutional agreements. */
export const SALES_EMAIL = "business@apex-infrastructure.com";

export const salesMailto = (tier: string) =>
  `mailto:${SALES_EMAIL}?subject=APEX%20PSI%20${encodeURIComponent(tier)}`;

export type HostedTier = {
  /** Internal tier id used by the hosted service. */
  id: "free" | "pro" | "ultra" | "institutional";
  name: string;
  price: string;
  cadence: string;
  audience: string;
  capacity: string;
  access: string;
  /** True when the tier is issued through a card checkout. No hosted tier is
   * sold, so this is false for every tier; keys are issued on /upgrade. */
  selfServe: boolean;
};

export const HOSTED_TIERS: HostedTier[] = [
  {
    id: "free",
    name: "Free",
    price: "$0",
    cadence: "forever",
    audience: "Individuals, evaluators and small integrations",
    capacity: "20 receipts / minute · 100 / day",
    access: "No account or API key required",
    selfServe: false,
  },
  {
    id: "pro",
    name: "Pro",
    price: "$0",
    cadence: "forever",
    audience: "Applications moving beyond the public allowance",
    capacity: "Up to 2,000 hosted receipts / day",
    access: "Managed API key",
    selfServe: false,
  },
  {
    id: "ultra",
    name: "Ultra",
    price: "$0",
    cadence: "forever",
    audience: "Production services with sustained volume",
    capacity: "Up to 20,000 hosted receipts / day",
    access: "Managed API key",
    selfServe: false,
  },
  {
    id: "institutional",
    name: "Institutional",
    price: "Custom",
    cadence: "by agreement",
    audience: "Regulated operators requiring service commitments",
    capacity: "Custom volume and operating terms",
    access: "Direct agreement",
    selfServe: false,
  },
];

/** Name of the one-off receipt artefact, kept for display and reference only. */
export const TRANSPARENCY_RECEIPT_LABEL = "Article 50 Transparency Receipt";

/** Where a key holder manages keys and tier. */
export const POST_PAYMENT_PATH = "/upgrade";
