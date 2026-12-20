// inbound-email — receives Resend's "email.received" webhook.
// Verifies the webhook signature, fetches the full message from Resend, stores
// it, sorts it by fixed rules and sends at most one automatic reply.
// Public endpoint: the signature check is the only way in.
import { adminClient, escapeHtml } from "../_shared/caller.ts";
import { deliver, FOOTER_HTML, OPERATOR_EMAIL } from "../_shared/mail.ts";
import { verifySvix } from "../_shared/svix-verify.ts";
import { addressOf, classifyInbound, mayAutoReply, type InboundClass } from "../_shared/inbound-classify.ts";
import { acknowledgementReply, generalReply, packReply } from "../_shared/inbound-templates.ts";
import { PACK_LIST_HTML } from "../_shared/pack.ts";

const INBOUND_DOMAIN = "inbound.apex-infrastructure.com";
const DEFAULT_INBOUND_ADDRESS = `hello@${INBOUND_DOMAIN}`;
const REPLY_FLOWS = ["inbound-ack", "inbound-pack", "inbound-general"];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const htmlToText = (html: string) =>
  html.replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const secret = Deno.env.get("RESEND_WEBHOOK_SECRET");
  const apiKey = Deno.env.get("RESEND_API_KEY");
  if (!secret || !apiKey) {
    console.error("inbound-email: RESEND_WEBHOOK_SECRET or RESEND_API_KEY not configured");
    return json({ error: "Not configured" }, 500);
  }

  const raw = await req.text();
  const valid = await verifySvix({
    secret,
    id: req.headers.get("svix-id"),
    timestamp: req.headers.get("svix-timestamp"),
    signature: req.headers.get("svix-signature"),
    body: raw,
  });
  if (!valid) return json({ error: "Invalid signature" }, 401);

  let event: { type?: string; data?: { email_id?: string } };
  try { event = JSON.parse(raw); } catch { return json({ error: "Invalid body" }, 400); }
  if (event.type !== "email.received") return json({ ignored: true });
  const emailId = event.data?.email_id;
  if (typeof emailId !== "string" || !/^[0-9a-f-]{16,64}$/i.test(emailId)) return json({ error: "Missing email_id" }, 400);

  const db = adminClient();
  const { data: existing } = await db.from("inbound_emails").select("id").eq("resend_email_id", emailId).maybeSingle();
  if (existing) return json({ duplicate: true });

  // Fetch the full message; the webhook carries only metadata.
  const res = await fetch(`https://api.resend.com/emails/receiving/${emailId}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 500);
    console.error(`inbound-email: fetch of ${emailId} failed [${res.status}]: ${detail}`);
    return json({ error: "Could not fetch message", status: res.status }, 502);
  }
  const mail = await res.json();

  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(mail.headers ?? {})) headers[k.toLowerCase()] = String(v);
  const from = String(mail.from ?? "");
  const sender = addressOf(from);
  const toList: string[] = Array.isArray(mail.to) ? mail.to.map(String) : [];
  const ourAddress = toList.map(addressOf).find((a) => a.endsWith("@" + INBOUND_DOMAIN)) ?? DEFAULT_INBOUND_ADDRESS;
  const subject = String(mail.subject ?? "").replace(/[\r\n]+/g, " ").slice(0, 300);
  const text = (typeof mail.text === "string" && mail.text.trim() ? mail.text : htmlToText(String(mail.html ?? ""))).slice(0, 100_000);
  const messageId = typeof mail.message_id === "string" && mail.message_id ? mail.message_id : null;

  const { data: row, error: insErr } = await db.from("inbound_emails").insert({
    resend_email_id: emailId,
    message_id: messageId,
    from_address: sender,
    to_address: toList.join(", ").slice(0, 1000) || ourAddress,
    subject,
    body: text,
    received_at: typeof mail.created_at === "string" ? mail.created_at : new Date().toISOString(),
    status: "received",
  }).select("id").single();
  if (insErr || !row) {
    if (insErr?.code === "23505") return json({ duplicate: true });
    console.error("inbound-email: insert failed:", insErr?.message);
    return json({ error: "Could not store message" }, 500);
  }
  const inboundId = row.id as string;

  // A sender that fails DMARC may be forged: store it, never answer it.
  const forged = mail.authentication?.dmarc === "fail" ||
    /\bdmarc\s*=\s*fail\b/i.test(headers["authentication-results"] ?? "");
  const cls: InboundClass = forged ? "automated" : classifyInbound({ from, subject, text, headers });

  let forwarded = false;
  if (cls === "sensitive") {
    const fwd = await deliver({
      to: OPERATOR_EMAIL,
      flow: "inbound-forward",
      inboundId,
      replyTo: sender,
      subject: `Fwd (needs you): ${subject || "(no subject)"} — from ${sender}`,
      html: `<p><strong>From:</strong> ${escapeHtml(from)}<br><strong>To:</strong> ${escapeHtml(toList.join(", "))}<br><strong>Subject:</strong> ${escapeHtml(subject)}</p><p>The sender received only an acknowledgement. Reply to this email to answer them directly.</p><hr><pre style="white-space:pre-wrap;font-family:inherit">${escapeHtml(text.slice(0, 50_000))}</pre>`,
    });
    forwarded = fwd.ok;
  }

  let status = "ignored";
  let replyId: string | null = null;
  if (cls !== "automated") {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data: last } = await db.from("email_sends").select("created_at")
      .eq("recipient", sender).in("flow", REPLY_FLOWS).eq("status", "sent").gte("created_at", since)
      .order("created_at", { ascending: false }).limit(1);
    const lastAt = last && last.length ? new Date(last[0].created_at as string) : null;

    if (!mayAutoReply(cls, lastAt, new Date())) {
      status = "rate_limited";
    } else {
      const html = cls === "sensitive" ? acknowledgementReply()
        : cls === "pack" ? packReply(PACK_LIST_HTML)
        : generalReply();
      const replyHeaders: Record<string, string> = {
        "Auto-Submitted": "auto-replied",
        "X-Auto-Response-Suppress": "All",
      };
      if (messageId) { replyHeaders["In-Reply-To"] = messageId; replyHeaders["References"] = messageId; }
      const reply = await deliver({
        to: sender,
        flow: cls === "sensitive" ? "inbound-ack" : cls === "pack" ? "inbound-pack" : "inbound-general",
        inboundId,
        replyTo: ourAddress,
        headers: replyHeaders,
        subject: /^re:/i.test(subject) ? subject : `Re: ${subject || "your message to APEX PSI"}`,
        html: html + FOOTER_HTML,
      });
      replyId = reply.id;
      status = reply.ok ? (cls === "sensitive" ? "acknowledged" : "replied") : "reply_failed";
      if (!reply.ok) {
        await deliver({
          to: OPERATOR_EMAIL,
          flow: "operator-alert",
          inboundId,
          subject: `APEX PSI automatic reply FAILED to ${sender}`,
          html: `<p>The automatic reply to ${escapeHtml(sender)} (subject: ${escapeHtml(subject)}) was not sent: ${escapeHtml((reply.error ?? "").slice(0, 500))}</p>`,
        });
      }
    }
  }

  await db.from("inbound_emails").update({
    class: forged ? "unauthenticated" : cls,
    status,
    reply_message_id: replyId,
    forwarded_to_operator: forwarded,
  }).eq("id", inboundId);

  return json({ stored: true, class: forged ? "unauthenticated" : cls, status });
});
