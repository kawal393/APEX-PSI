import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isInternalCall, escapeHtml } from "../_shared/caller.ts";
import { deliver, logFailedSend, OPERATOR_EMAIL } from "../_shared/mail.ts";
import { isExhausted, isRetryDue, MAX_ATTEMPTS } from "../_shared/mail-policy.ts";
import { packEmail } from "../_shared/pack.ts";

// The autonomous queue runner, called every 15 minutes by the scheduler.
// 1. Sends every follow-up row that is due.
// 2. Retries failed rows with growing gaps, five attempts at most, and alerts
//    the operator when a row uses its last attempt.
// 3. Delivers the Article 50 pack to every captured lead that has no
//    successful pack send on record, under the same retry rules.
// Attempts are counted from the email_sends log, so a row is "sent" only when
// Resend really accepted it.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

type Db = ReturnType<typeof createClient>;
interface Attempts { count: number; last: Date | null; lastError: string | null }

async function alertExhausted(what: string, recipient: string, lastError: string | null) {
  await deliver({
    to: OPERATOR_EMAIL,
    flow: "operator-alert",
    subject: `APEX PSI email could not be delivered after ${MAX_ATTEMPTS} attempts: ${recipient}`,
    html: `<p><strong>${escapeHtml(what)}</strong> to ${escapeHtml(recipient)} failed on all ${MAX_ATTEMPTS} attempts and will not be tried again.</p><p><strong>Last error:</strong> ${escapeHtml((lastError ?? "unknown").slice(0, 800))}</p>`,
  });
}

async function dripAttempts(db: Db, ids: string[]): Promise<Map<string, Attempts>> {
  const map = new Map<string, Attempts>();
  if (ids.length === 0) return map;
  const { data, error } = await db.from("email_sends")
    .select("drip_id, created_at, error")
    .in("drip_id", ids).eq("flow", "drip")
    .order("created_at", { ascending: true }).limit(1000);
  if (error) throw error;
  for (const r of (data ?? []) as { drip_id: string; created_at: string; error: string | null }[]) {
    const a = map.get(r.drip_id) ?? { count: 0, last: null, lastError: null };
    a.count++; a.last = new Date(r.created_at); a.lastError = r.error;
    map.set(r.drip_id, a);
  }
  return map;
}

