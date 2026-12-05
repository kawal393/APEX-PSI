import { SEAL_ALGORITHM } from "@/lib/seal-algorithm";

// Commencement calendar — the one-seat front door data.
//
// Every entry is drawn from research reports already on file, read 5 Dec 2026:
//   - "Ten Empty Monopoly Seats — Five Platforms" (ten-seats report)
//   - "Vacant Monopoly Seats — Achievable in 1–2 Weeks" (AU ADM report)
// No act, date or requirement in this file was invented. Where a report gives
// a date as an estimate or an approximation, `dateNote` says so on the record.
// All 13 dates were then verified against primary sources on 5 Dec 2026
// (legislation, regulators, official gazettes/journals): 11 confirmed as
// stated; the two wording corrections from that verification (BRSR Core,
// EU AI Act) are carried in the entries below. No commencementDate changed.

export interface Fulfilment {
  /** "defined" = the source report describes the act-specific artefact that
   *  gets sealed. "generic" = it does not, and the pack is the generic seal —
   *  stated on the record rather than dressed up as an act-specific pack. */
  status: "defined" | "generic";
  /** The concrete artefact(s) that get sealed for this act. */
  seals: string[];
  /** Checklist of artefacts to gather before sealing. */
  checklist: string[];
  /** What the holder receives, beyond STANDARD_PACK_CONTENTS. */
  receivesExtra: string[];
  /** What happens after commencement, where a source report supports it. */
  afterCommencement?: string;
}

/** What every sealed pack carries, whichever act it belongs to. Anchoring is
 *  asynchronous batch (OpenTimestamps): it is not part of the synchronous
 *  receipt, and the pack says so. */
