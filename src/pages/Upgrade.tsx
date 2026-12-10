import { useCallback, useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import HostedTiers from "@/components/HostedTiers";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { SITE_URL } from "@/lib/site";
import { hostedSignInPath, managedTier, type ManagedTier } from "@/lib/hosted-access";
import { useAuth } from "@/contexts/AuthContext";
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
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const signedIn = !!user;
  const selectedTier = managedTier(params.get("tier")) ?? "pro";
  const [keys, setKeys] = useState<KeyRow[]>([]);
  const [freshKey, setFreshKey] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadKeys = useCallback(async () => {
    const { data, error } = await supabase.functions.invoke("api-keys", { body: { action: "list" } });
    if (error || data?.error) throw new Error("Could not load your keys. Please try again.");
    setKeys(Array.isArray(data?.keys) ? data.keys : []);
  }, []);

  useEffect(() => {
    if (!user) { setKeys([]); setFreshKey(null); return; }
    void loadKeys().catch((error: Error) => setErr(error.message));
  }, [user, loadKeys]);

  const copy = (text: string, label: string) => {
    void navigator.clipboard.writeText(text).then(() => toast.success(label)).catch(() => toast.error("Could not copy. Select and copy the text instead."));
  };

  async function createKey(chosen: ManagedTier = selectedTier) {
    if (!user) { navigate(hostedSignInPath(chosen)); return; }
    setParams({ tier: chosen }, { replace: true });
    setBusy("create");
    setErr(null);
    setNotice(null);
    try {
      const { data, error } = await supabase.functions.invoke("create-api-key", { body: { name: `${chosen}-production`, tier: chosen } });
      if (error) throw new Error("Could not create a key right now. Please try again in a moment.");
      if (data?.error) throw new Error(String(data.error));
      if (data?.apiKey) {
        setFreshKey(data.apiKey);
        void reportFreeApiKeyConversion();
        await loadKeys();
      } else if (data?.existing) {
        setNotice("Your existing key is ready at the selected capacity. Keep using it; today’s usage is unchanged. If you lost it, revoke it below and create a replacement.");
        await loadKeys();
      } else { throw new Error("No key was returned. Please try again."); }
    } catch (e) {
      setErr(String((e as Error)?.message || e));
    } finally {
      setBusy(null);
    }
  }

  async function revoke(id: string) {
    setBusy(id);
    setErr(null);
    try {
      const { data, error } = await supabase.functions.invoke("api-keys", { body: { action: "revoke", id } });
      if (error || data?.error) throw new Error("Could not revoke this key. Please try again.");
      setFreshKey(null);
      setNotice("Key revoked. You can create a replacement; today’s usage is retained.");
      await loadKeys();
    } catch (error) { setErr(error instanceof Error ? error.message : "Could not revoke this key."); }
    finally { setBusy(null); }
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

        {err && <div role="alert" className="mb-6 rounded-lg border border-destructive bg-destructive/10 p-3 text-sm text-foreground">{err}</div>}
        {notice && <p role="status" className="mb-6 border border-border p-4 text-sm">{notice}</p>}
        <div className="mb-12">
          <HostedTiers currentTier={keys[0]?.tier} onSelect={(chosen) => { void createKey(chosen); }} busy={busy !== null || loading} />
          <p className="mt-4 text-xs text-muted-foreground">Pro and Ultra are free forever. No card or payment is required. Sign in, choose your capacity and receive a managed key. Changing capacity does not reset today’s usage.</p>
        </div>
        {!loading && !signedIn && (
          <div className="mb-10 border border-border p-6 text-sm">
            <p className="mb-4 text-muted-foreground">Sign in to get your free {selectedTier === "ultra" ? "Ultra" : "Pro"} key and see your daily usage.</p>
            <Button variant="hero" asChild><Link to={hostedSignInPath(selectedTier)}>Sign in</Link></Button>
          </div>
        )}
        {signedIn && (
          <Card>
            <CardContent className="p-6">
              <div className="mb-1 flex items-center justify-between">
                <h2 className="text-lg font-semibold">Your API keys</h2>
                <Button size="sm" variant="heroOutline" disabled={busy !== null} onClick={() => { void createKey(); }}>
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
                      <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => { void revoke(k.id); }}>Revoke</Button>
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
