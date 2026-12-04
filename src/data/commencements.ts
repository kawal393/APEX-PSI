// Commencement calendar — the one-seat front door data.
//
// Every entry is drawn from research reports already on file, read 5 Dec 2026:
//   - "Ten Empty Monopoly Seats — Five Platforms" (ten-seats report)
//   - "Vacant Monopoly Seats — Achievable in 1–2 Weeks" (AU ADM report)
// No act, date or requirement in this file was invented. Where a report gives
// a date as an estimate or an approximation, `dateNote` says so on the record.

export interface Commencement {
  id: string;
  /** Country or bloc shown in the country selector. */
  country: string;
  /** State / region within the country, where the law is regional. */
  region?: string;
  /** Full act / regulation name. */
  act: string;
  /** Short label for the act selector. */
  shortName: string;
  /** Commencement date, ISO (yyyy-mm-dd). */
  commencementDate: string;
  /** Set when the date is an estimate or approximation in the source report. */
  dateNote?: string;
  /** What the law requires, in the report's terms. */
  requires: string;
  /** What APEX PSI seals before the date. */
  sealBefore: string;
  /** Which existing PSI surface serves this act. */
  surface: string;
  /** In-site path of that surface. */
  surfacePath: string;
  /** Source report for this entry. */
  source: string;
}

const TEN_SEATS = "Research report: Ten Empty Monopoly Seats — Five Platforms (5 Dec 2026)";
const AU_ADM = "Research report: Vacant Monopoly Seats — Achievable in 1–2 Weeks (5 Dec 2026)";

