// Fixed sorting rules for incoming mail. Pure: no network, no AI, no Deno API.
// Order matters: automated → sensitive → pack → general.

export type InboundClass = "automated" | "sensitive" | "pack" | "general";

export interface InboundMessage {
  from: string;
  subject: string;
  text: string;
  /** Header names lower-cased. */
  headers: Record<string, string>;
}

const OWN_DOMAINS = ["apex-infrastructure.com", "ai-governance-standard.com"];

const AUTOMATED_LOCAL =
  /^(no[-_.]?reply|do[-_.]?not[-_.]?reply|donotreply|mailer[-_.]?daemon|postmaster|bounces?|notifications?|notify|newsletters?|news|marketing|mailer|auto[-_.]?reply|autoresponder|alerts?|updates?)([-+_.].*)?$/i;

const AUTOMATED_SUBJECT =
  /^\s*(auto(matic)?[- ]?reply|autoreply|out of (the )?office|ooo\b|undeliverable|undelivered|delivery (status )?notification|mail delivery (failed|subsystem)|returned mail|failure notice)/i;

const SENSITIVE =
  /\b(legal|lawyers?|attorneys?|solicitors?|counsel|lawsuit|litigation|sued?|suing|subpoena|court|tribunal|cease and desist|infring\w*|liabilit\w*|indemni\w*|contracts?|agreements?|msa|nda|terms and conditions|terms of (service|use|business)|(partnership|commercial|payment|licen[cs]e) terms|invoices?|refunds?|payments?|billing|charged?|quotes?|quotation|discounts?|royalt\w*|invest\w*|funding|acquisitions?|acquire|equity|valuation|partners?|partnerships?|resellers?|distributors?|licen[cs]\w*|complain\w*|disputes?|chargebacks?|fraud\w*|scams?|press|journalists?|reporters?|media|interviews?|newspaper|broadcast\w*|governments?|ministry|minister|regulators?|regulatory authority|commission|authority|agency|parliament|senate|congress|police|law enforcement|gdpr|data protection|data subject|erasure|privacy request|vulnerabilit\w*|data breach)\b/i;

const SENSITIVE_SENDER = /(\.gov(\.[a-z]{2})?|\.gouv\.fr|\.gc\.ca|\.mil|europa\.eu|\.int)$/i;

const PACK =
  /\b(article 50|art\.? ?50|compliance pack|the pack|pack links?|send (me |us )?(the |your |a )?(pack|documents?|documentation|spec|specification|guide|whitepaper|white paper)|documentation|whitepaper|white paper|technical spec(ification)?|clause mapping)\b/i;

export function addressOf(from: string): string {
  const m = from.match(/<([^<>\s]+@[^<>\s]+)>/);
  return (m ? m[1] : from).trim().toLowerCase();
}

export function isAutomated(m: InboundMessage): boolean {
  const h = m.headers;
  const addr = addressOf(m.from);
  const [local = "", domain = ""] = addr.split("@");
  if (!addr.includes("@")) return true;
  if (OWN_DOMAINS.some((d) => domain === d || domain.endsWith("." + d))) return true;
  const autoSubmitted = (h["auto-submitted"] ?? "").trim().toLowerCase();
  if (autoSubmitted && autoSubmitted !== "no") return true;
  if (/^(bulk|junk|list|auto_reply)$/i.test((h["precedence"] ?? "").trim())) return true;
  if (h["list-id"] || h["list-unsubscribe"] || h["x-auto-response-suppress"] || h["x-autoreply"] ||
    h["x-autorespond"] || h["x-loop"] || h["feedback-id"]) return true;
  if ((h["return-path"] ?? "").trim() === "<>") return true;
  if (AUTOMATED_LOCAL.test(local)) return true;
  if (AUTOMATED_SUBJECT.test(m.subject)) return true;
  return false;
}

export function classifyInbound(m: InboundMessage): InboundClass {
  if (isAutomated(m)) return "automated";
  const content = `${m.subject}\n${m.text}`;
  const domain = addressOf(m.from).split("@")[1] ?? "";
  if (SENSITIVE_SENDER.test(domain) || SENSITIVE.test(content)) return "sensitive";
  if (PACK.test(content)) return "pack";
  return "general";
}

export const AUTO_REPLY_WINDOW_MS = 24 * 60 * 60 * 1000;

/** At most one automatic reply per sender per 24 hours. */
export function mayAutoReply(cls: InboundClass, lastAutoReplyAt: Date | null, now: Date): boolean {
  if (cls === "automated") return false;
  if (!lastAutoReplyAt) return true;
  return now.getTime() - lastAutoReplyAt.getTime() >= AUTO_REPLY_WINDOW_MS;
}
