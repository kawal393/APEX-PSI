import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { HOSTED_TIERS, RAPIDAPI_LISTING_URL, DIRECT_CHECKOUT, salesMailto } from "@/lib/commerce";

/**
 * The hosted product ladder.
 * Free and Institutional route to use / contact; Pro and Ultra open direct
 * card checkout. A paid tier can also be bought with no account at all,
 * straight to the Stripe-hosted page for the identical price.
 * The marketplace carries a listing of these plans, not a checkout we honour:
 * hosted capacity is issued here, so that address is offered as a reference.
 */
const HostedTiers = ({ currentTier, only }: { currentTier?: string; only?: string[] }) => {
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  async function startCheckout(tier: string) {
    setBusy(tier);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        window.location.href = `/auth?next=${encodeURIComponent("/upgrade")}`;
        return;
      }
      const { data, error } = await supabase.functions.invoke("create-checkout", { body: { tier, ref: (() => { try { const r = JSON.parse(localStorage.getItem("apex_ref") || "null"); return r && Date.now() - r.at < 90 * 864e5 ? r.code : undefined; } catch { return undefined; } })() } });
      if (error) throw error;
      if (data?.error) throw new Error(String(data.error));
      if (data?.url) {
        window.location.href = data.url as string;
      } else {
        throw new Error("Checkout could not be started.");
      }
    } catch (e) {
      toast({
        title: "Checkout unavailable",
        description: String((e as Error)?.message || e),
        variant: "destructive",
      });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={`grid gap-4 md:grid-cols-2 ${only && only.length === 3 ? "xl:grid-cols-3" : "xl:grid-cols-4"}`}>
      {HOSTED_TIERS.filter((tier) => !only || only.includes(tier.id)).map((tier) => {
        const isCurrent = currentTier === tier.id;
        return (
          <article
            key={tier.id}
            className={`flex flex-col rounded-lg border bg-card p-6 ${isCurrent ? "border-gold" : "border-border"}`}
          >
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold">APEX hosted</p>
              {isCurrent && (
                <span className="rounded bg-gold/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gold">
                  Your plan
                </span>
              )}
            </div>
            <h3 className="mt-2 text-2xl font-black">{tier.name}</h3>
            <p className="mt-3 text-3xl font-black tracking-tight">
              {tier.price}
              <span className="ml-2 text-xs font-medium text-muted-foreground">{tier.cadence}</span>
            </p>
            <p className="mt-3 min-h-10 text-sm text-muted-foreground">{tier.audience}</p>
            <p className="mt-5 text-sm font-bold text-foreground">{tier.capacity}</p>
            <p className="mt-1 text-xs text-muted-foreground">{tier.access}</p>

            <div className="mt-6 flex flex-col gap-2">
              {tier.id === "free" && (
                <Link to="/seal" className="inline-flex items-center gap-2 text-sm font-bold text-gold hover:underline">
                  Start free <ArrowRight className="h-4 w-4" />
                </Link>
              )}

              {tier.selfServe && (
                <>
                  <a
                    href={(DIRECT_CHECKOUT.find((d) => d.tier === tier.id) ?? {}).url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-md bg-gold px-4 py-2 text-sm font-bold text-background transition-opacity hover:opacity-90"
                  >
                    Pay by card — no account
                    <ArrowRight className="h-4 w-4" />
                  </a>
                  <p className="text-[11px] leading-snug text-muted-foreground">
                    {tier.price} {tier.cadence}, the same price as subscribing here. Pay on Stripe's page, then sign in
                    with that card's email to get your API key — no one is contacted and nothing is negotiated.
                  </p>
                  <button
                    type="button"
                    disabled={busy === tier.id}
                    onClick={() => startCheckout(tier.id)}
                    className="inline-flex items-center justify-center gap-2 rounded-md border border-gold/30 px-4 py-2 text-sm font-bold text-gold transition-colors hover:bg-gold/10 disabled:opacity-60"
                  >
                    {busy === tier.id ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    {busy === tier.id ? "Opening…" : `Or subscribe signed-in — ${tier.price}/mo`}
                  </button>
                  <a
                    href={RAPIDAPI_LISTING_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-center text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                  >
                    The {tier.name} plan is also listed on RapidAPI — capacity is issued here
                  </a>
                </>
              )}

              {tier.id === "institutional" && (
                <a
                  href={salesMailto(tier.name)}
                  className="inline-flex items-center gap-2 text-sm font-bold text-gold hover:underline"
                >
                  Contact sales <ArrowRight className="h-4 w-4" />
                </a>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
};

export default HostedTiers;