export const STANDARD_PACK_CONTENTS: string[] = [
  "The artefact bytes exactly as sealed — the pack holds the record itself, not a summary of it",
  "The receipt ID, the timestamp, and the artefact's SHA-256 digest",
  `The signature and inclusion suite the public verifier checks: ${SEAL_ALGORITHM}`,
  "The record's Merkle leaf and its inclusion path to the published root",
  "The Bitcoin anchor reference, once the batch containing the record has been anchored — anchoring is a separate, later step, not part of the synchronous receipt",
  "Verification instructions: how any holder checks the pack free, offline, without an account and without trusting the operator",
];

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
  /** The per-act fulfilment spec: what gets sealed, what is received. */
  fulfilment: Fulfilment;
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
    fulfilment: {
      status: "defined",
      seals: [
        "Your privacy policy exactly as published — the byte-exact capture of the policy as it stands before commencement",
        "The grading record for that capture: the three things APP 1.8 requires — the kinds of personal information used, the kinds of decisions made solely by a computer program, and the kinds of decisions a program substantially and directly helps to make — each marked present / absent / unclear, with the exact sentences from your policy quoted. The grading is mechanical — presence of the three items plus quotes — not a compliance finding and not legal advice",
      ],
      checklist: [
        "Your privacy policy as published — the exact bytes as served, or the live page it is published on",
        "The capture taken before 10 December 2026 — a baseline captured after commencement is not the pre-commencement record",
      ],
      receivesExtra: [
        "The sealed diagnostic pack the research defines: what your policy provably said at the pre-commencement capture and at the post-commencement capture, the three APP 1.8 items quoted, and the diff between the two captures",
      ],
      afterCommencement:
        "A second capture on or after 10 December 2026 produces the before/after diff — the difference between what your policy said before the law started and what it says after. The research names monthly diff monitoring as the later form of the same record.",
    },
  },
  {
    id: "us-ca-admt",
    country: "United States",
    region: "California",
    act: "CCPA regulations — Automated Decision-Making Technology (ADMT)",
    shortName: "California ADMT (CCPA)",
    commencementDate: "2027-01-01",
    dateNote: "Compliance date, not the regulations' effective date: the CCPA update regulations took effect 1 Jan 2026; Article 11 (ADMT) compliance is required no later than 1 Jan 2027 for ADMT used for a significant decision before that date (CPPA approved text, §7200(b)).",
    requires:
      "From 1 January 2027, a business using ADMT for a significant decision must complete a risk assessment before the use and show the consumer a pre-use notice before the decision. The assessment must be held and produced to the regulator on request.",
    sealBefore:
      "The risk assessment as it stood, and the pre-use notice exactly as shown, sealed before the first in-scope decision — a record created after 1 January 2027 cannot prove what stood before it.",
    surface: "APEX PSI seal + Firebreak decision sealing",
    surfacePath: "/seal",
    source: TEN_SEATS,
    fulfilment: {
      status: "defined",
      seals: [
        "The ADMT risk assessment as it stood before the first in-scope decision",
        "The pre-use notice exactly as shown to the consumer — the screenshot or payload of the notice as displayed",
        "The deployer attestation that accompanies the pack — the evidence-pack template in the research is these three components: risk assessment + notice as shown + deployer attestation",
      ],
      checklist: [
        "The completed risk assessment for the ADMT use, as it stands",
        "The pre-use notice as consumers actually see it — screenshot or the notice payload itself",
        "The deployer attestation for the pack",
      ],
      receivesExtra: [
        "The ADMT evidence pack: risk assessment + notice as shown + deployer attestation, each component sealed",
      ],
      afterCommencement:
        "California requires the assessment to be held and produced to the regulator on request — the sealed pack is that held record, in a form whose state at sealing anyone can check. Decisions themselves can be sealed as they are made, under the Firebreak decision-sealing pattern the research names as directly reusable for this seat.",
    },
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
    fulfilment: {
      status: "defined",
      seals: [
        "The consumer notice exactly as shown",
        "The decision records as made — each decision and its basis, sealed at the time it is made",
        "The post-decision explanation as given, and the record of the human-review opportunity where review was sought",
      ],
      checklist: [
        "The consumer notice as shown",
        "The decision records and their basis, as your system produces them",
        "The post-decision explanation as given to consumers",
      ],
      receivesExtra: [
        "The sealed notice as shown, and a sealed record for each decision and its basis as it is made",
      ],
      afterCommencement:
        "Colorado requires the decisions and their basis to be kept for three years — sealed at the time, that record is a chain of sealed states across the full three years, not a folder that can be edited later.",
    },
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
    fulfilment: {
      status: "defined",
      seals: [
        "The content's hash, sealed into the off-file ledger at creation — the ledger entry is keyed to the content hash",
        "The compliant provenance data carried with the content at creation, recorded with the ledger entry",
      ],
      checklist: [
        "The content file at creation, before any platform processing touches it",
        "The provenance data embedded at creation, as issued",
      ],
      receivesExtra: [
        "A ledger entry for the content hash that any platform can look up when the embedded provenance data is absent or has been stripped",
      ],
      afterCommencement:
        "When distribution processing strips the embedded manifest — the study behind this seat found every rewrite removed it — the ledger entry remains: the platform queries the ledger by content hash and recovers the provenance record the file no longer carries.",
    },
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
    fulfilment: {
      status: "defined",
      seals: [
        "The ad creative exactly as published",
        "The synthetic-performer disclosure as it appeared in the ad as run — its placement in the creative as published, not the pre-upload file",
      ],
      checklist: [
        "The final creative as published",
        "The disclosure as it appears in the published ad — the as-run version",
      ],
      receivesExtra: [
        "The advertiser evidence pack from the research's Ad Flight Seal: creative + disclosure as published, sealed at flight time",
      ],
      afterCommencement:
        "This law is already in force: each new flight is sealed as it runs, and the sealed as-run record is the advertiser's own evidence that the disclosure ran as published — held off the platform that re-processes the file.",
    },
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
    fulfilment: {
      status: "defined",
      seals: [
        "The ad creative exactly as published",
        "The synthetic-performer disclosure as it appeared in the ad as run — its placement in the creative as published, not the pre-upload file",
      ],
      checklist: [
        "The final creative as published",
        "The disclosure as it appears in the published ad — the as-run version",
      ],
      receivesExtra: [
        "The advertiser evidence pack from the research's Ad Flight Seal: creative + disclosure as published, sealed at flight time",
      ],
      afterCommencement:
        "Each flight is sealed as it runs from 21 December 2026; the sealed as-run record is the advertiser's own evidence that the disclosure ran as published, independent of the platform carrying the ad.",
    },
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
    fulfilment: {
      status: "defined",
      seals: [
        "The ad creative exactly as published",
        "The synthetic-performer disclosure as it appeared in the ad as run — its placement in the creative as published, not the pre-upload file",
      ],
      checklist: [
        "The final creative as published",
        "The disclosure as it appears in the published ad — the as-run version",
      ],
      receivesExtra: [
        "The advertiser evidence pack from the research's Ad Flight Seal: creative + disclosure as published, sealed at flight time",
      ],
      afterCommencement:
        "Each flight is sealed as it runs from 1 January 2027; the sealed as-run record is the advertiser's own evidence that the disclosure ran as published, independent of the platform carrying the ad.",
    },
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
    fulfilment: {
      status: "defined",
      seals: [
        "The overseas producer's batch emissions data — the actual producer data for the batch, sealed once at production time, in place of HMRC default values",
      ],
      checklist: [
        "The producer's actual emissions data for the batch, as measured at production",
        "The identity of the batch the data belongs to, so the pack binds to that batch",
      ],
      receivesExtra: [
        "One producer evidence pack for the batch, reusable by every UK importer of that batch instead of the same data being re-collected per declaration",
        "The recomputation of the pack figures against HMRC default values — Apex Infrastructure's reported-vs-benchmark comparison",
      ],
      afterCommencement:
        "The pack is kept across the six-year recordkeeping period and reused across importers; the research's path is the same pack shape serving EU CBAM as well — one producer pack, many borders.",
    },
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
    fulfilment: {
      status: "defined",
      seals: [
        "Your privacy notice exactly as published before commencement",
        "The state of your consent records before commencement — the pack seals a consent-log extract hash",
        "The Rule 3 mapping for the notice: the itemised description of the data and the withdrawal link, checked against the notice as published",
      ],
      checklist: [
        "Your privacy notice as published",
        "A consent-log extract covering the pre-commencement consent records",
        "The notice's Rule 3 items as they appear: the itemised data description and the withdrawal link",
      ],
      receivesExtra: [
        "The DPDP commencement pack in the research's template: notice as published + consent-log extract hash + Rule 3 checklist mapping",
      ],
      afterCommencement:
        "Section 5(2) requires notice to everyone who consented before commencement — the sealed pack is the provable record of the pre-commencement state that duty refers back to, and it can only exist if it was sealed before 13 May 2027.",
    },
  },
  {
    id: "in-brsr-core",
    country: "India",
    act: "SEBI BRSR Core — first assurance for listed ranks 501–1,000 (FY 2026-27)",
    shortName: "BRSR Core first assurance",
    commencementDate: "2027-09-30",
    dateNote: "Approximate outer marker only — SEBI sets no single filing date. The duty attaches to FY 2026-27 (top 1,000 listed entities by market capitalisation; SEBI circular SEBI/HO/CFD/CFD-PoD-1/P/CIR/2025/42, 28 Mar 2025, glide path), and each company's assessed BRSR Core is filed with its own annual report, so filings land across 2027 — most by ~30 Sep 2027.",
    requires:
      "SEBI's phased BRSR Core assessment/assurance reaches the top 1,000 listed companies in FY 2026-27. Ranks 501–1,000 face first-time independent assurance of 49 KPIs across 9 attributes.",
    sealBefore:
      "Your reported KPI figures sealed as published, before assurance — so the first assured filing can be read against the pre-assurance reported state, figure by figure.",
    surface: "Apex Infrastructure reported-vs-recomputed index + APEX PSI seal",
    surfacePath: "/seal",
    source: TEN_SEATS,
    fulfilment: {
      status: "defined",
      seals: [
        "Your reported BRSR Core KPI figures exactly as published — sealed as they are published, before assurance",
      ],
      checklist: [
        "Nothing to upload: this record is built from your published filing — the figures as they stand in it",
        "The filing itself as published, so the sealed figures bind to that document",
      ],
      receivesExtra: [
        "The sealed reported-state record for the filing, and the reported-vs-recomputed index entry built from it — Apex Infrastructure's recomputation of the 49 KPIs across the 9 attributes",
      ],
      afterCommencement:
        "When the first assured filing lands, it can be read against the sealed pre-assurance reported state, figure by figure.",
    },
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
    fulfilment: {
      status: "defined",
      seals: [
        "The pre-report baseline: your Scope 1 and 2 figures as they stand in the already-public NGER dataset, recomputed and sealed before your first Sustainability Report appears",
      ],
      checklist: [
        "Nothing to upload: the baseline is built from the public NGER record",
        "The legal entity whose NGER record forms the baseline",
      ],
      receivesExtra: [
        "The sealed pre-report baseline, with the recomputation record against the NGER dataset — the baseline the reported-vs-recomputed index stands on",
      ],
      afterCommencement:
        "When Group 2 first Sustainability Reports land in late 2027, each reported figure is read against this sealed baseline in the reported-vs-recomputed index.",
    },
  },
  {
    id: "eu-ai-act-annex-iii",
    country: "European Union",
    act: "EU AI Act — Annex III high-risk obligations (registration and the EU database apply from 2 Aug 2026)",
    shortName: "AI Act Annex III + Art 71",
    commencementDate: "2027-12-02",
    dateNote: "2 Dec 2027 is the Annex III obligations date (Article 113(c)(i) as amended). The Article 49 registration duty and Article 71 database apply from 2 Aug 2026 under Article 113's general date — see requires.",
    requires:
      "Annex III high-risk obligations (Chapter III, Sections 1–3) apply from 2 December 2027, as moved by Regulation (EU) 2026/1744. Registration (Article 49), conformity assessment (Article 43) and the Article 71 EU database are not postponed by that amendment — they sit in Chapter III Section 5 and Chapter VIII, which Article 113 leaves on the general application date, 2 August 2026. Registration is pre-market: the Annex IV technical documentation, the Article 9 risk file and the Article 12 logs must exist before placing on the market, and material inaccuracies in registration attract penalties of €7.5M / 1.5%.",
    sealBefore:
      "Each version of the technical file, sealed as it evolves through 2027 — the only provable record of what the conformity assessment actually assessed, version by version, tied to the registration record.",
    surface: "APEX PSI seal — version-chain sealing of the technical file, verified on the free public layer",
    surfacePath: "/seal",
    source: TEN_SEATS,
    fulfilment: {
      status: "defined",
      seals: [
        "Each version of the Annex IV technical documentation, sealed as it evolves",
        "The Article 9 risk management file, version by version",
        "The Article 12 logs record, as it stands at each version",
      ],
      checklist: [
        "The current version of the Annex IV technical documentation",
        "The Article 9 risk management file",
        "The Article 12 logs, as kept",
      ],
      receivesExtra: [
        "The version-chain record: every sealed version of the technical file, tied to the Article 71 registration record — the provable record of what the conformity assessment actually assessed",
      ],
      afterCommencement:
        "The chain continues through registration: the version that was registered is identifiable in the chain, and later versions seal on top of it — what changed after registration is as provable as what stood before it.",
    },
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
    fulfilment: {
      status: "defined",
      seals: [
        "The machine-readable SBOM of the exact version that was CE-marked — at least top-level dependencies — sealed at release",
        "The technical documentation file for that version, including the risk assessment, sealed at release",
      ],
      checklist: [
        "The SBOM of the release version, in CycloneDX or SPDX form",
        "The technical documentation for that version, including the risk assessment",
      ],
      receivesExtra: [
        "The at-release record: SBOM + conformity file of the CE-marked version, sealed at release",
      ],
      afterCommencement:
        "Technical documentation must be kept for 10 years — the sealed at-release record is what a market-surveillance authority asks for years later. An SBOM regenerated later is not the SBOM of the 2027 release.",
    },
  },
];

/** Countries in first-appearance order, for the country selector. */
export const COMMENCEMENT_COUNTRIES: string[] = Array.from(
  new Set(COMMENCEMENTS.map((c) => c.country)),
);

export const actsForCountry = (country: string): Commencement[] =>
  COMMENCEMENTS.filter((c) => c.country === country);
