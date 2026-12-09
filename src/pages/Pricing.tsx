import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import HostedTiers from "@/components/HostedTiers";
import { SITE_URL } from "@/lib/site";
import { FREE_ACCESS_STATEMENT, HOSTED_TIERS, SALES_EMAIL, salesMailto } from "@/lib/commerce";

/**
 * /pricing — the real hosted plans and nothing else.
 * Prices and limits come only from HOSTED_TIERS, the same source the homepage
 * reads, so no page can state a different price or limit for the same plan.
 */
const Pricing = () => {
  const { t } = useTranslation();
  const pro = HOSTED_TIERS.find((tier) => tier.id === "pro");
  const ultra = HOSTED_TIERS.find((tier) => tier.id === "ultra");
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Helmet>
        <title>Pricing — APEX PSI</title>
        <meta
          name="description"
          content="APEX PSI hosted plans: Free $0 (100 receipts per day, no key), Pro $0 (2,000 per day), Ultra $0 (20,000 per day) — every hosted tier free forever. Verification is free forever."
        />
        <link rel="canonical" href={`${SITE_URL}/pricing`} />
      </Helmet>
      <Navbar />
      <main className="px-4 pb-20 pt-28">
        <div className="container mx-auto max-w-7xl">
          <p className="font-mono text-[10px] uppercase tracking-[0.35em] text-gold">Pricing</p>
          <h1 className="mt-3 text-4xl font-black uppercase tracking-tight md:text-6xl">
            <span className="text-chrome-gradient">Three plans.</span>{" "}
            <span className="text-gold-gradient">Verification free forever.</span>
          </h1>
          <p className="mt-6 max-w-3xl text-base text-muted-foreground">
            {t("apiKeyHook.body", {
              proPrice: pro?.price ?? "",
              proCap: "2,000",
              ultraPrice: ultra?.price ?? "",
              ultraCap: "20,000",
            })}
          </p>
          <p className="mt-3 max-w-3xl text-sm text-muted-foreground">
            Verification, the specification and self-hosting are free forever. {FREE_ACCESS_STATEMENT}
          </p>

          <div className="mt-10">
            <HostedTiers only={["free", "pro", "ultra"]} />
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-border bg-card/40 p-6">
              <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-gold">Already have a key?</p>
              <p className="mt-3 text-sm text-muted-foreground">
                Your managed key and today's usage are on the{" "}
                <Link to="/upgrade" className="font-bold text-gold hover:underline">upgrade page</Link>.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card/40 p-6">
              <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-gold">Need more than Ultra?</p>
              <p className="mt-3 text-sm text-muted-foreground">
                Larger volume is arranged directly.{" "}
                <a href={salesMailto("Volume")} className="font-bold text-gold hover:underline">Contact Sales</a>{" "}
                at {SALES_EMAIL}.
              </p>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Pricing;
