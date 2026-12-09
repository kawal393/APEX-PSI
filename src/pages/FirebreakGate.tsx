import { Helmet } from "react-helmet-async";
import { SEAL_ALGORITHM } from "@/lib/seal-algorithm";
import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { SITE_URL } from "@/lib/site";
import { Button } from "@/components/ui/button";

const DECISIONS = [
  { n: "ALLOW", s: "The proposal is inside the mandate. The gate issues a one-time authorisation bound to the exact operation — what, how much, to whom — and the action may run, once." },
  { n: "DENY", s: "The proposal breaks the mandate: over the limit, outside the window, an unapproved counterparty, a revoked mandate. Nothing executes. The denial itself is sealed, so \"the agent was stopped\" is a checkable record, not a log line." },
  { n: "REQUIRE APPROVAL", s: "The proposal is inside the mandate but marked for a human — above the mandate's approval threshold, or an operation the mandate lists for approval. It parks until the principal's signed approval, bound to that exact proposal, is presented." },
];

const STAGES = [
  { n: "01", t: "Mandate", who: "The principal", s: "Signs what the agent may do: scope, maximum amount, currency, approved counterparties, approval threshold, time window." },
  { n: "02", t: "Proposal", who: "The agent", s: "States the exact action it wants to take, under that mandate." },
  { n: "03", t: "Policy decision", who: "The gate", s: "ALLOW, DENY or REQUIRE APPROVAL — decided before anything runs, and sealed either way." },
  { n: "04", t: "Approval", who: "The principal", s: "Only when required: a signature over that exact proposal, checked against the principal's registered key." },
  { n: "05", t: "Authorisation", who: "The gate", s: "One-time, short-lived, bound to the exact operation. A replay under a new reference is refused." },
  { n: "06", t: "Execution", who: "The protected system", s: "Reachable only through the gateway. It refuses direct calls — an agent that bypasses the gate executes nothing." },
  { n: "07", t: "Settlement", who: "The protected system", s: "Confirmed or not confirmed — recorded as its own state, never merged into \"done\"." },
  { n: "08", t: "Outcome", who: "The gate", s: "Authorised, executed and settled are stated separately. A failed execution has no settlement state, and the record says exactly that." },
];

