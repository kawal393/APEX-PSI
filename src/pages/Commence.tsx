import { useEffect, useMemo, useState } from "react";
import { SEAL_ALGORITHM } from "@/lib/seal-algorithm";
import { Helmet } from "react-helmet-async";
import { Link, useParams, useSearchParams } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { SITE_URL } from "@/lib/site";
import { Button } from "@/components/ui/button";
import {
  COMMENCEMENTS,
  COMMENCEMENT_COUNTRIES,
  STANDARD_PACK_CONTENTS,
  actsForCountry,
  type Commencement,
} from "@/data/commencements";

const fmtDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-AU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

function useCountdown(iso: string) {
  const target = useMemo(() => new Date(`${iso}T00:00:00Z`).getTime(), [iso]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const diff = target - now;
  const past = diff <= 0;
  const abs = Math.abs(diff);
  return {
    past,
    days: Math.floor(abs / 86_400_000),
    hours: Math.floor((abs % 86_400_000) / 3_600_000),
    minutes: Math.floor((abs % 3_600_000) / 60_000),
    seconds: Math.floor((abs % 60_000) / 1000),
  };
}

const ActPanel = ({ act }: { act: Commencement }) => {
  const cd = useCountdown(act.commencementDate);
  return (
    <div className="border border-border">
      <div className="p-6 border-b border-border">
        <p className="text-xs tracking-widest text-primary mb-2">
          {act.country.toUpperCase()}
          {act.region ? ` · ${act.region.toUpperCase()}` : ""}
        </p>
        <h2 className="text-xl sm:text-2xl font-black uppercase mb-3">{act.act}</h2>
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
          <span className="text-sm text-muted-foreground">
            Commences <span className="text-foreground font-bold">{fmtDate(act.commencementDate)}</span>
          </span>
          <span className="font-mono text-primary text-lg" aria-live="off">
            {cd.past ? (
              <>Commenced — {cd.days}d {cd.hours}h ago</>
            ) : (
              <>
                {cd.days}d : {String(cd.hours).padStart(2, "0")}h : {String(cd.minutes).padStart(2, "0")}m :{" "}
                {String(cd.seconds).padStart(2, "0")}s
              </>
            )}
          </span>
        </div>
        {act.dateNote && <p className="text-xs text-muted-foreground mt-2">{act.dateNote}</p>}
      </div>

      <div className="grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border">
        <div className="p-6">
          <h3 className="text-sm font-bold tracking-widest uppercase text-muted-foreground mb-3">
            What the law requires
          </h3>
          <p className="text-sm text-muted-foreground">{act.requires}</p>
        </div>
        <div className="p-6">
          <h3 className="text-sm font-bold tracking-widest uppercase text-primary mb-3">
            What APEX PSI seals before the date
          </h3>
          <p className="text-sm text-muted-foreground">{act.sealBefore}</p>
          <p className="text-xs text-muted-foreground mt-3">Served by: {act.surface}.</p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border border-t border-border">
        <div className="p-6">
          <h3 className="text-sm font-bold tracking-widest uppercase text-primary mb-3">
            What you will seal — this act's pack
          </h3>
          {act.fulfilment.status === "generic" && (
            <p className="text-sm text-muted-foreground mb-3">
              No act-specific pack is defined for this act yet — what is sealed is the generic seal: the
              record itself, sealed as it stands. It is labelled generic here rather than dressed up as an
              act-specific pack.
            </p>
          )}
          <ul className="text-sm text-muted-foreground space-y-2 list-disc pl-5">
            {act.fulfilment.seals.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          <h4 className="text-xs font-bold tracking-widest uppercase text-muted-foreground mt-5 mb-2">
            Gather these first
          </h4>
          <ul className="text-sm text-muted-foreground space-y-2">
            {act.fulfilment.checklist.map((c) => (
              <li key={c} className="flex gap-2">
                <span aria-hidden="true" className="mt-[3px] inline-block h-3 w-3 shrink-0 border border-muted-foreground" />
                <span>{c}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="p-6">
          <h3 className="text-sm font-bold tracking-widest uppercase text-primary mb-3">What you receive</h3>
          <ul className="text-sm text-muted-foreground space-y-2 list-disc pl-5">
            {STANDARD_PACK_CONTENTS.map((s) => (
              <li key={s}>{s}</li>
            ))}
            {act.fulfilment.receivesExtra.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          {act.fulfilment.afterCommencement && (
            <>
              <h4 className="text-xs font-bold tracking-widest uppercase text-muted-foreground mt-5 mb-2">
                After commencement
              </h4>
              <p className="text-sm text-muted-foreground">{act.fulfilment.afterCommencement}</p>
            </>
          )}
        </div>
      </div>

      <div className="p-6 border-t border-border flex flex-wrap gap-4 text-xs uppercase tracking-widest">
        <Button asChild variant="link">
          <Link to={`${act.surfacePath}?act=${act.id}`}>Seal this act's pack</Link>
        </Button>
        <Link to="/verify" className="underline hover:text-primary self-center">
          Verify a receipt — free, no account
        </Link>
        <Link to="/ledger" className="underline hover:text-primary self-center">
          The public ledger
        </Link>
      </div>
      <p className="px-6 pb-2 text-[11px] text-muted-foreground">
        The seal link carries this act's identity (act={act.id}). The seal surface is law-agnostic — seal each
        artefact on the checklist above there, and together they are this act's pack, built against the spec
        on this page.
      </p>
      <p className="px-6 pb-2 text-[11px] text-muted-foreground">
        One honest step on the seal surface: before your first seal, it asks you to accept the free Sealing
        Engine Licence and choose personal or commercial use — one click, no account, no payment.
      </p>
      <p className="px-6 pb-4 text-[11px] text-muted-foreground">{act.source}.</p>
    </div>
  );
};

const Commence = () => {
  // A stranger arriving from a countdown, a search result or an agent lands on the
  // act itself: /acts/au-adm-app or /commence?act=au-adm-app both open that act.
  const { actId: actPathId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const deepActId = actPathId ?? searchParams.get("act") ?? "";
  const deepAct = useMemo(() => COMMENCEMENTS.find((a) => a.id === deepActId), [deepActId]);

  const [country, setCountry] = useState<string>(deepAct?.country ?? COMMENCEMENT_COUNTRIES[0]);
  const acts = useMemo(() => actsForCountry(country), [country]);
  const [actId, setActId] = useState<string>(deepAct?.id ?? acts[0]?.id ?? "");
  useEffect(() => {
    const list = actsForCountry(country);
    setActId(deepAct && deepAct.country === country ? deepAct.id : (list[0]?.id ?? ""));
  }, [country, deepAct]);
  // Keep the address bar on the act being read, so the door is shareable as it is.
  useEffect(() => {
    if (!actId || searchParams.get("act") === actId) return;
    setSearchParams({ act: actId }, { replace: true });
  }, [actId, searchParams, setSearchParams]);
  const selected = acts.find((a) => a.id === actId) ?? acts[0];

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
            <p className="text-xs tracking-widest text-primary mb-2">APEX PSI · THE COMMENCEMENT LEDGER</p>
            <h1 className="text-3xl sm:text-6xl font-black uppercase mb-4 text-chrome-gradient">
              Seal it before your law starts.
            </h1>
            <p className="text-muted-foreground max-w-3xl mb-6">
              Whether you are a company or an institution, APEX PSI works the same way for you. Every law below
              commences on a fixed date — and on that date, the state of things <em>before</em> the law starts
              becomes impossible to recreate. Select your country, select your act, and boom: this is what your
              law requires, and this is what PSI seals for you while the before-record can still exist.
            </p>
            <p className="text-muted-foreground max-w-3xl mb-10">
              One seat, not ten products. The laws differ by country; the seal does not. A record sealed under
              APEX PSI in one jurisdiction is checkable in any other — verification is free, offline, and open to
              anyone, without trusting the operator.
            </p>

            <section className="mb-10 grid sm:grid-cols-2 gap-4 max-w-3xl">
              <label className="block">
                <span className="text-xs font-bold tracking-widest uppercase text-muted-foreground block mb-2">
                  1 · Your country
                </span>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full bg-background border border-border p-3 text-sm"
                >
                  {COMMENCEMENT_COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-bold tracking-widest uppercase text-muted-foreground block mb-2">
                  2 · Your act
                </span>
                <select
                  value={selected?.id ?? ""}
                  onChange={(e) => setActId(e.target.value)}
                  className="w-full bg-background border border-border p-3 text-sm"
                >
                  {acts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.region ? `${a.region} — ` : ""}
                      {a.shortName} · {fmtDate(a.commencementDate)}
                    </option>
                  ))}
                </select>
              </label>
            </section>

            {selected && (
              <section className="mb-12">
                <ActPanel key={selected.id} act={selected} />
              </section>
            )}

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
                      <span className="font-mono text-primary text-sm">{fmtDate(c.commencementDate)}</span>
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
