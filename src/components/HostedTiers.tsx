import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { HOSTED_TIERS, salesMailto } from "@/lib/commerce";
import { Button } from "@/components/ui/button";
import { hostedAccessPath, hostedSignInPath, type ManagedTier } from "@/lib/hosted-access";
import { useAuth } from "@/contexts/AuthContext";

/**
 * The hosted product ladder.
 * Every tier is free forever. Free runs on the public allowance with no key;
 * Pro and Ultra are issued as managed API keys on /upgrade — no card, no
 * checkout, no payment at any point.
 * The marketplace carries a listing of these plans, not a checkout we honour:
 * hosted capacity is issued here, so that address is never offered as a
 * purchase.
 */
const HostedTiers = ({ currentTier, only, onSelect, busy = false }: { currentTier?: string; only?: string[]; onSelect?: (tier: ManagedTier) => void; busy?: boolean }) => {
  const { user } = useAuth();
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

              {(tier.id === "pro" || tier.id === "ultra") && (
                <>
                  {onSelect ? (
                    <Button variant="hero" disabled={busy} onClick={() => onSelect(tier.id as ManagedTier)}>
                      Get your free key <ArrowRight className="h-4 w-4" />
                    </Button>
                  ) : (
                    <Button variant="hero" asChild>
                      <Link to={user ? hostedAccessPath(tier.id as ManagedTier) : hostedSignInPath(tier.id as ManagedTier)}>Get your free key <ArrowRight className="h-4 w-4" /></Link>
                    </Button>
                  )}
                  <p className="text-[11px] leading-snug text-muted-foreground">
                    Free forever — no card, no payment. Sign in on the upgrade page and your
                    managed key is issued there.
                  </p>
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