async function processDrips(db: Db, supabaseUrl: string, supabaseKey: string, now: Date) {
  const nowIso = now.toISOString();
  const [pending, failed] = await Promise.all([
    db.from("drip_queue").select("*").eq("status", "pending").lte("send_at", nowIso).order("send_at").limit(50),
    db.from("drip_queue").select("*").eq("status", "failed").order("send_at").limit(100),
  ]);
  if (pending.error) throw pending.error;
  if (failed.error) throw failed.error;
  // deno-lint-ignore no-explicit-any
  const rows = [...(pending.data ?? []), ...(failed.data ?? [])] as any[];
  const attempts = await dripAttempts(db, rows.map((r) => r.id));

  let sent = 0, failedCount = 0, retried = 0, exhausted = 0, waiting = 0;
  for (const drip of rows) {
    const a = attempts.get(drip.id) ?? { count: 0, last: null, lastError: null };
    if (drip.status === "failed") {
      if (a.count >= MAX_ATTEMPTS) continue;
      if (!isRetryDue(a.count, a.last, now)) { waiting++; continue; }
      retried++;
    }
    const attempt = a.count + 1;
    const logOpts = {
      to: drip.lead_email, subject: `Follow-up step ${drip.drip_index + 1}`, html: "",
      flow: "drip", dripId: drip.id, attempt,
    };
    let ok = false;
    let detail: string | null = null;
    try {
      const res = await fetch(`${supabaseUrl}/functions/v1/lead-drip`, {
        method: "POST",
        headers: { Authorization: `Bearer ${supabaseKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          lead_email: drip.lead_email,
          lead_name: drip.lead_name,
          lead_company: drip.lead_company,
          conversation_id: drip.conversation_id,
          drip_index: drip.drip_index,
          drip_id: drip.id,
          attempt,
        }),
      });
      const text = await res.text();
      let body: { success?: boolean; logged?: boolean; detail?: string; resend_message_id?: string } | null = null;
      try { body = JSON.parse(text); } catch { /* non-JSON body */ }
      // Sent only when lead-drip reports a real Resend message id.
      ok = res.ok && body?.success === true && typeof body?.resend_message_id === "string";
      if (!ok) {
        detail = body?.detail ?? `lead-drip HTTP ${res.status}: ${text.slice(0, 500)}`;
        if (!body?.logged) await logFailedSend(logOpts, detail);
      }
    } catch (e) {
      detail = e instanceof Error ? e.message : String(e);
      await logFailedSend(logOpts, detail);
    }

    if (ok) {
      await db.from("drip_queue").update({ status: "sent", sent_at: new Date().toISOString() }).eq("id", drip.id);
      sent++;
    } else {
      console.error(`drip ${drip.id} (step ${drip.drip_index}) attempt ${attempt} failed:`, detail);
      // A row that used its last attempt leaves the retry set for good.
      await db.from("drip_queue").update({ status: isExhausted(attempt) ? "exhausted" : "failed" }).eq("id", drip.id);
      failedCount++;
      if (isExhausted(attempt)) {
        exhausted++;
        await alertExhausted(`Follow-up email step ${drip.drip_index + 1}`, drip.lead_email, detail);
      }
    }
  }
  return { due: rows.length - waiting, sent, failed: failedCount, retried, exhausted, waiting };
}

// The system's own self-test lead is not a person waiting for a pack.
const isSelfTest = (email: string) => /^selftest\+/i.test(email);

async function deliverOwedPacks(db: Db, now: Date) {
  // Page through every lead, newest ties broken by id, so no lead is left out.
  const byEmail = new Map<string, string | null>();
  for (let from = 0; ; from += 1000) {
    const { data: leads, error } = await db.from("marketing_leads")
      .select("email, name").order("created_at", { ascending: true }).order("id", { ascending: true })
      .range(from, from + 999);
    if (error) throw error;
    const page = (leads ?? []) as { email: string; name: string | null }[];
    for (const l of page) {
      const email = l.email.trim().toLowerCase();
      if (!isSelfTest(email) && !byEmail.has(email)) byEmail.set(email, l.name);
    }
    if (page.length < 1000) break;
  }
  const emails = [...byEmail.keys()];
  if (emails.length === 0) return { owed: 0, sent: 0, failed: 0, exhausted: 0, waiting: 0 };

  // Read the pack history in small recipient batches (at most 5 failures and
  // a handful of successes each), so no batch reaches the response cap.
  const delivered = new Set<string>();
  const fails = new Map<string, Attempts>();
  for (let i = 0; i < emails.length; i += 50) {
    const { data: sends, error: sErr } = await db.from("email_sends")
      .select("recipient, status, created_at, error")
      .in("recipient", emails.slice(i, i + 50)).eq("flow", "pack")
      .order("created_at", { ascending: true }).order("id", { ascending: true }).limit(1000);
    if (sErr) throw sErr;
    for (const s of (sends ?? []) as { recipient: string; status: string; created_at: string; error: string | null }[]) {
      if (s.status === "sent") { delivered.add(s.recipient); continue; }
      const a = fails.get(s.recipient) ?? { count: 0, last: null, lastError: null };
      a.count++; a.last = new Date(s.created_at); a.lastError = s.error;
      fails.set(s.recipient, a);
    }
  }

  let owed = 0, sent = 0, failed = 0, exhausted = 0, waiting = 0;
  for (const email of emails) {
    if (delivered.has(email)) continue;
    const a = fails.get(email) ?? { count: 0, last: null, lastError: null };
    if (a.count >= MAX_ATTEMPTS) continue;
    owed++;
    if (!isRetryDue(a.count, a.last, now)) { waiting++; continue; }
    const attempt = a.count + 1;
    const { subject, html } = packEmail(byEmail.get(email) ?? null);
    const r = await deliver({ to: email, subject, html, flow: "pack", attempt });
    if (r.ok) sent++;
    else {
      failed++;
      if (isExhausted(attempt)) {
        exhausted++;
        await alertExhausted("The Article 50 pack", email, r.error);
      }
    }
  }
  return { owed, sent, failed, exhausted, waiting };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  // Internal only: the scheduler or another backend function.
  if (!isInternalCall(req)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const db = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
    const now = new Date();

    const drips = await processDrips(db, supabaseUrl, supabaseKey, now);
    const packs = await deliverOwedPacks(db, now);

    return new Response(JSON.stringify({ ran_at: now.toISOString(), drips, packs }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("process-drip-queue error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
