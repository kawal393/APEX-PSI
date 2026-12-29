import { Link } from "react-router-dom";

/**
 * The Proof Layer — one click below the cover.
 * The world's largest institutions are asking, in their own words, who
 * proves what an agent did. Their questions; our answers. Full record with
 * sources lives at /questions (THEIR-QUESTIONS-OUR-ANSWERS-29DEC).
 */
const ENTRIES = [
  {
    who: "Google",
    meta: "Agent Payments Protocol (AP2) announcement · 16 September 2025",
    quote:
      "Authorization: Proving that a user gave an agent the specific authority to make a particular purchase. Authenticity: Enabling a merchant to be sure that an agent's request accurately reflects the user's true intent. Accountability: Determining accountability if a fraudulent or incorrect transaction occurs.",
    source:
      "https://cloud.google.com/blog/products/ai-machine-learning/announcing-agents-to-payments-ap2-protocol",
    sourceLabel: "Google Cloud Blog",
  },
  {
    who: "Mastercard",
    meta: "Pablo Fourez, Chief Digital Officer · Verifiable Intent · 5 March 2026",
    quote:
      "How do we know an agent is doing exactly what we asked — and nothing more?",
    source:
      "https://www.mastercard.com/ie/en/news-and-trends/stories/2026/verifiable-intent.html",
    sourceLabel: "mastercard.com",
  },
  {
    who: "NIST",
    meta: "NCCoE concept paper on AI agent identity and authorization · 5 February 2026",
    quote:
      "How can we ensure that agents log their actions and intent in a tamper-proof and verifiable manner? How do we ensure non-repudiation for agent actions and binding back to human authorization?",
    source:
      "https://www.nccoe.nist.gov/sites/default/files/2026-02/accelerating-the-adoption-of-software-and-ai-agent-identity-and-authorization-concept-paper.pdf",
    sourceLabel: "nccoe.nist.gov (PDF)",
  },
];

const ProofLayer = () => {
  return (
    <section aria-label="Their questions, our answers" className="border-b border-border bg-background">
      <div className="container mx-auto max-w-7xl px-4 py-14">
        <p className="mb-2 text-center text-xs font-mono uppercase tracking-[0.3em] text-gold">
          The proof layer
        </p>
        <h2 className="mb-4 text-center text-2xl font-black uppercase sm:text-3xl">
          Their questions. Our answers.
        </h2>
        <p className="mx-auto mb-10 max-w-3xl text-center text-sm text-muted-foreground">
          The world's largest institutions are asking — in their own words —
          who proves what an agent did. APEX PSI is the record that answers
          them: mandate, action and payment sealed in one receipt, anchored in
          Bitcoin, verifiable by anyone, free. We publish records, not
          verdicts.
        </p>

        <div className="grid gap-4 md:grid-cols-3">
          {ENTRIES.map((e) => (
            <article key={e.who} className="flex flex-col border border-border p-6">
              <h3 className="mb-1 text-sm font-black uppercase tracking-wide text-gold">
                {e.who}
              </h3>
              <p className="mb-4 text-[11px] uppercase tracking-wider text-muted-foreground">
                {e.meta}
              </p>
              <blockquote className="mb-4 flex-1 text-sm leading-relaxed text-foreground/90">
                “{e.quote}”
              </blockquote>
              <p className="text-[11px] uppercase tracking-wider">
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
            </article>
          ))}
        </div>

        <div className="mt-6 border border-border p-6 text-center">
          <p className="mb-2 text-xs font-mono uppercase tracking-[0.3em] text-gold">
            The duty anchor — European Union
          </p>
          <blockquote className="mx-auto mb-3 max-w-3xl text-sm leading-relaxed text-foreground/90">
            “High-risk AI systems shall technically allow for the automatic
            recording of events (logs) over the lifetime of the system.”
          </blockquote>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
            EU AI Act, Article 12(1) — Regulation (EU) 2024/1689 · Annex III
            duties apply from 2 December 2027 ·{" "}
            <a
              href="https://eur-lex.europa.eu/eli/reg/2024/1689/oj"
              target="_blank"
              rel="noreferrer"
              className="text-gold underline underline-offset-4"
            >
              EUR-Lex
            </a>
          </p>
        </div>

        <p className="mt-8 text-center text-sm">
          <Link to="/questions" className="font-bold uppercase tracking-widest text-gold underline underline-offset-4">
            Read the full record — every question, every answer →
          </Link>
        </p>
      </div>
    </section>
  );
};

export default ProofLayer;
