import { Link } from "react-router-dom";
import apexLogo from "@/assets/apex-logo.png";

/**
 * The Cover — APEX PSI's front door (Master-approved sample v4, 29 Dec 2026).
 * Declaration only: name, meaning, what it does, the question, the answer,
 * the three firsts, one door. Everything else on this site sits one click
 * below it. Wording is the stress-tested v4 stack — letter-exact; do not
 * edit a word without re-running the cover stress test.
 */
const CoverHero = () => {
  const scrollToFullWebsite = () => {
    window.setTimeout(() => {
      document
        .getElementById("full-website")
        ?.scrollIntoView({ behavior: "smooth" });
    }, 150);
  };

  return (
    <section
      aria-label="APEX PSI"
      className="relative flex min-h-[calc(100svh-3.5rem)] flex-col items-center justify-evenly overflow-hidden px-5 py-5 text-center md:min-h-[calc(100svh-4rem)]"
      style={{
        background:
          "linear-gradient(180deg, #070d1f 0%, #05080f 55%, #02040a 100%)",
        color: "#f2ead8",
      }}
    >
      {/* Tier 1 — Logo + Name */}
      <div className="flex flex-col items-center">
        <img
          src={apexLogo}
          alt="APEX PSI logo"
          className="h-[clamp(76px,19vw,172px)] w-auto mix-blend-screen"
        />
        <h1
          className="mt-[clamp(8px,1.8vh,20px)] whitespace-nowrap text-[clamp(42px,11vw,84px)] font-semibold leading-[1.05]"
          style={{ letterSpacing: "0.14em", textIndent: "0.14em", color: "#f5efe0" }}
        >
          APEX PSI
        </h1>
      </div>

      {/* Tier 2 — Full meaning */}
      <p
        className="text-[clamp(17px,4.6vw,32px)] font-medium"
        style={{ letterSpacing: "0.06em", color: "#c9a227" }}
      >
        Proof of Stateful Integrity
      </p>

      {/* Tier 3 — What it does */}
      <p className="max-w-[880px] text-[clamp(13.5px,3.4vw,21px)] leading-[1.55] text-[#e8e2d2]">
        It turns what happened into proof of record — any record, any payment,
        any machine action, sealed with its moment locked in, impossible to
        change without detection, and checkable by anyone, free.
      </p>

      {/* Tier 4 — Verdicts line */}
      <p className="text-[clamp(12.5px,3vw,18px)] italic tracking-[0.03em] text-[#b9ac8d]">
        We publish records, not verdicts.
      </p>

      {/* Tier 5 + 6 — The question / the answer */}
      <div className="flex flex-col items-center gap-[clamp(8px,1.6vh,16px)]">
        <p className="max-w-[900px] text-[clamp(15px,3.9vw,24px)] font-semibold leading-[1.4] text-[#f5efe0]">
          Machines will do the world's work. Who proves what they did?
        </p>
        <p className="max-w-[880px] text-[clamp(13px,3.4vw,21px)] leading-[1.55] text-[#cfc6ae]">
          <strong className="font-semibold text-[#f5efe0]">APEX PSI.</strong>{" "}
          Actions sealed, records anchored in Bitcoin — verifiable by anyone,
          free forever. The witness for the $5 trillion+ machine economy.
        </p>
      </div>

      {/* Tier 7 — The three firsts */}
      <div className="flex w-full max-w-[1200px] flex-col items-center justify-center gap-[5px] min-[701px]:flex-row min-[701px]:items-stretch min-[701px]:gap-0">
        <p className="flex items-center justify-center px-[clamp(8px,1.6vw,22px)] text-[12.5px] font-medium leading-[1.45] text-[#e8e2d2] min-[701px]:flex-1 min-[701px]:text-[clamp(12px,1.4vw,16px)]">
          <strong className="whitespace-nowrap font-bold text-[#c9a227]">
            World's First
          </strong>
          &nbsp;Universal Verification Protocol
        </p>
        <p className="flex items-center justify-center px-[clamp(8px,1.6vw,22px)] text-[12.5px] font-medium leading-[1.45] text-[#e8e2d2] min-[701px]:flex-1 min-[701px]:border-l min-[701px]:border-[rgba(201,162,39,0.35)] min-[701px]:text-[clamp(12px,1.4vw,16px)]">
          <strong className="whitespace-nowrap font-bold text-[#c9a227]">
            World's First
          </strong>
          &nbsp;Agent Mandate
        </p>
        <p className="flex items-center justify-center px-[clamp(8px,1.6vw,22px)] text-[12.5px] font-medium leading-[1.45] text-[#e8e2d2] min-[701px]:flex-1 min-[701px]:border-l min-[701px]:border-[rgba(201,162,39,0.35)] min-[701px]:text-[clamp(12px,1.4vw,16px)]">
          <strong className="whitespace-nowrap font-bold text-[#c9a227]">
            World's First
          </strong>
          &nbsp;Agent Action Receipt
        </p>
      </div>

      {/* Tier 8 — The doors */}
      <div className="flex flex-col items-center gap-4">
        <Link
          to="/verify"
          className="inline-block rounded-[3px] bg-[#c9a227] px-[clamp(32px,8vw,44px)] py-[clamp(12px,1.9vh,16px)] text-[clamp(15px,3.6vw,18px)] font-semibold tracking-[0.04em] text-[#0a0f1e] no-underline"
        >
          Verify a record
        </Link>
        <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-[13px] tracking-wide">
          <a
            href="#explore"
            onClick={scrollToFullWebsite}
            className="text-[#b9ac8d] underline-offset-4 hover:text-[#f2ead8] hover:underline"
          >
            Explore the full website
          </a>
          <Link
            to="/questions"
            className="text-[#b9ac8d] underline-offset-4 hover:text-[#f2ead8] hover:underline"
          >
            Their questions — our answers
          </Link>
        </div>
      </div>
    </section>
  );
};

export default CoverHero;
