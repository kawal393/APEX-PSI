// create-api-key — provisions free managed capacity for a verified user.
// Every request returns a fresh copyable key: older active keys are switched
// off and today's usage carries over. The raw key is shown ONCE and never stored (only its SHA-256 hash is kept, matching notarize's gate).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { freeKeyTier } from "../_shared/free-key-tier.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

async function hashSHA256(data: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
  return `apex_live_${hex}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const authHeader = req.headers.get("authorization") || "";
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
    const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) return json({ error: "Authentication required" }, 401);

    const supabase = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const raw = randomKey();
    const api_key_hash = await hashSHA256(raw);
    const body = await req.json().catch(() => ({} as Record<string, unknown>));
    const selected = freeKeyTier(body.tier ?? "pro");
    if (!selected) return json({ error: "Choose Pro or Ultra for a free managed key." }, 400);
    const name = typeof body?.name === "string" ? body.name.slice(0, 80) : "Default";
    const { data: provisioned, error: insErr } = await supabase.rpc("provision_free_managed_key", {
      p_user_id: user.id, p_tier: selected.tier, p_key_hash: api_key_hash, p_name: name,
    });
    if (insErr) return json({ error: String(insErr.message || insErr) }, 500);
    return json({
      apiKey: raw,
      tier: selected.tier,
      daily_limit: selected.dailyLimit,
      replaced: Number(provisioned?.replaced ?? 0),
      note: "Store this key now — it is shown only once. Any older key on this account no longer works.",
    });
  } catch (err) {
    return json({ error: String((err as Error)?.message || err) }, 500);
  }
});