const FirebreakGate = () => {
  return (
  <>
    <Helmet>
      <title>Firebreak — the APEX PSI Gate</title>
      <meta name="description" content="The gate decides before the action runs: ALLOW, DENY or REQUIRE APPROVAL for every AI agent action, against a signed mandate — and every decision is sealed as an APEX PSI receipt anyone can re-check." />
      <link rel="canonical" href={`${SITE_URL}/firebreak`} />
      <meta property="og:title" content="Firebreak — the APEX PSI Gate" />
      <meta property="og:description" content="Pre-execution control for AI agents: a signed mandate, three decisions, one-time authorisations, and a sealed record of every state." />
    </Helmet>
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main className="pt-28 pb-16 px-4">
        <div className="container mx-auto max-w-7xl">
          <p className="text-xs tracking-widest text-primary mb-2">APEX PSI · THE GATE · FIREBREAK</p>
          <h1 className="text-3xl sm:text-6xl font-black uppercase mb-4 text-chrome-gradient">Decided before it runs.</h1>
          <p className="text-muted-foreground max-w-3xl mb-10">
            Logs tell you what an agent did after the money moved. Firebreak is the door it has to pass before it can
            move anything: the protected system sits behind a gateway, the gateway checks every proposed action against
            a signed mandate, and only an authorised action executes. Every decision — including every refusal — is
            sealed as an APEX PSI receipt that a stranger can re-check without trusting the operator.
          </p>

          <section className="mb-12 border border-border p-5">
            <h2 className="text-sm font-bold tracking-widest uppercase text-muted-foreground mb-2">Status — checked 4 Dec 2026</h2>
            <ul className="text-sm text-muted-foreground space-y-1 list-disc pl-5">
              <li><span className="text-foreground">Reference implementation:</span> Firebreak v0.4, open in the APEX PSI repository under <code className="font-mono">agent-run-envelope/v0.4</code> — core gate, gateway service and a demonstration protected system, with a runnable live demo and a private-deployment Docker pack.</li>
              <li><span className="text-foreground">Sealing:</span> every stage is sealed as an APEX PSI receipt — {SEAL_ALGORITHM}, exactly as the public verifier checks it.</li>
              <li><span className="text-foreground">Verification:</span> the independent verifier is version 1.7.0, free and open — anyone can re-check an envelope's digests, states and receipts without an account.</li>
              <li><span className="text-foreground">Settlement in the demonstration:</span> the protected system in the demo is a simulation and says so in its own records; the gate's authorisation, execution and settlement states are real and separately recorded.</li>
            </ul>
          </section>

          <section className="mb-12">
            <h2 className="text-sm font-bold tracking-widest uppercase text-muted-foreground mb-4">Three decisions, made before execution</h2>
            <div className="border border-border divide-y divide-border">
              {DECISIONS.map((x) => (
                <div key={x.n} className="p-4 grid md:grid-cols-[200px_1fr] gap-2">
                  <span className="font-mono font-bold text-primary">{x.n}</span>
                  <span className="text-sm text-muted-foreground">{x.s}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="mb-12">
            <h2 className="text-sm font-bold tracking-widest uppercase text-muted-foreground mb-4">One run, eight sealed stages</h2>
            <div className="border border-border divide-y divide-border">
              {STAGES.map((x) => (
                <div key={x.n} className="p-4 grid md:grid-cols-[60px_160px_220px_1fr] gap-2">
                  <span className="font-mono text-primary">{x.n}</span>
                  <span className="font-bold uppercase text-sm">{x.t}</span>
                  <span className="text-xs uppercase tracking-wider text-muted-foreground">{x.who}</span>
                  <span className="text-sm text-muted-foreground">{x.s}</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-3">
              The states are never merged: an action can be authorised but fail, or execute without settlement
              confirming — and the envelope records which, in those words, instead of collapsing everything into
              "completed".
            </p>
          </section>

          <section className="mb-12 border border-border p-6">
            <h2 className="text-sm font-bold tracking-widest uppercase text-primary mb-3">Why the wall holds</h2>
            <ul className="text-sm text-muted-foreground space-y-2 list-disc pl-5">
              <li>The protected system's credential exists only inside the gateway and the protected system. Agents never receive it, it appears in no envelope and no API response, and the protected system refuses any call that does not present it.</li>
              <li>An authorisation is bound to one exact operation, expires in minutes, and is consumed before the protected call — so even a failed execution spends it, and a replay is refused.</li>
              <li>Revocation is re-checked at execution time: revoking a mandate stops even an envelope that was already authorised.</li>
              <li>Approvals are signatures, not clicks: an approval must be signed by the principal's registered key and bound to the exact proposal, or it changes nothing.</li>
            </ul>
          </section>

          <section className="mb-12 grid md:grid-cols-2 gap-6">
            <div className="border border-border p-6">
              <h2 className="text-sm font-bold tracking-widest uppercase text-primary mb-3">What the record proves</h2>
              <ul className="text-sm text-muted-foreground space-y-2 list-disc pl-5">
                <li>What the mandate allowed, what the agent proposed, and which decision the gate made — in that order, unchanged since sealing.</li>
                <li>That an execution was authorised before it ran, and whether settlement was confirmed, failed, or never attempted.</li>
                <li>That a denial happened: the stopped action is itself a sealed, re-checkable fact.</li>
              </ul>
            </div>
            <div className="border border-border p-6">
              <h2 className="text-sm font-bold tracking-widest uppercase text-muted-foreground mb-3">What it does not prove</h2>
              <ul className="text-sm text-muted-foreground space-y-2 list-disc pl-5">
                <li>That the mandate was wise, or the action lawful — the gate enforces the mandate it was given.</li>
                <li>Who a key belongs to, unless the principal publishes or pins it.</li>
                <li>Anything about systems that do not route through the gateway — the gate governs the door it is installed on.</li>
              </ul>
            </div>
          </section>

          <section className="mb-12 border border-border p-6">
            <h2 className="text-sm font-bold tracking-widest uppercase text-primary mb-3">Run it, check it</h2>
            <p className="text-sm text-muted-foreground mb-3">
              The protocol and the verifier stay free. Hosted sealing is tiered — Free, Pro and Ultra, every
              tier $0, free forever — and Firebreak itself is deployed privately, inside your own boundary, from the
              deployment pack in the repository.
            </p>
            <div className="flex flex-wrap gap-4 text-xs uppercase tracking-widest">
              <Button asChild variant="link"><Link to="/pilot">Run a pilot</Link></Button>
              <Link to="/verify" className="underline hover:text-primary">Verify a receipt</Link>
              <Link to="/recipe/agent-payment" className="underline hover:text-primary">The agent payment recipe</Link>
              <Link to="/products" className="underline hover:text-primary">Products and tiers</Link>
              <a href="https://github.com/kawal393/APEX-PSI/tree/main/agent-run-envelope" className="underline hover:text-primary" target="_blank" rel="noopener noreferrer">The code — agent-run-envelope</a>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  </>
);
};

export default FirebreakGate;
