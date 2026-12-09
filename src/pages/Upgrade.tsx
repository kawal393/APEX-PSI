import { useCallback, useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useSearchParams } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import HostedTiers from "@/components/HostedTiers";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { SITE_URL } from "@/lib/site";
import { RAPIDAPI_LISTING_URL, salesMailto } from "@/lib/commerce";
import { reportFreeApiKeyConversion } from "@/lib/ads-consent";
import { toast } from "sonner";

const NOTARIZE_URL = "https://qhtntebpcribjiwrdtdd.supabase.co/functions/v1/notarize";
const curlFor = (key: string) =>
  `curl -X POST ${NOTARIZE_URL} \\\n  -H "Content-Type: application/json" \\\n  -H "x-apex-api-key: ${key}" \\\n  -d '{"decision":"hello world"}'`;

type KeyRow = {
  id: string;
  name: string;
  tier: string;
  daily_limit: number;
  daily_used: number;
  created_at: string;
};

const Upgrade = () => {
  const [params] = useSearchParams();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [keys, setKeys] = useState<KeyRow[]>([]);
  const [freshKey, setFreshKey] = useState<string | null>(null);
  const [tier, setTier] = useState<string>("free");
  const [planLimit, setPlanLimit] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const status = params.get("status");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setSignedIn(!!data.user));
  }, []);

  const loadKeys = useCallback(async () => {
    const { data } = await supabase.functions.invoke("api-keys", { body: { action: "list" } });
    if (data?.keys) setKeys(data.keys as KeyRow[]);
    // Self-serve: a signed-in user with no keys gets a free key instantly, once.
    if (Array.isArray(data?.keys) && data.keys.length === 0 && !sessionStorage.getItem("apex_autokey")) {
      sessionStorage.setItem("apex_autokey", "1");
      const { data: created } = await supabase.functions.invoke("create-api-key", { body: { name: "default" } });
      if (created?.apiKey) {
        setFreshKey(created.apiKey);
        void reportFreeApiKeyConversion();
        const { data: again } = await supabase.functions.invoke("api-keys", { body: { action: "list" } });
        if (again?.keys) setKeys(again.keys as KeyRow[]);
      }
    }
  }, []);

  const syncPlan = useCallback(async (): Promise<string> => {
    const { data } = await supabase.functions.invoke("sync-subscription", { body: {} });
    if (data?.tier) setTier(String(data.tier));
    if (typeof data?.daily_limit === "number") setPlanLimit(data.daily_limit);
    return data?.tier ? String(data.tier) : "free";
  }, []);

  // After a card payment the plan can take a few seconds to confirm with Stripe.
  // Retry briefly, then make sure the buyer leaves with a working key on screen.
  const confirmAfterPayment = useCallback(async () => {
    setConfirming(true);
    let current = "free";
    for (let attempt = 0; attempt < 6; attempt++) {
      current = await syncPlan();
      if (current !== "free") break;
      await new Promise((r) => setTimeout(r, 3000));
    }
    const { data } = await supabase.functions.invoke("api-keys", { body: { action: "list" } });
    const list = Array.isArray(data?.keys) ? (data.keys as KeyRow[]) : [];
    const flag = `apex_paidkey_${current}`;
    if (current !== "free" && !list.some((k) => k.tier === current) && !sessionStorage.getItem(flag)) {
      sessionStorage.setItem(flag, "1");
      const { data: created } = await supabase.functions.invoke("create-api-key", { body: { name: `${current}-production` } });
      if (created?.apiKey) setFreshKey(created.apiKey);
    }
    sessionStorage.setItem("apex_autokey", "1");
    await loadKeys();
    setConfirming(false);
  }, [syncPlan, loadKeys]);

  useEffect(() => {
    if (!signedIn) return;
    if (status === "success") void confirmAfterPayment();
    else syncPlan().finally(loadKeys);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, status]);

  const copy = (text: string, label: string) => {
    void navigator.clipboard.writeText(text);
    toast.success(label);
  };

  async function createKey() {
    setBusy("create");
    setErr(null);
    try {
      const { data, error } = await supabase.functions.invoke("create-api-key", { body: { name: "default" } });
      if (error) throw new Error("Could not create a key right now. Please try again in a moment.");
      if (data?.error) throw new Error(String(data.error));
      if (data?.apiKey) {
        setFreshKey(data.apiKey);
        void reportFreeApiKeyConversion();
        loadKeys();
      }
    } catch (e) {
      setErr(String((e as Error)?.message || e));
    } finally {
      setBusy(null);
    }
  }

  async function revoke(id: string) {
    await supabase.functions.invoke("api-keys", { body: { action: "revoke", id } });
    loadKeys();
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Helmet>
        <title>API access — Apex PSI</title>
        <meta
          name="description"
          content="Independent verification is free forever. Pro and Ultra raise APEX-hosted capacity — every hosted tier is free forever; Institutional is arranged directly."
        />
        <link rel="canonical" href={`${SITE_URL}/upgrade`} />
        <meta name="robots" content="noindex" />
      </Helmet>
      <Navbar />
      <main className="mx-auto max-w-6xl px-6 pb-24 pt-32">
        <p className="mb-4 font-mono text-[10px] uppercase tracking-[0.4em] text-gold">Hosted API access</p>
        <h1 className="mb-4 text-3xl font-bold leading-tight md:text-4xl">
          The protocol is free. This only raises the cap.
        </h1>
        <p className="mb-10 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          Independent verification and self-hosted use stay free. The public APEX-hosted allowance is 20 receipts per
          minute and 100 per day without an account or key. Pro and Ultra raise hosted capacity; Institutional adds
          service commitments. Higher capacity never changes a verification result.
        </p>

        {status === "success" && (
          <div className="mb-8 rounded-lg border border-gold/40 bg-gold/5 p-4 text-sm">
            {signedIn === false
              ? "Payment received. Sign in with the same email you paid with and your key will be ready here."
              : confirming
                ? "Payment received. Confirming your plan with Stripe…"
                : tier !== "free"
                  ? `Plan active: ${tier.toUpperCase()}${planLimit && planLimit > 0 ? ` — ${planLimit.toLocaleString()} hosted receipts per day` : ""}. Every key below now carries this capacity.`
                  : "Payment received. Stripe has not confirmed the plan yet — refresh this page in a minute. If you paid with a different email, contact us and we will link it."}
          </div>
        )}
        {status === "cancelled" && (
          <div className="mb-8 rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
            Checkout was cancelled. Nothing was charged.
          </div>
        )}
        {err && <div className="mb-6 rounded-lg border border-red-500/40 bg-red-500/5 p-3 text-sm text-red-300">{err}</div>}

        <div className="mb-12">
          <HostedTiers currentTier={tier} />
          <p className="mt-4 text-xs text-muted-foreground">
            Buying here is what raises hosted capacity. Pay by card without signing in, then
            open this page signed in with the email on that card: it reads the plan from Stripe
            and issues the key at that capacity. Subscribing while signed in does both in one
            pass. The same plans are published as a listing on the RapidAPI
            marketplace —{" "}
            <a
              href={RAPIDAPI_LISTING_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-gold hover:underline"
            >
              view the listing
            </a>
            ; a subscription taken there is billed by them, not provisioned by us. Institutional
            volume is arranged by{" "}
            <a href={salesMailto("Institutional")} className="text-gold hover:underline">
              direct agreement
            </a>
            .
          </p>
        </div>

        {signedIn === false && (
          <div className="mb-10 rounded-lg border border-border bg-card p-6 text-sm">
            <p className="mb-4 text-muted-foreground">
              You can pay by card above without signing in at all. Sign in with the email on the card to turn a payment
              into a managed API key, and to see your remaining daily capacity.
            </p>
            <Button variant="hero" asChild><Link to="/auth">Sign in</Link></Button>
          </div>
        )}

        {signedIn && (
          <Card>
            <CardContent className="p-6">
              <div className="mb-1 flex items-center justify-between">
                <h2 className="text-lg font-semibold">Your API keys</h2>
                <Button size="sm" variant="heroOutline" disabled={busy === "create"} onClick={createKey}>
                  {busy === "create" ? "Creating…" : "Create key"}
                </Button>
              </div>
              <p className="mb-4 text-xs text-muted-foreground">
                Use the key as the <code className="font-mono">x-apex-api-key</code> header on the seal endpoint.
              </p>

              {freshKey && (
                <div className="mb-4 rounded-lg border border-gold/40 bg-gold/5 p-4">
                  <p className="mb-1 text-xs text-muted-foreground">Your API key — copy it now, it is shown only once:</p>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <code className="min-w-0 flex-1 break-all font-mono text-sm">{freshKey}</code>
                    <Button size="sm" variant="hero" onClick={() => copy(freshKey, "Key copied")}>Copy key</Button>
                  </div>
                  <p className="mb-1 mt-4 text-xs text-muted-foreground">Ready to run:</p>
                  <pre className="overflow-x-auto rounded border border-border bg-background/60 p-3 font-mono text-[11px] leading-relaxed">{curlFor(freshKey)}</pre>
                  <Button size="sm" variant="heroOutline" className="mt-2" onClick={() => copy(curlFor(freshKey), "Command copied")}>
                    Copy command
                  </Button>
                </div>
              )}

              {keys.length === 0 ? (
                <p className="text-sm text-muted-foreground">No keys yet.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {keys.map((k) => (
                    <li key={k.id} className="flex items-center justify-between py-3 text-sm">
                      <div>
                        <div className="font-medium">
                          {k.name}{" "}
                          <span className="ml-1 rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase">{k.tier}</span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {k.daily_limit === -1 ? "no daily cap set" : `${k.daily_used} / ${k.daily_limit} today`}
                        </div>
                      </div>
                      <Button size="sm" variant="ghost" onClick={() => revoke(k.id)}>Revoke</Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default Upgrade;
