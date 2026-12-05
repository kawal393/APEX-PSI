import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Shield, FileText, Lock, Eye, Key, GitBranch, CheckCircle2, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PSI_SCHEMA_RULES } from "@/lib/psi-schema";
import { SEAL_ALGORITHM } from "@/lib/seal-algorithm";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import OpenSourceGateway from "@/components/OpenSourceGateway";
import ConstitutionLaws from "@/components/ConstitutionLaws";
import StatusTaxonomy from "@/components/StatusTaxonomy";
import { Helmet } from "react-helmet-async";

const protocolVersion = "1.2";

const legalMapping = [
  {
    article: "Article 12",
    title: "Record-Keeping (Logging)",
    requirement: "Selected logging duties can be supported by tamper-evident records. The deployer remains responsible for determining and meeting its legal obligations.",
    psiSolution: [
      "Append-only event evidence with SHA-256 digests and signed receipts",
      "RFC 8785 JSON Canonicalization (JCS) is used by the offline PSI-SEAL/1 envelope; hosted receipts declare their own canonical payload",
      "Sequence counters and published roots help reveal missing or altered records; known sequence gaps are disclosed rather than hidden",
      "Merkle inclusion proofs are available on request for the receipt window covered by the published root",
    ],
    icon: FileText,
    color: "text-primary",
  },
  {
    article: "Article 14",
    title: "Human Oversight",
    requirement: "Oversight workflows can seal intervention and review records so another party can later check what was recorded.",
    psiSolution: [
      "The Protocol Intervention Layer can halt a configured pipeline when its trigger conditions are met",
      "Public verification lets anyone inspect supported proofs without an account",
      "Reviewer decisions and their rationale can be sealed as evidence; APEX does not certify the reviewer's identity or legal authority",
      "Firebreak can require a signed mandate before an agent action and records ALLOW, DENY or REQUIRE APPROVAL outcomes",
    ],
    icon: Eye,
    color: "text-gold",
  },
  {
    article: "Article 15",
    title: "Accuracy, Robustness & Cybersecurity",
    requirement: "Integrity checks can support a deployer's wider security controls; they do not establish that an AI system is accurate, secure or legally compliant.",
    psiSolution: [
      "Deterministic pre-flight can refuse actions matching configured unacceptable or high-risk predicates before commit",
      "Redundant rule checks currently run on APEX-operated nodes; this is software redundancy, not independent institutional operation",
      "New hosted receipts carry Ed25519, ML-DSA-65 and LMS-W4-SHA256 signatures over the signed ledger payload",
      "Hosted notary paths store fingerprints rather than readable submitted text; no zero-knowledge or MPC claim is made",
    ],
    icon: Lock,
    color: "text-compliant",
  },
];

const cryptoSpecs = [
  { algorithm: "SHA-256", purpose: "Commit hashing & Merkle tree", standard: "FIPS 180-4", strength: "256-bit" },
  { algorithm: "Ed25519", purpose: "Offline seal and hosted receipt signatures", standard: "RFC 8032", strength: "~128-bit classical security" },
  { algorithm: "ML-DSA-65", purpose: "Post-quantum hosted receipt signatures", standard: "FIPS 204", strength: "NIST level 3" },
  { algorithm: "LMS-W4-SHA256", purpose: "Stateful post-quantum hosted receipt signatures", standard: "NIST SP 800-208", strength: "One-time slots allocated atomically" },
  { algorithm: "RFC 6962", purpose: "Hosted ledger Merkle profile", standard: "RFC 6962", strength: "Chronological leaves; 0x00 / 0x01 prefixes" },
  { algorithm: "JCS", purpose: "JSON canonicalization for deterministic hashing", standard: "RFC 8785", strength: "N/A (format)" },
  { algorithm: "2-of-3 node quorum", purpose: "Redundant rule checks on one operator — not MPC, not threshold signatures", standard: "Threshold agreement", strength: "2/3 threshold" },
];

// Render the canonical offline-envelope rules themselves, not a hand-written summary.
// Hosted ledger receipts have a separate wire shape and declare their own Merkle profile.
const psiSealRuleId = (rule: string) => rule.slice(0, rule.indexOf(" "));
const psiSealRuleText = (rule: string) => rule.slice(rule.indexOf(" ") + 1);

