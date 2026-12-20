// The EU AI Act Article 50 Compliance Pack email, shared by lead capture,
// the owed-pack runner and inbound pack requests.
import { escapeHtml } from "./caller.ts";

export const SITE = "https://ai-governance-standard.com";

// The Article 50 pack links, exactly as they appear in the pack email below.
export const PACK_LINKS = [
  `${SITE}/spec`,
  `${SITE}/eu-ai-act`,
  `${SITE}/inband`,
  `${SITE}/.well-known/apex-psi-trust-anchor.json`,
  `${SITE}/pramaan`,
  `${SITE}/api`,
];

export const PACK_LIST_HTML = `
        <ul style="line-height:1.9">
          <li><strong>Full technical specification</strong> — canonicalization, hybrid Ed25519 + ML-DSA-65 signatures, receipt schema, threat model and stated limitations: <a href="${SITE}/spec">${SITE}/spec</a></li>
          <li><strong>EU AI Act Article 50 clause mapping</strong> — requirement by requirement: <a href="${SITE}/eu-ai-act">${SITE}/eu-ai-act</a></li>
          <li><strong>In-band marking and detection</strong> — JUMBF-framed in-band PSI manifest embedding you can test on your own file: <a href="${SITE}/inband">${SITE}/inband</a></li>
          <li><strong>Public trust anchor</strong> — verify our signatures offline: <a href="${SITE}/.well-known/apex-psi-trust-anchor.json">trust anchor JSON</a></li>
          <li><strong>Seal a file yourself</strong> (client-side, nothing uploaded): <a href="${SITE}/pramaan">${SITE}/pramaan</a></li>
        </ul>`;

export function packEmail(name: string | null): { subject: string; html: string } {
  const greeting = name ? `Hi ${escapeHtml(name)},` : "Hi,";
  return {
    subject: "Your EU AI Act Article 50 Compliance Pack",
    html: `
      <div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;max-width:560px;margin:0 auto;color:#111">
        <p style="font-size:12px;letter-spacing:2px;color:#9a7b2f;margin:0 0 16px">APEX PSI · PROOF OF STATEFUL INTEGRITY</p>
        <p>${greeting}</p>
        <p>Here is the Article 50 pack you asked for. Everything below is public, open to read and verifiable by you directly.</p>${PACK_LIST_HTML}
        <p>The verification code is MIT-licensed and readable in the public repository; the sealing engine is free to use under the APEX engine licence. The protocol is described in IETF Internet-Draft <strong>draft-singh-psi-agent</strong>, revision 04 — an individual submission, not an approved standard. If you want to route your own systems through it, the API docs are at <a href="${SITE}/api">${SITE}/api</a>.</p>
        <p style="color:#666;font-size:13px">You received this because you requested the pack at ${SITE}. Reply "remove" and you will not hear from us again.</p>
      </div>`,
  };
}
