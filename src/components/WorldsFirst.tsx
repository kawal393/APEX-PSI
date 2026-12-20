const VERIFY_BASE =
  "https://qhtntebpcribjiwrdtdd.supabase.co/functions/v1/psi-api/v1/verify/";

const FIRSTS = [
  {
    title: "WORLD'S FIRST — PROOF OF STATEFUL INTEGRITY",
    body: "The first universal verification protocol: commit-and-challenge proof that exact bytes existed in that state, under declared context, at or before a time, sealed by a key holder.",
    receipt: "APEX-PSI-04E65327D3F0C16E",
  },
  {
    title: "WORLD'S FIRST — THE AGENT MANDATE",
    body: "The first sealed AI agent spending check: mandate, proposal, decision and settlement bound to one run, verifiable offline by anyone. Filed at the IETF on 15 November 2026 (draft-singh-psi-agent-03).",
    receipt: "APEX-PSI-2FB852DC84FC0522",
  },
  {
    title: "WORLD'S FIRST — THE AGENT ACTION RECEIPT",
    body: "The first public proof-of-action record for AI agents: what the agent was instructed, what it did, and what it produced — sealed at the moment of action, anchored to Bitcoin, verifiable free forever.",
    receipt: "APEX-PSI-99208EE994889149",
  },
];

const WorldsFirst = () => {
  return (
    <section className="border-b border-border bg-background">
      <div className="container mx-auto max-w-7xl px-4 py-10">
        <p className="mb-2 text-center text-xs font-mono uppercase tracking-[0.3em] text-gold">
          Sealed in the ledger · 20 December 2026
        </p>
        <h2 className="mb-8 text-center text-2xl font-black uppercase sm:text-3xl">
          Three World's Firsts. One Protocol.
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {FIRSTS.map((f) => (
            <article key={f.receipt} className="border border-border p-6">
              <h3 className="mb-3 text-sm font-black uppercase tracking-wide text-gold">
                {f.title}
              </h3>
              <p className="mb-4 text-sm text-muted-foreground">{f.body}</p>
              <p className="font-mono text-[11px] uppercase tracking-wider">
                Lock receipt{" "}
                <a
                  href={VERIFY_BASE + f.receipt}
                  target="_blank"
                  rel="noreferrer"
                  className="text-gold underline underline-offset-4"
                >
                  {f.receipt}
                </a>
              </p>
            </article>
          ))}
        </div>
        <p className="mt-6 text-center text-[11px] uppercase tracking-wider text-foreground/80">
          Every claim above is locked in the APEX PSI ledger. Tap a receipt to
          verify it — free forever, no account.
        </p>
      </div>
    </section>
  );
};

export default WorldsFirst;