export const COMMENCEMENTS: Commencement[] = [
  {
    id: "au-adm-app",
    country: "Australia",
    act: "Privacy Act — APP 1.7–1.9 automated decision-making (ADM) disclosure",
    shortName: "APP 1.7–1.9 ADM disclosure",
    commencementDate: "2026-12-10",
    requires:
      "From 10 December 2026, APP entities must disclose in their privacy policies when a computer program makes, or does something substantially and directly related to making, a decision that could significantly affect a person's rights or interests using their personal information — including the kinds of personal information used and the kinds of decisions made. OAIC guidance is final and there is no grace period.",
    sealBefore:
      "Your privacy policy exactly as published before commencement — the byte-exact pre-commencement baseline. After policies are edited, that baseline can never be recreated; sealed now, it is the record every later before/after comparison stands on.",
    surface: "APEX PSI seal — seal the policy bytes, verify free in public",
    surfacePath: "/seal",
    source: AU_ADM,
  },
  {
    id: "us-ca-admt",
    country: "United States",
    region: "California",
    act: "CCPA regulations — Automated Decision-Making Technology (ADMT)",
    shortName: "California ADMT (CCPA)",
    commencementDate: "2027-01-01",
    requires:
      "From 1 January 2027, a business using ADMT for a significant decision must complete a risk assessment before the use and show the consumer a pre-use notice before the decision. The assessment must be held and produced to the regulator on request.",
    sealBefore:
      "The risk assessment as it stood, and the pre-use notice exactly as shown, sealed before the first in-scope decision — a record created after 1 January 2027 cannot prove what stood before it.",
    surface: "APEX PSI seal + Firebreak decision sealing",
    surfacePath: "/seal",
    source: TEN_SEATS,
  },
  {
    id: "us-co-sb26-189",
    country: "United States",
    region: "Colorado",
    act: "Colorado SB 26-189 — consequential AI / ADMT duties",
    shortName: "Colorado SB 26-189",
    commencementDate: "2027-01-01",
    requires:
      "From 1 January 2027: notice to the consumer, a post-decision explanation, an opportunity for human review, and three-year recordkeeping of the decisions and their basis.",
    sealBefore:
      "The notice as shown and the decision records as made, sealed at the time — so the three-year record is a chain of sealed states, not a folder that can be edited later.",
    surface: "APEX PSI seal + Firebreak decision sealing",
    surfacePath: "/seal",
    source: TEN_SEATS,
  },
  {
    id: "us-ca-ab853",
    country: "United States",
    region: "California",
    act: "California AB 853 — content provenance duties for large platforms (BPC §22757.3.1)",
    shortName: "AB 853 provenance (large platforms)",
    commencementDate: "2027-01-01",
    requires:
      "From 1 January 2027, online platforms with more than 2 million monthly users must detect compliant provenance data in content, surface it to users, and not knowingly strip it — $5,000 per violation, each day a separate violation. Embedded provenance provably does not survive routine re-encoding: in a reproducible October 2026 study, every rewrite removed the embedded C2PA manifest (124 of 124 files).",
    sealBefore:
      "The content's hash sealed into an off-file ledger at creation — the recovery record that survives after the file itself is re-encoded and its embedded manifest is gone.",
    surface: "APEX PSI ledger — seal at creation, look up by hash, verify free",
    surfacePath: "/seal",
    source: TEN_SEATS,
  },
  {
    id: "us-ny-synthetic-performer",
    country: "United States",
    region: "New York",
    act: "New York GBL §396-b — synthetic performer advertising disclosure",
    shortName: "NY synthetic performer disclosure",
    commencementDate: "2026-06-09",
    dateNote: "Already in force at the research date — the seal now is of each new ad flight as it runs.",
    requires:
      "Advertisements containing a synthetic performer must carry a conspicuous disclosure where the advertiser has actual knowledge. Penalties run $1,000 / $5,000 per violation. Platform re-processing can destroy the metadata tag that evidences the disclosure.",
    sealBefore:
      "The creative and its disclosure exactly as published, sealed at flight time — the advertiser's own as-run record, held off the platform that re-processes the file.",
    surface: "Sovereign Filmverse Creator Passport + APEX PSI verify",
    surfacePath: "/seal",
    source: TEN_SEATS,
  },
  {
    id: "us-pa-synthetic-performer",
    country: "United States",
    region: "Pennsylvania",
    act: "Pennsylvania synthetic performer advertising disclosure",
    shortName: "PA synthetic performer disclosure",
    commencementDate: "2026-12-21",
    requires:
      "Pennsylvania's synthetic-performer advertising disclosure law takes effect 21 December 2026, on the same pattern as New York and California: the disclosure must be provable as it actually ran.",
    sealBefore:
      "The creative and its disclosure exactly as published, sealed at flight time — before platform re-processing can strip the evidence.",
    surface: "Sovereign Filmverse Creator Passport + APEX PSI verify",
    surfacePath: "/seal",
    source: TEN_SEATS,
  },
  {
    id: "us-ca-synthetic-performer",
    country: "United States",
    region: "California",
    act: "California synthetic performer advertising disclosure",
    shortName: "CA synthetic performer disclosure",
    commencementDate: "2027-01-01",
    requires:
      "California's synthetic-performer advertising disclosure law takes effect 1 January 2027. The advertiser's defence is proving the disclosure as it actually ran.",
    sealBefore:
      "The creative and its disclosure exactly as published, sealed at flight time — the as-run record, independent of the platform carrying the ad.",
    surface: "Sovereign Filmverse Creator Passport + APEX PSI verify",
    surfacePath: "/seal",
    source: TEN_SEATS,
  },
  {
    id: "uk-cbam",
    country: "United Kingdom",
    act: "UK Carbon Border Adjustment Mechanism (Finance Act 2026)",
    shortName: "UK CBAM",
    commencementDate: "2027-01-01",
    requires:
      "From 1 January 2027, UK importers of aluminium, cement, fertiliser, hydrogen and iron & steel are liable for CBAM, must register at the £50,000 threshold, keep records for six years, and file the first return by 31 May 2028. The importer may use HMRC default values, or actual producer data verified by an accredited verifier.",
    sealBefore:
      "The overseas producer's batch emissions data, sealed once at production time — one verifiable evidence pack that every UK and EU importer of that batch can reuse, instead of the same data being re-collected per declaration.",
    surface: "APEX PSI seal (producer evidence pack) + Apex Infrastructure recomputation against HMRC default values",
    surfacePath: "/seal",
    source: TEN_SEATS,
  },
  {
    id: "in-dpdp",
    country: "India",
    act: "Digital Personal Data Protection (DPDP) Act — Phase 3 substantive duties",
    shortName: "DPDP commencement",
    commencementDate: "2027-05-13",
    requires:
      "Substantive DPDP duties commence 13 May 2027. Section 5(2) requires notice to everyone who consented before commencement, and Rule 3 (added November 2025) requires the notice to carry an itemised description of the data and a withdrawal link. Penalties run to ₹250 crore per breach class, and there is no turnover or headcount threshold — every data fiduciary is in scope.",
    sealBefore:
      "Your privacy notice as published and the state of your consent records before commencement — the pre-commencement state that §5(2) makes legally relevant, provable only if sealed before 13 May 2027.",
    surface: "APEX PSI seal — commencement pack (notice as published + consent-state hash)",
    surfacePath: "/seal",
    source: TEN_SEATS,
  },
  {
    id: "in-brsr-core",
    country: "India",
    act: "SEBI BRSR Core — first assurance for listed ranks 501–1,000 (FY 2026-27)",
    shortName: "BRSR Core first assurance",
    commencementDate: "2027-09-30",
    dateNote: "Approximate: FY 2026-27 is the first-assurance year for ranks 501–1,000; assured filings land with annual reports by ~30 Sep 2027, per the research report.",
    requires:
      "SEBI's phased BRSR Core assessment/assurance reaches the top 1,000 listed companies in FY 2026-27. Ranks 501–1,000 face first-time independent assurance of 49 KPIs across 9 attributes.",
    sealBefore:
      "Your reported KPI figures sealed as published, before assurance — so the first assured filing can be read against the pre-assurance reported state, figure by figure.",
    surface: "Apex Infrastructure reported-vs-recomputed index + APEX PSI seal",
    surfacePath: "/seal",
    source: TEN_SEATS,
  },
  {
    id: "au-aasb-s2",
    country: "Australia",
    act: "AASB S2 climate disclosure — Group 2 entities",
    shortName: "AASB S2 Group 2",
    commencementDate: "2026-07-01",
    dateNote: "Applies to financial years beginning on or after this date; Group 2 first Sustainability Reports land in late 2027, per the research report.",
    requires:
      "Group 2 entities (revenue ≥A$200M and other thresholds, plus all other NGER reporters) must publish a Sustainability Report under AASB S2 for financial years beginning on or after 1 July 2026 — the first climate reports this cohort has ever filed.",
    sealBefore:
      "The pre-report baseline: Scope 1/2 figures recomputed against the already-public NGER dataset and sealed before the first reports appear — the baseline a reported-vs-recomputed index is credible only if it holds.",
    surface: "Apex Infrastructure reported-vs-recomputed index + APEX PSI seal",
    surfacePath: "/seal",
    source: TEN_SEATS,
  },
  {
    id: "eu-ai-act-annex-iii",
    country: "European Union",
    act: "EU AI Act — Annex III high-risk obligations and Article 71 registration",
    shortName: "AI Act Annex III + Art 71",
    commencementDate: "2027-12-02",
    requires:
      "Annex III high-risk obligations, conformity assessment and Article 71 EU-database registration apply from 2 December 2027 (as moved by Regulation (EU) 2026/1744). Registration is pre-market: the Annex IV technical documentation, the Article 9 risk file and the Article 12 logs must exist before placing on the market, and material inaccuracies in registration attract penalties of €7.5M / 1.5%.",
    sealBefore:
      "Each version of the technical file, sealed as it evolves through 2027 — the only provable record of what the conformity assessment actually assessed, version by version, tied to the registration record.",
    surface: "APEX PSI seal — version-chain sealing of the technical file, verified on the free public layer",
    surfacePath: "/seal",
    source: TEN_SEATS,
  },
  {
    id: "eu-cra",
    country: "European Union",
    act: "EU Cyber Resilience Act — main duties and CE marking",
    shortName: "Cyber Resilience Act",
    commencementDate: "2027-12-11",
    requires:
      "From 11 December 2027, every product with digital elements placed on the EU market needs a risk assessment, a machine-readable SBOM (at least top-level dependencies), a vulnerability-handling process and CE marking, with technical documentation kept 10 years and fines to €15M / 2.5%.",
    sealBefore:
      "The SBOM and technical file of the exact version that was CE-marked, sealed at release. An SBOM regenerated in 2030 is not the SBOM of the 2027 release — the sealed at-release record is what a market-surveillance authority will ask for years later.",
    surface: "APEX PSI seal — at-release SBOM and conformity-file sealing",
    surfacePath: "/seal",
    source: TEN_SEATS,
  },
];

/** Countries in first-appearance order, for the country selector. */
export const COMMENCEMENT_COUNTRIES: string[] = Array.from(
  new Set(COMMENCEMENTS.map((c) => c.country)),
);

export const actsForCountry = (country: string): Commencement[] =>
  COMMENCEMENTS.filter((c) => c.country === country);
