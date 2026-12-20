// The three automatic replies. Each states published facts only and is signed APEX PSI.
import { FREE_DAILY_LIMIT, TIER_DAILY_LIMIT } from "./tiers.ts";

const SITE = "https://ai-governance-standard.com";
const wrap = (inner: string) =>
  `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;max-width:560px;margin:0 auto;color:#111;line-height:1.6">
<p style="font-size:12px;letter-spacing:2px;color:#9a7b2f;margin:0 0 16px">APEX PSI</p>${inner}
<p>APEX PSI</p>
<p style="color:#666;font-size:13px">This is an automatic reply to your message.</p></div>`;

export function acknowledgementReply(): string {
  return wrap(`
<p>Hello,</p>
<p>Your message has been received and is with the APEX PSI team.</p>`);
}

export function packReply(packListHtml: string): string {
  return wrap(`
<p>Hello,</p>
<p>Here are the links to the EU AI Act Article 50 pack. Each page is public and open to read.</p>${packListHtml}
<p>The API documentation is at <a href="${SITE}/api">${SITE}/api</a>.</p>`);
}

export function generalReply(): string {
  const n = (v: number) => v.toLocaleString("en-US");
  return wrap(`
<p>Hello,</p>
<p>Thank you for writing. Your message is on file with the APEX PSI team. Here are the published facts about APEX PSI.</p>
<p><strong>What it is.</strong> APEX PSI is a verification layer. It seals a record of an AI decision or a file as a signed receipt: a SHA-256 fingerprint, Ed25519 and ML-DSA-65 signatures, and an entry in a Merkle ledger. The protocol is described in IETF Internet-Draft draft-singh-psi, an individual submission. Specification: <a href="${SITE}/spec">${SITE}/spec</a></p>
<p><strong>How verification works.</strong> Anyone can check a receipt against the published trust anchor, online at <a href="${SITE}/verify">${SITE}/verify</a> or offline with the MIT-licensed verifier. Verification is free.</p>
<p><strong>Published tiers.</strong> Hosted sealing includes a free allowance of ${n(FREE_DAILY_LIMIT)} receipts per day. Pro covers ${n(TIER_DAILY_LIMIT.pro)} receipts per day and Ultra covers ${n(TIER_DAILY_LIMIT.ultra)} receipts per day. The current plans are listed at <a href="${SITE}/upgrade">${SITE}/upgrade</a>.</p>
<p>The API documentation is at <a href="${SITE}/api">${SITE}/api</a>.</p>`);
}
