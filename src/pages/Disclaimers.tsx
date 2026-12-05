import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { OPERATOR_LINE } from "@/config/founding";

const PRINCIPLES = [
  {
    title: "We do not validate content.",
    body:
      "A seal proves that specific data existed at a specific time. It does not prove that data is true, legal, safe, or unmodified elsewhere.",
  },
  {
    title: "We are not a law firm.",
    body:
      "Nothing on this site constitutes legal advice. Consult qualified counsel for your specific jurisdiction.",
  },
  {
    title: "We are not a certification body.",
    body:
      "No claim, badge, or receipt implies endorsement, approval, or conformity assessment.",
  },
  {
    title: "Verify everything independently.",
    body:
      "The reference implementation is open-source. Recompute every receipt yourself. Trust math, not servers.",
  },
  {
    title: "We are stewards, not owners.",
    body:
      "The protocol belongs to the public. MIT-licensed verification. Forkable. Auditable. Independent.",
  },
];

const DETAILS = [
  {
    title: "What a seal certifies",
    body:
      "A seal certifies one thing, exactly: the artefact bytes and declared context that were submitted, in that state, recorded in the APEX PSI ledger at the time the ledger records. It certifies nothing about whether the contents are true, accurate, lawful or complete, nothing about the identity of the person who submitted them, and nothing about compliance with any law or standard.",
  },
  {
    title: "Tamper-evident, by construction",
    body:
      "A seal is tamper-evident, not tamper-proof: change one byte and the digest and the signatures no longer check. No seal carries a guarantee against future cryptographic breakage, compromise or loss of a signing key, server failure, or loss of the underlying artefact. Keep your own copies — the receipt tells you whether a copy still matches what was sealed.",
  },
  {
    title: "Timestamps",
    body:
      "A seal's time is the ledger's time: the moment of sealing is recorded in the ledger, committed under an RFC 6962 Merkle root, and batches of the ledger are anchored to the Bitcoin blockchain through OpenTimestamps. Anchoring runs as a separate, later step; the receipt states its anchor state exactly, and a pending anchor is shown as pending.",
  },
  {
    title: "Partial submissions",
    body:
      "A seal covers exactly what was submitted — no more. Material can be omitted or redacted before sealing, and the seal is silent about anything that was not put to it. A sealed pack is evidence of the record it holds, never evidence that a record is complete.",
  },
  {
    title: "The gate, and everything outside it",
    body:
      "Inside the Firebreak gate, a mandate is enforced before execution: an action beyond its limit is refused, an authorisation is single-use, and a replayed authorisation is rejected. A receipt or envelope records the systems that routed through it; it says nothing about systems that never did. A mandate record does not judge whether the mandate itself was wise or lawful, and a signature alone does not establish who holds the key that made it.",
  },
  {
    title: "Specification and software status",
    body:
      "The PSI specifications are filed as Internet-Drafts with the IETF, and the filed texts are published on this site word for word. The independent verifier is open source under the MIT licence, so any holder can recompute a receipt without us. The hosted sealing service is operated by APEX PSI under its licence terms.",
  },
  {
    title: "Scope of service",
    body:
      "APEX PSI provides cryptographic evidence tooling. It does not provide legal, regulatory or financial advice, and it is not a certification, conformity-assessment, auditing, insurance or guarantee service. A seal carries no promise that a court, regulator or any other body will admit it or give it weight; that judgement belongs to them.",
  },
  {
    title: "Keys and cryptography",
    body:
      "Every signature rests on keys, and on the strength of the algorithms named on the receipt. A key can be lost, and a compromised key can sign what its holder did not intend. Whoever holds a key controls what it signs — guard your keys as you would a signature stamp, and check which key signed any receipt you rely on.",
  },
  {
    title: "Provided as-is",
    body:
      "The services are provided \u201cas is\u201d and \u201cas available\u201d. To the maximum extent permitted by law, APEX PSI disclaims all warranties, express or implied, including merchantability, fitness for a particular purpose and non-infringement. Nothing in these disclaimers excludes or limits liability that cannot be excluded under Australian Consumer Law or other mandatory legislation.",
  },
  {
    title: "Your responsibility",
    body:
      "You are responsible for what you seal, for the context you declare with it, for your keys, and for the conclusions you draw from a receipt. A receipt settles what was recorded; what it means in your matter is your call to make, with your own advisers.",
  },
];

const Disclaimers = () => (
  <>
    <Helmet>
      <title>Important Disclaimers — Apex PSI</title>
      <meta
        name="description"
        content="What an APEX PSI seal does and does not prove: existence and integrity at a point in time, no content validation, no legal advice, no certification."
      />
      <link rel="canonical" href="https://www.ai-governance-standard.com/disclaimers" />
      <meta property="og:title" content="Important Disclaimers — Apex PSI" />
      <meta
        property="og:description"
        content="A seal proves existence and integrity at a point in time. It does not validate content."
      />
      <meta property="og:url" content="https://www.ai-governance-standard.com/disclaimers" />
      <meta property="og:type" content="website" />
      <meta name="twitter:card" content="summary_large_image" />
    </Helmet>
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main className="pt-24 pb-16 px-4">
        <div className="container mx-auto max-w-3xl">
          <p className="font-mono text-[10px] uppercase tracking-[0.35em] text-gold mb-4">
            Important Disclaimers
          </p>
          <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight mb-6">
            Core Principles
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed mb-10">
            We do not validate content. We validate timestamp and existence. Verify the source
            yourself — math doesn&apos;t lie, but neither does it judge.
          </p>

          <ol className="space-y-6">
            {PRINCIPLES.map((p, i) => (
              <li key={p.title} className="rounded-lg border border-border bg-card/40 p-6">
                <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground mb-2">
                  {String(i + 1).padStart(2, "0")}
                </p>
                <h2 className="text-lg font-black tracking-tight mb-2">{p.title}</h2>
                <p className="text-sm text-muted-foreground leading-relaxed">{p.body}</p>
              </li>
            ))}
          </ol>

          <h2 className="text-2xl font-black uppercase tracking-tight mt-14 mb-6">
            The Full Position
          </h2>

          <div className="space-y-6">
            {DETAILS.map((d) => (
              <section key={d.title} className="rounded-lg border border-border bg-card/40 p-6">
                <h3 className="text-lg font-black tracking-tight mb-2">{d.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{d.body}</p>
              </section>
            ))}
          </div>

          <div className="mt-10 flex flex-wrap gap-x-4 gap-y-2 font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
            <Link to="/hello-psi" className="hover:text-gold">Recompute a receipt →</Link>
            <Link to="/registry" className="hover:text-gold">Public registry →</Link>
            <Link to="/license" className="hover:text-gold">Licence terms →</Link>
            <Link to="/corrections" className="hover:text-gold">Corrections register →</Link>
          </div>

          <p className="mt-12 border-t border-border pt-6 text-[11px] leading-relaxed text-muted-foreground/80">
            {OPERATOR_LINE}
          </p>
        </div>
      </main>
      <Footer />
    </div>
  </>
);

export default Disclaimers;