// The standing US$10,000 challenge — the public falsification bet on the protocol.
const challengeTerms = [
  "US$10,000 is offered for a REPRODUCIBLE mathematical break of a primitive PSI-SEAL/1 relies on (SHA-256 collision on a sealed value, or an Ed25519 / LMS-W4-SHA256 forgery), verifiable by two independent implementations.",
  "It is paid only when a break reproduces in BOTH pipelines and survives adversarial review. A confirmed bug in a non-core property earns Public Review credit, not the reward.",
  "The silence between now and any contest is PROVABLE, not a boast: a sealed, Bitcoin-anchored attestation chain (PSI-SILENCE/1) records each period with zero valid contests; revocation is an anchored append, never a deleted page.",
];

const changelog = [
  {
    version: "1.2",
    date: "2026-12-05",
    status: "CURRENT",
    changes: [
      "Public verify-hash re-checks ML-DSA-65 and LMS-W4-SHA256 signatures on each receipt that carries them; legacy rows report absent signatures explicitly",
      "Hosted receipt algorithm descriptions name only the signature algorithms present on that receipt",
      "Protocol name corrected to Proof of Stateful Integrity; regulatory mappings are informational, never certification",
      "C2PA output is labelled as an informative JSON view, not a signed manifest or a conformance claim",
    ],
  },
  {
    version: "1.1",
    date: "2026-03-16",
    status: "SUPERSEDED",
    changes: [
      "Public Verification API — verify-status endpoint (Compliance DNS)",
      "Cross-jurisdictional predicate expansion: NIST AI RMF, UK AI Safety Institute, Canada Bill C-27",
      "Protocol versioning with RFC-style changelog (this document)",
      "SDK CI/CD integration guide with GitHub Actions / GitLab CI examples",
      "Compliance DNS: canonical JSON lookup for any entity's verification status",
      "Registry API with pagination, statistics, and entity lookup endpoints",
    ],
  },
  {
    version: "1.0",
    date: "2026-03-10",
    status: "SUPERSEDED",
    changes: [
      "Initial PSI Protocol specification",
      "RFC 8785 JSON Canonicalization Scheme integration",
      "Ed25519 digital signatures for Merkle roots",
      "Monotonic sequence counter with gap detection",
      "3-node redundant quorum verification",
      "Experimental BN128 field commitments (not zero-knowledge)",
      "Legal-to-technical mapping for Articles 12, 14, 15",
      "Independent regulator verification portal",
      "Proof bundle export format specification",
    ],
  },
];

const proposedChanges = [
  {
    id: "PSI-RFC-001",
    title: "Bitcoin Timestamp Anchoring",
    status: "DRAFT",
    description: "Anchor every Merkle root to the Bitcoin blockchain via OpenTimestamps for tamper-evident third-party proof of existence.",
  },
  {
    id: "PSI-RFC-002",
    title: "Formal Verification of Predicate Logic",
    status: "PROPOSED",
    description: "Machine-verifiable proofs that predicate patterns correctly implement regulatory text using Coq/Lean theorem provers.",
  },
  {
    id: "PSI-RFC-003",
    title: "Cross-Protocol Interoperability",
    status: "PROPOSED",
    description: "Define a bridge protocol allowing third-party compliance systems to submit proofs to the PSI ledger.",
  },
  {
    id: "PSI-RFC-004",
    title: "Independent Engine Node Federation",
    status: "DRAFT",
    description: "Self-hosting specification enabling any organization to run an independent Engine node and reproduce verification without relying on APEX-operated infrastructure.",
  },
];

