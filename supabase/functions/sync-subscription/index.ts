// sync-subscription — reads the signed-in user's live subscription state from
// Stripe and records it, so a paid hosted tier is provisioned without relying
// on a webhook. Called by /upgrade on load and after a successful checkout.
// Returns only the user's own plan state; never any Stripe secret.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@14?target=deno";
import { TIER_DAILY_LIMIT, FREE_DAILY_LIMIT, TIER_LABEL, tierForPriceId } from "../_shared/tiers.ts";
import { sendMail, esc, OPERATOR_EMAIL } from "../_shared/mail.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const authHeader = req.headers.get("authorization") || "";
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
    const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user?.email) return json({ error: "Authentication required" }, 401);

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) return json({ error: "Card checkout is not configured" }, 503);
    const stripe = new Stripe(stripeKey, { httpClient: Stripe.createFetchHttpClient() });
    const supabase = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const customers = await stripe.customers.list({ email: user.email, limit: 1 });

    let tier = "free";
    let status = "canceled";
    let customerId = "";
    let subscriptionId = "";
    let currentPeriodEnd: string | null = null;

    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
      const subs = await stripe.subscriptions.list({ customer: customerId, status: "active", limit: 5 });
      for (const sub of subs.data) {
        const mapped = tierForPriceId(sub.items.data[0]?.price?.id);
        if (!mapped) continue;
        // If several are active, keep the highest capacity.
        if (tier === "free" || (TIER_DAILY_LIMIT[mapped] ?? 0) > (TIER_DAILY_LIMIT[tier] ?? 0)) {
          tier = mapped;
          status = "active";
          subscriptionId = sub.id;
          const end = (sub as unknown as { current_period_end?: number }).current_period_end;
          currentPeriodEnd = end ? new Date(end * 1000).toISOString() : null;
        }
      }
    }

    // Finding no active plan is not evidence of anything. A customer lookup that
    // missed, a price this account does not map, or a Stripe read that failed must
    // never take capacity away from someone the webhook already provisioned.
    if (tier === "free") {
      const { data: stored } = await supabase
        .from("notary_subscriptions")
        .select("tier,daily_limit,status,stripe_subscription_id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (stored?.status === "active" && stored.stripe_subscription_id) {
        let stillActive = true;
        try {
          const sub = await stripe.subscriptions.retrieve(stored.stripe_subscription_id);
          stillActive = sub.status === "active" || sub.status === "trialing";
        } catch {
          // A failed read is not a cancellation.
          stillActive = true;
        }
        if (stillActive) {
          return json({
            tier: stored.tier,
            label: TIER_LABEL[stored.tier] ?? stored.tier,
            daily_limit: stored.daily_limit,
            subscribed: true,
            current_period_end: null,
            note: "Held from the provisioned record: Stripe did not confirm a change.",
          });
        }
      }
    }

    const dailyLimit = TIER_DAILY_LIMIT[tier] ?? FREE_DAILY_LIMIT;

    await supabase.from("notary_subscriptions").upsert({
      user_id: user.id,
      tier,
      daily_limit: dailyLimit,
      stripe_customer_id: customerId,
      stripe_subscription_id: subscriptionId,
      status: tier === "free" ? "canceled" : status,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });

    // One-time thank-you / payment confirmation email for a paid plan.
    if (tier !== "free") {
      const { data: row } = await supabase.from("notary_subscriptions")
        .select("welcome_sent_at").eq("user_id", user.id).maybeSingle();
      const resendKey = Deno.env.get("RESEND_API_KEY");
      if (row && !row.welcome_sent_at && resendKey) {
        const label = TIER_LABEL[tier] ?? tier;
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: "APEX PSI <onboarding@resend.dev>",
            to: [user.email],
            subject: `Thank you — your APEX PSI ${label} plan is active`,
            html: `<div style="font-family:Arial,sans-serif;max-width:560px">
<h2>Thank you for your payment.</h2>
<p>Your <strong>${label}</strong> plan is active. Your hosted daily allowance is now <strong>${dailyLimit.toLocaleString()}</strong> receipts per day.</p>
<p>Create your API key here: <a href="https://ai-governance-standard.com/upgrade">ai-governance-standard.com/upgrade</a></p>
<p>Your Stripe receipt is sent separately by Stripe. Independent verification remains free forever.</p>
<p style="color:#888;font-size:12px">Operated by ROCKYFILMS888 PTY LTD trading as Apex Intelligence Empire (ABN 71 672 237 795).</p></div>`,
          }),
        });
        if (res.ok) {
          await supabase.from("notary_subscriptions")
            .update({ welcome_sent_at: new Date().toISOString() }).eq("user_id", user.id);
        } else {
          const errBody = await res.text();
          console.error("welcome email failed", res.status, errBody);
          const alerted = await sendMail(
            OPERATOR_EMAIL,
            `PSI welcome email FAILED for ${user.email}`,
            `<p>The plan-active email for ${esc(user.email ?? "")} (${esc(label)} plan) was rejected by Resend [${res.status}]: ${esc(errBody.slice(0, 500))}</p>`,
          );
          if (!alerted) console.error("welcome email failure alert ALSO failed for", user.email);
        }
      } else if (row && !row.welcome_sent_at) {
        console.error("welcome email NOT sent — RESEND_API_KEY not configured for", user.email);
      }
    }

    // Keep existing keys aligned with what the user is actually entitled to.
    await supabase.from("notary_api_keys")
      .update({ tier, daily_limit: dailyLimit, stripe_subscription_id: subscriptionId || null })
      .eq("user_id", user.id)
      .eq("revoked", false);

    return json({
      tier,
      label: TIER_LABEL[tier] ?? tier,
      daily_limit: dailyLimit,
      subscribed: tier !== "free",
      current_period_end: currentPeriodEnd,
    });
  } catch (err) {
    return json({ error: String((err as Error)?.message || err) }, 500);
  }
});
