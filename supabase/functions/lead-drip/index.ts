import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isServiceCall, escapeHtml, EMAIL_RE } from "../_shared/caller.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const TARGET_EMAIL = "apex.manraj888@gmail.com";

const DRIP_EMAILS = [
  {
    delayMs: 0, // Immediate
    subject: "Your AI Compliance Journey Starts Now",
    html: (name: string, company: string) => `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:32px;background:#0a0b0f;color:#e8e0d0;">
        <div style="text-align:center;margin-bottom:24px;">
          <h1 style="color:#d4a017;margin:0;font-size:24px;">APEX PSI</h1>
          <p style="color:#8a7a5a;font-size:12px;margin-top:4px;">Provable Stateful Integrity</p>
        </div>
        <h2 style="color:#e8e0d0;font-size:20px;">Welcome${name ? `, ${name}` : ""}!</h2>
        <p style="color:#a89878;line-height:1.7;">Thank you for your interest in APEX. EU AI Act obligations phase in: prohibited-practice rules have applied since 2 February 2025, general-purpose model rules since 2 August 2025, and most high-risk duties from 2 August 2026, with some embedded-product deadlines at 2 August 2027${company ? ` - relevant to ${company}` : ""}.</p>
        <p style="color:#a89878;line-height:1.7;">Here's what sets APEX apart:</p>
        <ul style="color:#a89878;line-height:2;">
          <li><strong style="color:#e8e0d0;">Cryptographic Evidence</strong> — Not just audits: a hash, a signature and a Merkle proof you can check yourself.</li>
          <li><strong style="color:#e8e0d0;">Continuous Record</strong> — Every sealing is appended to a tamper-evident ledger; nothing is quietly edited.</li>
          <li><strong style="color:#e8e0d0;">Free to Check</strong> — Anyone can verify a published receipt with no account, no key and no payment.</li>
        </ul>
        <div style="text-align:center;margin:32px 0;">
          <a href="https://ai-governance-standard.com/assess" style="display:inline-block;padding:14px 32px;background:#d4a017;color:#0a0b0f;text-decoration:none;border-radius:8px;font-weight:bold;font-size:14px;">Get Your Free Compliance Score →</a>
        </div>
        <hr style="border:none;border-top:1px solid #1a1a2e;margin:32px 0;">
        <p style="color:#555;font-size:11px;text-align:center;">APEX PSI · EU AI Act Compliance Platform</p>
      </div>
    `,
  },
  {
    delayMs: 86400000, // 24 hours
    subject: "The €35M Question: Is Your AI Compliant?",
    html: (name: string, company: string) => `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:32px;background:#0a0b0f;color:#e8e0d0;">
        <div style="text-align:center;margin-bottom:24px;">
          <h1 style="color:#d4a017;margin:0;font-size:24px;">APEX PSI</h1>
        </div>
        <h2 style="color:#e8e0d0;font-size:20px;">${name ? `${name}, ` : ""}Did you know?</h2>
        <div style="background:#111118;border:1px solid #1a1a2e;border-radius:12px;padding:24px;margin:20px 0;">
          <p style="color:#ff4444;font-size:28px;font-weight:bold;margin:0;text-align:center;">€35,000,000</p>
          <p style="color:#a89878;text-align:center;margin-top:8px;">Maximum penalty under the EU AI Act's top tier (prohibited practices)<br><span style="color:#666;">or 7% of global annual revenue, whichever is higher</span></p>
        </div>
        <p style="color:#a89878;line-height:1.7;">Most companies are using <strong style="color:#e8e0d0;">annual audits</strong> — checking compliance once a year. That's like checking your smoke alarm once a year and hoping nothing burns down in between.</p>
        <p style="color:#a89878;line-height:1.7;">APEX uses <strong style="color:#d4a017;">Provable Stateful Integrity (PSI)</strong> to record evidence of compliance <em>cryptographically</em>: every state change is committed and anchored, and full evidence is produced when a record is challenged.</p>
        <div style="text-align:center;margin:32px 0;">
          <a href="https://ai-governance-standard.com/engine" style="display:inline-block;padding:14px 32px;background:#d4a017;color:#0a0b0f;text-decoration:none;border-radius:8px;font-weight:bold;font-size:14px;">Try the Free Verification Engine →</a>
        </div>
        <hr style="border:none;border-top:1px solid #1a1a2e;margin:32px 0;">
        <p style="color:#555;font-size:11px;text-align:center;">APEX PSI · EU AI Act Compliance Platform</p>
      </div>
    `,
  },
  {
    delayMs: 259200000, // 72 hours
    subject: "What the three modes actually do",
    html: (name: string, company: string) => `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:32px;background:#0a0b0f;color:#e8e0d0;">
        <div style="text-align:center;margin-bottom:24px;">
          <h1 style="color:#d4a017;margin:0;font-size:24px;">APEX PSI</h1>
        </div>
        <h2 style="color:#e8e0d0;font-size:20px;">${name ? `${name}, ` : ""}Ready to get compliant?</h2>
        <p style="color:#a89878;line-height:1.7;">No sales call sits between you and the record. What the platform offers:</p>
        <table style="width:100%;border-collapse:collapse;margin:20px 0;">
          <tr>
            <td style="padding:12px;border-bottom:1px solid #1a1a2e;">
              <strong style="color:#d4a017;">SHIELD Mode</strong><br>
              <span style="color:#a89878;font-size:13px;">Continuous background monitoring</span>
            </td>
          </tr>
          <tr>
            <td style="padding:12px;border-bottom:1px solid #1a1a2e;">
              <strong style="color:#d4a017;">SWORD Mode</strong><br>
              <span style="color:#a89878;font-size:13px;">Active compliance probes for pre-audit prep</span>
            </td>
          </tr>
          <tr>
            <td style="padding:12px;">
              <strong style="color:#d4a017;">JUDGE Mode</strong><br>
              <span style="color:#a89878;font-size:13px;">Adversarial technical review. It is not a regulatory inspection and Apex is not a regulator.</span>
            </td>
          </tr>
        </table>
        <p style="color:#a89878;line-height:1.7;">Sealing is free up to 100 records a day. API keys that raise the cap are <strong style="color:#e8e0d0;">free too — every hosted tier is free forever</strong>. Checking any published receipt is free for everyone, forever. Nothing that changes a finding, a result or a record is for sale.</p>
        <div style="text-align:center;margin:32px 0;">
          <a href="https://ai-governance-standard.com/engine" style="display:inline-block;padding:14px 32px;background:#d4a017;color:#0a0b0f;text-decoration:none;border-radius:8px;font-weight:bold;font-size:14px;">Run the free verification engine →</a>
        </div>
        <hr style="border:none;border-top:1px solid #1a1a2e;margin:32px 0;">
        <p style="color:#555;font-size:11px;text-align:center;">APEX PSI · ai-governance-standard.com<br>This sequence is three emails and then silence. To stop it sooner, write "unsubscribe" to business@apex-infrastructure.com.</p>
      </div>
    `,
  },
];

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  // Internal only: drip emails are sent by the lead pipeline holding the service key.
  if (!isServiceCall(req)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const { lead_email: rawEmail, lead_name, lead_company, conversation_id, drip_index } = await req.json();
    const lead_email = typeof rawEmail === "string" ? rawEmail.trim() : "";

    if (!lead_email || !EMAIL_RE.test(lead_email)) {
      return new Response(JSON.stringify({ error: "Missing lead_email" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const resendKey = Deno.env.get("RESEND_API_KEY");
    if (!resendKey) {
      return new Response(JSON.stringify({ error: "RESEND_API_KEY not configured" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const index = Number.isInteger(drip_index) && drip_index >= 0 ? drip_index : 0;
    if (index >= DRIP_EMAILS.length) {
      return new Response(JSON.stringify({ message: "Drip sequence complete" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const drip = DRIP_EMAILS[index];
    const name = escapeHtml(String(lead_name ?? "").slice(0, 120));
    const company = escapeHtml(String(lead_company ?? "").slice(0, 160));
    const rawName = String(lead_name ?? "").slice(0, 120);
    const rawCompany = String(lead_company ?? "").slice(0, 160);

    // Send the email
    const emailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "APEX PSI <onboarding@resend.dev>",
        to: [lead_email],
        subject: drip.subject,
        html: drip.html(name, company),
      }),
    });

    const emailData = await emailRes.json().catch(() => null);
    if (!emailRes.ok) {
      console.error(
        `Drip email ${index + 1} FAILED for ${lead_email}:`,
        emailRes.status,
        JSON.stringify(emailData).slice(0, 500),
      );
      return new Response(JSON.stringify({
        success: false,
        error: "Email delivery failed",
        resend_status: emailRes.status,
        resend_error: emailData,
      }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    console.log(`Drip email ${index + 1} sent:`, emailRes.status, emailData?.id ?? "");

    // Notify admin on first email
    if (index === 0) {
      const notifyRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "APEX PSI <onboarding@resend.dev>",
          to: [TARGET_EMAIL],
          subject: `🎯 New Lead Captured: ${lead_email.slice(0, 254)}`,
          html: `
            <h2>New Lead from APEX AI Chat</h2>
            <p><strong>Name:</strong> ${name || "Not provided"}</p>
            <p><strong>Email:</strong> ${escapeHtml(lead_email)}</p>
            <p><strong>Company:</strong> ${company || "Not provided"}</p>
            <p><strong>Conversation:</strong> ${escapeHtml(conversation_id || "N/A")}</p>
            <p>Drip sequence started. 3 emails will be sent over 3 days.</p>
          `,
        }),
      }).catch(() => null);
      if (!notifyRes || !notifyRes.ok) {
        console.error("lead-drip admin notify failed:", notifyRes?.status ?? "network error");
      }
    }

    // Schedule next drip if there is one
    if (index + 1 < DRIP_EMAILS.length) {
      const nextDrip = DRIP_EMAILS[index + 1];
      // Use Supabase pg_cron or just store for later processing
      // For now, we'll use a simple approach: store drip state in DB
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = createClient(supabaseUrl, supabaseKey);

      const { error: queueError } = await supabase.from("drip_queue").upsert({
        lead_email,
        lead_name: rawName,
        lead_company: rawCompany,
        conversation_id: conversation_id || null,
        drip_index: index + 1,
        send_at: new Date(Date.now() + nextDrip.delayMs).toISOString(),
        status: "pending",
      }, { onConflict: "lead_email,drip_index" });
      if (queueError) console.error("lead-drip: failed to schedule next drip:", queueError.message);
    }

    return new Response(JSON.stringify({ 
      success: true, 
      emailSent: index + 1,
      totalEmails: DRIP_EMAILS.length,
      nextEmailAt: index + 1 < DRIP_EMAILS.length 
        ? new Date(Date.now() + DRIP_EMAILS[index + 1].delayMs).toISOString() 
        : null,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("lead-drip error:", e);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