const Protocol = () => {
  return (
    <>
      <Helmet>
        <title>PSI Protocol — Proof of Stateful Integrity — Apex PSI — Universal Verification Protocol</title>
        <meta name="description" content="PSI Protocol spec: canonicalization (RFC 8785), Ed25519 signatures, monotonic sequence counters, and Merkle-anchored evidence chains." />
        <link rel="canonical" href="https://www.ai-governance-standard.com/protocol" />
        <meta property="og:title" content="PSI Protocol — Proof of Stateful Integrity | APEX" />
        <meta property="og:description" content="PSI Protocol spec: canonicalization (RFC 8785), Ed25519 signatures, monotonic sequence counters, and Merkle-anchored evidence chains." />
        <meta property="og:url" content="https://www.ai-governance-standard.com/protocol" />
        <meta property="og:type" content="website" />
      </Helmet>
      <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <div className="pt-20 pb-16">
        {/* Hero */}
        <section className="relative py-16 sm:py-24 px-4 grid-bg overflow-hidden">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full pointer-events-none"
            style={{ background: "radial-gradient(circle, hsl(43 85% 52% / 0.06) 0%, transparent 60%)" }}
          />
          <div className="container mx-auto max-w-4xl relative z-10 text-center">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              <Badge variant="outline" className="border-primary/30 text-primary mb-4">
                PROTOCOL SPECIFICATION
              </Badge>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-black mb-4">
                <span className="text-chrome-gradient">PSI Protocol</span>{" "}
                <span className="text-gold-gradient">v{protocolVersion}</span>
              </h1>
              <p className="text-muted-foreground max-w-2xl mx-auto text-sm sm:text-base">
                The Proof of Stateful Integrity (PSI) Protocol is an open evidence and verification
                protocol for AI actions and records. Anyone can check supported seals, signatures,
                timestamps and inclusion proofs without receiving the underlying private content.
              </p>
              <div className="mt-6">
                <Link to="/mcp" className="inline-flex items-center gap-2 border border-primary/40 bg-primary/5 rounded px-4 py-2 text-sm font-semibold hover:border-primary transition-colors">
                  Official MCP server — connect any AI agent → /mcp
                </Link>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Legal-to-Technical Mapping */}
        <section className="px-4 py-12 sm:py-16">
          <div className="container mx-auto max-w-5xl">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
              <h2 className="text-2xl sm:text-3xl font-black mb-2 text-center">
                <span className="text-chrome-gradient">Legal-to-Technical</span>{" "}
                <span className="text-gold-gradient">Mapping</span>
              </h2>
              <p className="text-muted-foreground text-center mb-10 text-sm max-w-2xl mx-auto">
                How PSI features can support evidence and oversight work related to selected EU AI Act provisions. This mapping is informational: it does not establish legal compliance, conformity or certification.
              </p>
            </motion.div>

            <div className="space-y-6">
              {legalMapping.map((item, idx) => (
                <motion.div
                  key={item.article}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 + idx * 0.1 }}
                  className="rounded-xl border border-border bg-card/80 backdrop-blur-sm overflow-hidden"
                >
                  <div className="p-6 sm:p-8">
                    <div className="flex items-start gap-4 mb-4">
                      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                        <item.icon className={`h-5 w-5 ${item.color}`} />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-foreground">{item.article}: {item.title}</h3>
                        <p className="text-sm text-muted-foreground mt-1">{item.requirement}</p>
                      </div>
                    </div>

                    <div className="ml-14 space-y-2">
                      <p className="text-xs font-bold text-primary uppercase tracking-widest mb-3">PSI Protocol Implementation</p>
                      {item.psiSolution.map((solution, si) => (
                        <div key={si} className="flex items-start gap-2 text-sm">
                          <CheckCircle2 className="h-4 w-4 text-compliant shrink-0 mt-0.5" />
                          <span className="text-foreground/80">{solution}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Article 50 — In-band metadata */}
        <section className="px-4 py-12 sm:py-16">
          <div className="container mx-auto max-w-5xl">
            <h2 className="text-2xl sm:text-3xl font-black mb-2 text-center">
              <span className="text-chrome-gradient">Article 50:</span>{" "}
              <span className="text-gold-gradient">Transparency Obligations for Synthetic Content</span>
            </h2>
            <p className="text-sm text-muted-foreground text-center max-w-3xl mx-auto mb-8">
              PSI can carry provenance and receipt metadata relevant to transparency workflows. It does not by itself
              implement or satisfy Article 50. C2PA output is an informative JSON view, not a signed C2PA manifest.
            </p>
            <div className="grid md:grid-cols-3 gap-4">
              {[
                {
                  n: "Mechanism 1",
                  t: "Informative C2PA JSON View",
                  tag: "Optional",
                  items: [
                    "A C2PA-shaped JSON view can be returned on request alongside native PSI evidence",
                    "It is not a signed C2PA manifest and makes no C2PA conformance claim",
                    "Embedded metadata can be stripped by re-encoding; the off-file ledger record remains separately checkable",
                    "A detected watermark or provenance field is labelled as present, not as authenticity certified by APEX",
                  ],
                },
                {
                  n: "Mechanism 2",
                  t: "Compliance-Receipt HTTP Header",
                  tag: "Optional",
                  items: [
                    "draft-singh-psi-http-00 — filed with the IETF as revision 00 on 13 Oct 2026, not an approved standard",
                    "A configured runtime adapter can attach a signed receipt to an AI API response",
                    "Issuer metadata is published at /.well-known/compliance-receipt",
                  ],
                },
                {
                  n: "Mechanism 3",
                  t: "Public Verification",
                  tag: "Optional",
                  items: [
                    "Anyone verifies at /verify without accounts",
                    "Bitcoin timestamping via OpenTimestamps (confirmation state shown live)",
                    "Offline verification supported",
                  ],
                },
              ].map((m) => (
                <div key={m.n} className="rounded-xl border border-border bg-card/60 p-5">
                  <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">{m.n}</p>
                  <div className="flex items-center gap-2 mt-1 mb-3 flex-wrap">
                    <h3 className="text-base font-bold text-foreground">{m.t}</h3>
                    <span className="text-[10px] font-mono uppercase tracking-widest text-gold border border-gold/30 rounded-full px-2 py-0.5">
                      {m.tag}
                    </span>
                  </div>
                  <ul className="space-y-2">
                    {m.items.map((i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-foreground/80">
                        <CheckCircle2 className="h-3.5 w-3.5 text-compliant shrink-0 mt-0.5" />
                        <span>{i}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Cryptographic Specifications */}
        <section className="px-4 py-12 sm:py-16 bg-card/30">
          <div className="container mx-auto max-w-5xl">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              <h2 className="text-2xl sm:text-3xl font-black mb-2 text-center">
                <span className="text-chrome-gradient">Cryptographic</span>{" "}
                <span className="text-gold-gradient">Specifications</span>
              </h2>
              <div className="text-muted-foreground text-center mb-10 text-sm space-y-2">
                <p>Algorithms used across the offline envelope and hosted verification pipeline.</p>
                <p>New hosted receipts: <span className="font-mono text-foreground">{SEAL_ALGORITHM}</span>. Legacy receipts report only the signatures they actually carry.</p>
              </div>
            </motion.div>

            <div className="rounded-xl border border-border bg-card/80 backdrop-blur-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-widest">Algorithm</th>
                      <th className="text-left px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-widest">Purpose</th>
                      <th className="text-left px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-widest">Standard</th>
                      <th className="text-left px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-widest">Strength</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cryptoSpecs.map((spec, idx) => (
                      <tr key={spec.algorithm} className={`border-b border-border/50 ${idx % 2 === 0 ? 'bg-muted/5' : ''}`}>
                        <td className="px-6 py-4 text-sm font-mono font-bold text-primary">{spec.algorithm}</td>
                        <td className="px-6 py-4 text-sm text-foreground/80">{spec.purpose}</td>
                        <td className="px-6 py-4 text-sm text-muted-foreground font-mono">{spec.standard}</td>
                        <td className="px-6 py-4 text-sm text-muted-foreground">{spec.strength}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* Public Verification Key */}
        <section className="px-4 py-12 sm:py-16">
          <div className="container mx-auto max-w-3xl">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              <div className="rounded-xl border border-primary/20 bg-card/80 backdrop-blur-sm p-6 sm:p-8">
                <div className="flex items-center gap-3 mb-4">
                  <Key className="h-5 w-5 text-primary" />
                  <h3 className="text-lg font-bold text-foreground">Public Verification Key (Ed25519)</h3>
                </div>
                <p className="text-sm text-muted-foreground mb-4">
                  Use the published trust anchors to independently verify supported receipt and proof-bundle
                  signatures. Check each receipt's signed payload and key identifier rather than assuming every
                  legacy row carries the same signature suite.
                </p>
                <div className="rounded-lg bg-background border border-border p-4 font-mono text-xs text-primary break-all select-all">
                  <span className="text-muted-foreground text-[10px] block mb-1">Ed25519 Public Key (hex)</span>
                  59304685328b3cfa6ec712d66250d0f964bb9f92161e65e2e5835a873f104724
                </div>
                <p className="text-[10px] text-muted-foreground mt-3">
                  Algorithm: Ed25519 (RFC 8032) · Curve: Edwards25519 · Key size: 256-bit
                </p>
              </div>
            </motion.div>
          </div>
        </section>

        {/* PSI-SEAL/1 Core Rule Set + $10,000 Standing Challenge */}
        <section className="px-4 py-12 sm:py-16">
          <div className="container mx-auto max-w-5xl">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              <h2 className="text-2xl sm:text-3xl font-black mb-2 text-center">
                <span className="text-chrome-gradient">PSI-SEAL/1</span>{" "}
                <span className="text-gold-gradient">Core Rule Set</span>
              </h2>
              <p className="text-muted-foreground text-center mb-8 text-sm max-w-2xl mx-auto">
                These twelve rules govern the offline PSI-SEAL/1.0.0 envelope and are read directly
                from the published verifier source. Hosted ledger receipts have a separate wire shape,
                declare their own Merkle profile and carry the signatures named by each receipt.
                Verification code is MIT; the sealing engine is licensed separately.
              </p>
            </motion.div>

            <div className="grid md:grid-cols-2 gap-3">
              {PSI_SCHEMA_RULES.map((rule, idx) => (
                <motion.div
                  key={psiSealRuleId(rule)}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 * idx }}
                  className="rounded-lg border border-border bg-card/80 backdrop-blur-sm p-4 flex gap-3"
                >
                  <span className="font-mono text-xs font-bold text-primary shrink-0 mt-0.5 w-8">{psiSealRuleId(rule)}</span>
                  <p className="text-xs text-muted-foreground leading-relaxed">{psiSealRuleText(rule)}</p>
                </motion.div>
              ))}
            </div>

            {/* $10,000 standing challenge */}
            <div className="mt-8 rounded-xl border border-gold/30 bg-gold/5 p-6 sm:p-8">
              <div className="flex items-center gap-3 mb-4">
                <Shield className="h-5 w-5 text-gold" />
                <h3 className="text-lg font-bold text-foreground">The US$10,000 Standing Challenge</h3>
              </div>
              <ul className="space-y-3">
                {challengeTerms.map((term, ti) => (
                  <li key={ti} className="flex items-start gap-2 text-sm text-foreground/85">
                    <CheckCircle2 className="h-4 w-4 text-gold shrink-0 mt-0.5" />
                    <span>{term}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex flex-wrap gap-3 text-xs">
                <Link to="/challenge" className="inline-flex items-center gap-1.5 border border-gold/40 bg-gold/10 rounded px-3 py-1.5 font-semibold text-gold hover:border-gold transition-colors">
                  File a contest &rarr; /challenge
                </Link>
                <a href="https://github.com/kawal393/APEX-PSI/tree/main/packages/psi-verifier" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 border border-border rounded px-3 py-1.5 font-semibold hover:border-primary transition-colors">
                  Offline verifier (MIT) <ExternalLink className="h-3 w-3" />
                </a>
                <a href="https://github.com/kawal393/APEX-PSI/tree/main/psi-conformance" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 border border-border rounded px-3 py-1.5 font-semibold hover:border-primary transition-colors">
                  Conformance vectors <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Protocol Changelog */}
        <section className="px-4 py-12 sm:py-16 bg-card/30">
          <div className="container mx-auto max-w-3xl">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              <h2 className="text-2xl font-black mb-8 text-center">
                <span className="text-chrome-gradient">Protocol</span>{" "}
                <span className="text-gold-gradient">Changelog</span>
              </h2>

              <div className="space-y-4">
                {changelog.map((entry) => (
                  <div key={entry.version} className={`rounded-xl border bg-card/80 backdrop-blur-sm p-6 ${entry.status === "CURRENT" ? "border-primary/40" : "border-border"}`}>
                    <div className="flex items-center gap-3 mb-4">
                      <GitBranch className="h-5 w-5 text-primary" />
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-foreground">v{entry.version}</span>
                        <Badge variant="outline" className={entry.status === "CURRENT" ? "border-primary/30 text-primary text-[10px]" : "border-border text-muted-foreground text-[10px]"}>
                          {entry.status}
                        </Badge>
                        <span className="text-muted-foreground text-sm">{entry.date}</span>
                      </div>
                    </div>
                    <ul className="space-y-2 ml-8">
                      {entry.changes.map((change, ci) => (
                        <li key={ci} className="flex items-start gap-2 text-sm">
                          <CheckCircle2 className="h-3.5 w-3.5 text-compliant shrink-0 mt-0.5" />
                          <span className="text-foreground/80">{change}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </section>

        {/* Proposed Changes (RFC) */}
        <section className="px-4 py-12 sm:py-16">
          <div className="container mx-auto max-w-3xl">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              <h2 className="text-2xl font-black mb-2 text-center">
                <span className="text-chrome-gradient">Proposed</span>{" "}
                <span className="text-gold-gradient">Changes (RFC)</span>
              </h2>
              <p className="text-muted-foreground text-center mb-8 text-sm">
                Open proposals for PSI Protocol evolution. Submit feedback via the Protocol Working Group.
              </p>

              <div className="space-y-3">
                {proposedChanges.map((rfc) => (
                  <div key={rfc.id} className="rounded-xl border border-border bg-card/80 backdrop-blur-sm p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <code className="text-xs text-primary font-mono">{rfc.id}</code>
                          <Badge variant="outline" className={`text-[10px] ${rfc.status === "DRAFT" ? "border-amber-500/30 text-amber-400" : "border-blue-500/30 text-blue-400"}`}>
                            {rfc.status}
                          </Badge>
                        </div>
                        <h4 className="font-bold text-foreground text-sm">{rfc.title}</h4>
                        <p className="text-muted-foreground text-xs mt-1">{rfc.description}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </section>
        <ConstitutionLaws />
        <StatusTaxonomy />
        <OpenSourceGateway />
      </div>
      <Footer />
    </div>
  </>
  );
};

export default Protocol;
