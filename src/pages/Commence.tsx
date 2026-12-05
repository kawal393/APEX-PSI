import { useEffect, useMemo } from "react";
import { SEAL_ALGORITHM } from "@/lib/seal-algorithm";
import { Helmet } from "react-helmet-async";
import { Link, useParams, useSearchParams } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { SITE_URL } from "@/lib/site";
import { Button } from "@/components/ui/button";
import { COMMENCEMENTS } from "@/data/commencements";
import {
  CommencementDoor,
  fmtCommencementDate,
  useCommencementSelection,
} from "@/components/CommenceDoor";

const Commence = () => {
  // A stranger arriving from a countdown, a search result or an agent lands on the
  // act itself: /acts/au-adm-app or /commence?act=au-adm-app both open that act.
  const { actId: actPathId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const deepActId = actPathId ?? searchParams.get("act") ?? "";
  const deepAct = useMemo(() => COMMENCEMENTS.find((a) => a.id === deepActId), [deepActId]);

  const { country, setCountry, acts, actId, setActId, selected } = useCommencementSelection(deepAct?.id);
  // Keep the address bar on the act being read, so the door is shareable as it is.
  useEffect(() => {
    if (!actId || searchParams.get("act") === actId) return;
    setSearchParams({ act: actId }, { replace: true });
  }, [actId, searchParams, setSearchParams]);

  return (
    <>
      <Helmet>
        <title>Commence — Seal It Before Your Law Starts | APEX PSI</title>
        <meta
          name="description"
          content="One door for every commencement: select your country, select your act, and APEX PSI seals the state of things before your law starts — a record that can never be recreated after the date. Verification is free, forever, for anyone."
        />
        <link rel="canonical" href={`${SITE_URL}/commence`} />
        <meta property="og:title" content="Commence — one seat, every law | APEX PSI" />
        <meta
          property="og:description"
          content="Whether you are a company or an institution: select your country, select your act, and seal the before-record while it can still exist."
        />
      </Helmet>
      <div className="min-h-screen bg-background text-foreground">
        <Navbar />
        <main className="pt-28 pb-16 px-4">
          <div className="container mx-auto max-w-7xl">
            <CommencementDoor
              headingAs="h1"
              country={country}
              acts={acts}
              actId={actId}
              selected={selected}
              onCountryChange={setCountry}
              onActChange={setActId}
            />

            <section className="mb-12">
              <h2 className="text-sm font-bold tracking-widest uppercase text-muted-foreground mb-4">
                Every commencement on the calendar
              </h2>
              <div className="border border-border divide-y divide-border">
                {[...COMMENCEMENTS]
                  .sort((a, b) => a.commencementDate.localeCompare(b.commencementDate))
                  .map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        setCountry(c.country);
                        setActId(c.id);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className="w-full text-left p-4 grid md:grid-cols-[150px_1fr_180px] gap-2 hover:bg-muted/40"
                    >
                      <span className="font-mono text-primary text-sm">{fmtCommencementDate(c.commencementDate)}</span>
                      <span className="text-sm">
                        <span className="font-bold uppercase">{c.country}</span>
                        {c.region ? <span className="text-muted-foreground"> · {c.region}</span> : null}
                        <span className="text-muted-foreground"> — {c.act}</span>
                      </span>
                      <span className="text-xs uppercase tracking-wider text-muted-foreground">{c.shortName}</span>
                    </button>
                  ))}
              </div>
            </section>

            <section className="mb-12 grid md:grid-cols-2 gap-6">
              <div className="border border-border p-6">
                <h2 className="text-sm font-bold tracking-widest uppercase text-primary mb-3">What the seal proves</h2>
                <ul className="text-sm text-muted-foreground space-y-2 list-disc pl-5">
                  <li>That an exact record existed in an exact state, under a declared context, at or before a stated time — sealed by its key holder.</li>
                  <li>The public verifier checks the seal as: {SEAL_ALGORITHM}, anchored to Bitcoin.</li>
                  <li>That the record is unchanged since sealing — any later edit produces a different digest and fails verification.</li>
                </ul>
              </div>
              <div className="border border-border p-6">
                <h2 className="text-sm font-bold tracking-widest uppercase text-muted-foreground mb-3">What it does not prove</h2>
                <ul className="text-sm text-muted-foreground space-y-2 list-disc pl-5">
                  <li>That any statement inside the record is true. APEX PSI is commit-and-challenge proof of stateful integrity — not proof of truth, and not a legal certification or conformity assessment.</li>
                  <li>That you are compliant. The seal proves the state of your record; what the law makes of that state is for you and your advisers.</li>
                  <li>Anything about records that were never sealed. A before-record that was not sealed before commencement cannot be created afterwards.</li>
                </ul>
              </div>
            </section>

            <section className="border border-border p-6">
              <h2 className="text-sm font-bold tracking-widest uppercase text-primary mb-3">Your law is not on the calendar?</h2>
              <p className="text-sm text-muted-foreground mb-3">
                The calendar grows act by act, from published commencement dates. The seal itself is law-agnostic:
                any record, from any jurisdiction, can be sealed today and verified free, forever. If your law
                commences soon, seal the before-state now and tell us the act so it joins the calendar.
              </p>
              <div className="flex flex-wrap gap-4 text-xs uppercase tracking-widest">
                <Button asChild variant="link">
                  <Link to="/seal">Seal a record</Link>
                </Button>
                <Link to="/verify" className="underline hover:text-primary self-center">
                  Verify a receipt
                </Link>
                <Link to="/firebreak" className="underline hover:text-primary self-center">
                  Firebreak — the agent gate
                </Link>
                <Link to="/products" className="underline hover:text-primary self-center">
                  Products and tiers
                </Link>
              </div>
            </section>
          </div>
        </main>
        <Footer />
      </div>
    </>
  );
};

export default Commence;
