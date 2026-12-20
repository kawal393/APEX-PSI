// Shared transactional mailer. Every send goes out from the branded address,
// returns Resend's message id or the exact error, and is written to the
// email_sends log. A send is reported as sent only on a real Resend success.
import { adminClient } from "./caller.ts";
import { resultFromResend, type MailResult } from "./mail-policy.ts";

export type { MailResult };

export const OPERATOR_EMAIL = "kawaljeet.singh3008@gmail.com";
export const FROM_EMAIL = "noreply@apex-infrastructure.com";
const DEFAULT_FROM_NAME = "APEX PSI";

export const FOOTER_HTML =
  `<p style="font-size:11px;color:#888;margin-top:24px">Operated by ROCKYFILMS888 PTY LTD trading as Apex Intelligence Empire (ABN 71 672 237 795). Not a nation, state, government or sovereign entity; confers no citizenship. Nothing here is legal or financial advice.</p>`;

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export interface DeliverOptions {
  to: string;
  subject: string;
  html: string;
  /** Which flow this email belongs to, shown in the sends log. */
  flow: string;
  fromName?: string;
  replyTo?: string;
  headers?: Record<string, string>;
  attempt?: number;
  dripId?: string | null;
  inboundId?: string | null;
}

async function logSend(o: DeliverOptions, result: MailResult): Promise<void> {
  try {
    const { error } = await adminClient().from("email_sends").insert({
      recipient: o.to,
      subject: o.subject.slice(0, 500),
      flow: o.flow,
      resend_message_id: result.id,
      status: result.ok ? "sent" : "failed",
      error: result.error,
      attempt: o.attempt ?? 1,
      drip_id: o.dripId ?? null,
      inbound_id: o.inboundId ?? null,
    });
    if (error) console.error("email_sends log insert failed:", error.message);
  } catch (e) {
    console.error("email_sends log insert threw:", e instanceof Error ? e.message : String(e));
  }
}

/** Sends one email through Resend and records the outcome. */
export async function deliver(o: DeliverOptions): Promise<MailResult> {
  const key = Deno.env.get("RESEND_API_KEY");
  let result: MailResult;
  if (!key) {
    result = { ok: false, id: null, error: "RESEND_API_KEY not configured" };
  } else {
    try {
      const payload: Record<string, unknown> = {
        from: `${o.fromName ?? DEFAULT_FROM_NAME} <${FROM_EMAIL}>`,
        to: [o.to],
        subject: o.subject,
        html: o.html,
      };
      if (o.replyTo) payload.reply_to = o.replyTo;
      if (o.headers) payload.headers = o.headers;
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      result = resultFromResend(r.status, await r.text());
    } catch (e) {
      result = { ok: false, id: null, error: `network error: ${e instanceof Error ? e.message : String(e)}` };
    }
  }
  if (!result.ok) console.error(`mail FAILED [${o.flow}] to ${o.to}: ${result.error}`);
  await logSend(o, result);
  return result;
}

/** Records a failure that happened before any send was attempted. */
export async function logFailedSend(o: DeliverOptions, error: string): Promise<void> {
  await logSend(o, { ok: false, id: null, error });
}

/** Simple system mail with the statutory footer. Returns true only on a real send. */
export async function sendMail(to: string, subject: string, html: string, flow = "system"): Promise<boolean> {
  const r = await deliver({ to, subject, html: html + FOOTER_HTML, flow });
  return r.ok;
}

/** Returns the banned terms found in text (case-insensitive). */
export function findBanned(text: string, banned: string[]): string[] {
  const t = text.toLowerCase();
  return banned.filter((b) => b && t.includes(b.toLowerCase()));
}
