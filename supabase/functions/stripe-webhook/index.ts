// stripe-webhook — the automated provisioning heart of the metered door.
// On a paid subscription it records the buyer's tier + daily_limit so a fresh
// API key can be minted at that limit. On cancellation it drops their keys back
// to the free commons limit. Runs with the service role; verified by signature.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@14?target=deno";
import { TIER_DAILY_LIMIT, FREE_DAILY_LIMIT, tierForPriceId } from "../_shared/tiers.ts";
import { sendMail, OPERATOR_EMAIL } from "../_shared/mail.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** The buyer of a Stripe Payment Link has no account yet, so the only identity
 *  the session carries is the email they paid with. Walk the auth users for it;
 *  the base is small and this runs once per sale. */
async function findUserIdByEmail(
  supabase: ReturnType<typeof createClient>,
  email: string,
): Promise<string | null> {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (error || !data?.users?.length) return null;
    const hit = data.users.find((u) => (u.email || "").toLowerCase() === email);
    if (hit) return hit.id;
    if (data.users.length < 1000) return null;
  }
  return null;
}

Deno.serve(async (req) => {
  let rawBody: string;
  try {
    rawBody = await req.text();
  } catch {
    return json({ error: "unreadable body" }, 400);
  }

  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  if (!stripeKey) return json({ error: "card checkout is not configured" }, 503);
  const stripe = new Stripe(stripeKey, {
    httpClient: Stripe.createFetchHttpClient(),
  });

  const signature = req.headers.get("stripe-signature");
  if (!signature) return json({ error: "missing signature" }, 400);

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      rawBody,
      signature,
      Deno.env.get("STRIPE_WEBHOOK_SECRET")!,
      undefined,
      Stripe.createSubtleCryptoProvider(),
    );
  } catch (err) {
    return json({ error: `signature verification failed: ${String((err as Error)?.message || err)}` }, 400);
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  try {
    // Founding Member referral fee: 50% of each paid invoice for 12 months from the first one.
    if (event.type === "invoice.paid") {
      const inv = event.data.object as any;
      const subId = inv?.parent?.subscription_details?.subscription || inv?.subscription || "";
      if (subId && inv.amount_paid > 0) {
        const sub = await stripe.subscriptions.retrieve(String(subId));
        const ref = String(sub.metadata?.ref_code || "");
        const buyer = String(sub.metadata?.user_id || "");
        const withinYear = Date.now() / 1000 - sub.created < 366 * 86400;
        if (ref && withinYear) {
          const { data: partner } = await supabase.from("partners").select("id,user_id").eq("partner_code", ref).maybeSingle();
          if (partner && partner.user_id !== buyer) {
            const { data: owner } = await supabase.auth.admin.getUserById(partner.user_id);
            const email = owner?.user?.email?.toLowerCase();
            const { data: seat } = email
              ? await supabase.from("founding_applications").select("status").eq("email", email).in("status", ["RESERVED", "INSCRIBED"]).maybeSingle()
              : { data: null };
            if (seat) {
              // Net = amount paid minus tax; Stripe fees are not deducted here and are reconciled at monthly settlement.
              const net = Math.max(0, (inv.amount_paid - (inv.tax ?? 0)) / 100);
              await supabase.from("partner_referrals").upsert({
                partner_id: partner.id,
                referred_user_id: buyer || null,
                referred_email: String(inv.customer_email || ""),
                status: "pending",
                gross_amount: net,
                currency: inv.currency,
                commission_amount: Math.round(net * 50) / 100,
                stripe_ref: String(inv.id),
              }, { onConflict: "stripe_ref", ignoreDuplicates: true });
            }
          }
        }
      }
    }
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.mode === "subscription") {
        // A Payment Link session carries no metadata, so the tier is read from the
        // price the buyer actually paid. A price we do not provision is never
        // guessed into a paid tier.
        let tier = session.metadata?.tier || "";
        if (!tier && session.subscription) {
          const sub = await stripe.subscriptions.retrieve(String(session.subscription));
          tier = tierForPriceId(sub.items?.data?.[0]?.price?.id) ?? "";
        }
        if (!tier) {
          console.error("checkout completed on a price this account does not provision", String(session.id));
          return json({ received: true, provisioned: false, reason: "unmapped price" });
        }

        // The advertised door is "pay by card, no account": the buyer is whoever
        // paid, identified by the email on the session.
        const email = String(session.customer_details?.email || session.customer_email || "").toLowerCase();
        let userId = session.metadata?.user_id || "";
        if (!userId && email) {
          userId = (await findUserIdByEmail(supabase, email)) ?? "";
          if (!userId) {
            const { data: created, error: createErr } = await supabase.auth.admin.createUser({
              email,
              email_confirm: true,
            });
            if (createErr || !created?.user?.id) {
              console.error("could not attach a paid session to an account", createErr?.message ?? "no user");
              // A paid session must not be lost: 500 makes Stripe retry until it lands.
              return json({ error: "buyer account could not be attached" }, 500);
            }
            userId = created.user.id;
          }
        }
        if (!userId) {
          console.error("checkout completed with no buyer identity", String(session.id));
          return json({ error: "no buyer identity on the session" }, 500);
        }

        const dailyLimit = TIER_DAILY_LIMIT[tier] ?? FREE_DAILY_LIMIT;
        await supabase.from("notary_subscriptions").upsert({
          user_id: userId,
          tier,
          daily_limit: dailyLimit,
          stripe_customer_id: String(session.customer ?? ""),
          stripe_subscription_id: String(session.subscription ?? ""),
          status: "active",
          updated_at: new Date().toISOString(),
        }, { onConflict: "user_id" });

        // What was paid for is live the moment the payment lands. The buyer must
        // not have to sign in and click anything to receive the capacity.
        await supabase.from("notary_api_keys")
          .update({
            tier,
            daily_limit: dailyLimit,
            stripe_subscription_id: session.subscription ? String(session.subscription) : null,
          })
          .eq("user_id", userId)
          .eq("revoked", false);
      }
    } else if (
      event.type === "customer.subscription.deleted" ||
      event.type === "invoice.payment_failed"
    ) {
      const sub = event.data.object as Stripe.Subscription | { subscription?: string; parent?: { subscription_details?: { subscription?: string } } };
      // Resolve the Stripe subscription id from either event shape.
      let subId = "";
      if (event.type === "customer.subscription.deleted") {
        subId = (event.data.object as Stripe.Subscription).id;
      } else {
        const inv = event.data.object as { parent?: { subscription_details?: { subscription?: string } } };
        subId = inv?.parent?.subscription_details?.subscription || "";
      }
      if (subId) {
        const { data: row } = await supabase
          .from("notary_subscriptions")
          .select("user_id,status")
          .eq("stripe_subscription_id", subId)
          .maybeSingle();
        if (row) {
          const newStatus = event.type === "customer.subscription.deleted" ? "canceled" : "past_due";
          await supabase.from("notary_subscriptions")
            .update({ status: newStatus, updated_at: new Date().toISOString() })
            .eq("user_id", row.user_id);
          if (newStatus === "canceled") {
            // Paid keys lose their elevated limit; the commons stays free.
            await supabase.from("notary_api_keys")
              .update({ tier: "free", daily_limit: FREE_DAILY_LIMIT })
              .eq("stripe_subscription_id", subId);
          }
          // Automatic, polite notice — no operator action needed.
          try {
            const { data: u } = await supabase.auth.admin.getUserById(row.user_id);
            const to = u?.user?.email;
            if (to) {
              const site = Deno.env.get("SITE_URL") ?? "https://ai-governance-standard.com";
              const html = newStatus === "canceled"
                ? `<p>Your APEX PSI paid plan has ended. Your API keys keep working on the free allowance (${FREE_DAILY_LIMIT} receipts per day). Every receipt you already sealed stays verifiable forever.</p><p>Resubscribe any time: <a href="${site}/upgrade">${site}/upgrade</a></p>`
                : `<p>A payment for your APEX PSI plan did not go through. Please update your payment method to keep your higher limit: <a href="${site}/upgrade">${site}/upgrade</a></p>`;
              const noticeSent = await sendMail(to, newStatus === "canceled" ? "Your APEX PSI plan has ended" : "APEX PSI payment issue", html);
              if (!noticeSent) {
                console.error(`subscription notice email FAILED for user ${row.user_id} (${newStatus})`);
                const alerted = await sendMail(
                  OPERATOR_EMAIL,
                  `PSI subscription notice FAILED (${newStatus})`,
                  `<p>The ${newStatus} notice email for user ${row.user_id} could not be delivered.</p>`,
                );
                if (!alerted) console.error("subscription notice failure alert ALSO failed for user", row.user_id);
              }
            }
          } catch (e) { console.error("downgrade notice failed", String(e)); }
        }
      }
    }

    return json({ received: true });
  } catch (err) {
    return json({ error: String((err as Error)?.message || err) }, 500);
  }
});
