import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

/**
 * Their Questions — Our Answers.
 * The world's largest institutions are asking, in their own words, the
 * question APEX PSI answers. Every quote verified at its source
 * (29 December 2026). Answers stay inside the doctrine: PSI is proof of
 * record, not proof of truth. Records, not verdicts.
 */
const ENTRIES = [
  {
    who: "Google",
    meta: "Agent Payments Protocol (AP2) announcement — Google Cloud Blog, 16 September 2025",
    quote:
      "Authorization: Proving that a user gave an agent the specific authority to make a particular purchase. Authenticity: Enabling a merchant to be sure that an agent's request accurately reflects the user's true intent. Accountability: Determining accountability if a fraudulent or incorrect transaction occurs.",
    source:
      "https://cloud.google.com/blog/products/ai-machine-learning/announcing-agents-to-payments-ap2-protocol",
    sourceLabel: "cloud.google.com",
    answer:
      "Three questions, one answer: a record that binds all three. In APEX PSI, the mandate, the action and the payment are bound into a single sealed receipt, anchored in Bitcoin — verifiable by anyone, at any time, free. AP2 and Verifiable Intent create mandates; PSI keeps the record outside any one network's walls, open to all and changeable by none. The record proves the authority was given and that the action stayed inside it. Whether the action was right or wrong is a verdict — PSI publishes records, not verdicts.",
  },
  {
    who: "Mastercard",
    meta: "Pablo Fourez, Chief Digital Officer — Verifiable Intent announcement, 5 March 2026",
    quote:
      "How do we know an agent is doing exactly what we asked — and nothing more?",
    quoteNote:
      "From the same announcement: “And if something goes wrong, everyone needs facts — not guesswork.”",
    source:
      "https://www.mastercard.com/ie/en/news-and-trends/stories/2026/verifiable-intent.html",
    sourceLabel: "mastercard.com",
    answer:
      "“Exactly what we asked” becomes provable when the mandate is sealed and the action is sealed — and a third party can compare the two for themselves. A PSI receipt holds exactly that: the authority given and the work done, face to face in one anchored record. Whether the agent stayed inside its mandate stops being an argument and becomes a check anyone can run. Who is to blame remains a decision for people and courts; PSI supplies the facts the decision stands on — facts, not guesswork.",
  },
  {
    who: "NIST",
    meta: "National Cybersecurity Center of Excellence (NCCoE) — concept paper, “Accelerating the Adoption of Software and AI Agent Identity and Authorization”, 5 February 2026 (§5: Auditing and non-repudiation)",
    quote:
      "How can we ensure that agents log their actions and intent in a tamper-proof and verifiable manner? How do we ensure non-repudiation for agent actions and binding back to human authorization?",
    source:
      "https://www.nccoe.nist.gov/sites/default/files/2026-02/accelerating-the-adoption-of-software-and-ai-agent-identity-and-authorization-concept-paper.pdf",
    sourceLabel: "nccoe.nist.gov (PDF)",
    answer:
      "NIST asked the question; APEX PSI is the running answer. Every action sealed as a tamper-evident record, anchored in Bitcoin, and bound back to the human authorization — the mandate — behind it. Non-repudiation does not come from an agent's claim; it comes from a record that neither the agent, nor the operator, nor we can change without detection. What America's standards institute is asking for — tamper-proof, verifiable, bound to human authorization — is already live here.",
  },
  {
    who: "European Union",
    meta: "Regulation (EU) 2024/1689 (EU AI Act), Article 12(1), 13 June 2024 — the duty anchor. Annex III high-risk duties apply from 2 December 2027.",
    quote:
      "High-risk AI systems shall technically allow for the automatic recording of events (logs) over the lifetime of the system.",
    quoteNote:
      "Article 12(2) states the purpose: “a level of traceability of the functioning of a high-risk AI system”.",
    source: "https://eur-lex.europa.eu/eli/reg/2024/1689/oj",
    sourceLabel: "eur-lex.europa.eu",
    answer:
      "The law requires the log. But a log kept on your own server proves only that a log exists — not that it was never changed. Sealed into APEX PSI and anchored in Bitcoin, the same log's integrity becomes provable by anyone, free. Article 12 is the duty; a sealed, anchored record is the evidence the duty was met.",
  },
];

const Questions = () => {
  return (
    <>
      <Helmet>
        <title>Their Questions — Our Answers | APEX PSI</title>
        <meta
          name="description"
          content="Google, Mastercard, NIST and the European Union are asking who proves what an AI agent did. Their questions, in their own words — and APEX PSI's answers, on the record."
        />
        <link rel="canonical" href="https://www.ai-governance-standard.com/questions" />
      </Helmet>
      <div className="min-h-screen bg-background text-foreground overflow-x-clip">
        <Navbar />
        <main className="container mx-auto max-w-5xl px-4 py-14">
          <p className="mb-2 text-center text-xs font-mono uppercase tracking-[0.3em] text-gold">
            The proof layer
          </p>
          <h1 className="mb-4 text-center text-3xl font-black uppercase sm:text-4xl">
            Their questions. Our answers.
          </h1>
          <p className="mx-auto mb-12 max-w-3xl text-center text-sm text-muted-foreground">
            The world's largest institutions — AI companies, payment networks,
            standards bodies, lawmakers — are asking, in their own words, the
            question APEX PSI was built to answer: who proves what an agent
            did? Every quote below is verified at its source. Our answers stay
            inside one line: PSI is proof of record, not proof of truth.
            Records, not verdicts.
          </p>

          <div className="space-y-6">
            {ENTRIES.map((e) => (
              <article key={e.who} className="border border-border p-6 sm:p-8">
                <h2 className="mb-1 text-lg font-black uppercase tracking-wide text-gold">
                  {e.who}
                </h2>
                <p className="mb-5 text-[11px] uppercase tracking-wider text-muted-foreground">
                  {e.meta}
                </p>
                <p className="mb-2 text-xs font-mono uppercase tracking-[0.25em] text-muted-foreground">
                  The question — their words
                </p>
                <blockquote className="mb-3 border-l-2 border-gold pl-4 text-base leading-relaxed text-foreground/95">
                  “{e.quote}”
                </blockquote>
                {e.quoteNote && (
                  <p className="mb-3 pl-4 text-sm italic text-muted-foreground">
                    {e.quoteNote}
                  </p>
                )}
                <p className="mb-6 text-[11px] uppercase tracking-wider">
                  Source{" "}
                  <a
                    href={e.source}
                    target="_blank"
                    rel="noreferrer"
                    className="text-gold underline underline-offset-4"
                  >
                    {e.sourceLabel}
                  </a>
                </p>
                <p className="mb-2 text-xs font-mono uppercase tracking-[0.25em] text-muted-foreground">
                  Our answer
                </p>
                <p className="text-sm leading-relaxed text-foreground/90">
                  {e.answer}
                </p>
              </article>
            ))}
          </div>

          <div className="mt-12 text-center">
            <p className="mb-4 text-sm text-muted-foreground">
              Do not take our word for any of it. Check a record yourself —
              free, no account.
            </p>
            <Link
              to="/verify"
              className="inline-block border border-gold px-8 py-3 text-sm font-bold uppercase tracking-widest text-gold no-underline hover:bg-gold hover:text-background"
            >
              Verify a record
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    </>
  );
};

export default Questions;
