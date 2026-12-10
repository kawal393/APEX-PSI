import { Helmet } from "react-helmet-async";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const TITLE = "Corrections & Undertakings — Apex PSI";
const DESCRIPTION =
  "Every public correction Apex PSI has made, dated and plain. When we get it wrong we say so here, and the record keeps its shape.";

const ENTRIES = [
  {
    date: "11 December 2026",
    said:
      "The entry of 20 October 2026 on this page records, as the latest pricing measurement on the public record, that APEX PSI — Pro at $11.00 USD per month and APEX PSI — Ultra at $55.00 USD per month are each charged by exactly one live link in the served file; that APEX PSI Prover at $49.00 USD per month has a live link on the account that no page reaches; and that APEX PSI — NDIS Integrity Shield at $500.00 AUD per year is an active price with no checkout link at all. The undertaking of 6 October 2026 on this page says that when a pricing or payment statement on this page stops being true, a new dated entry says so here on the same day the change ships. Until today, no entry recorded what happened to those prices, so the newest pricing statement on this page described prices the site no longer charges.",
    now:
      "The pricing changed on 10 December 2026, and this entry is one day late against our own undertaking; the lateness is recorded here rather than backdated. Measured on 11 December 2026 against the served site: /pricing shows every hosted tier at $0 — Free (100 receipts per day), Pro (2,000 receipts per day) and Ultra (20,000 receipts per day) — each described as free forever, with no card and no payment, and no page fetched in the same sweep carries the $11 or $55 prices. The measurement of 20 October 2026 stands on this page as the record of what was charged on that day; it is superseded as a statement of current pricing, not edited and not deleted. Whether the four prices named on 20 October have been archived on the merchant account cannot be read from the site, and this entry does not claim it: what a visitor can be charged is set by the pages and links the site serves, and those now serve $0 at every tier.",
    undertaking:
      "A pricing statement on this page is a statement about the day it names. When pricing changes, the change is recorded here, dated, on the day it ships; an earlier measurement is left standing as history and is named superseded, never rewritten to make the record look continuous; and a price the site no longer serves is not left as the newest word on this page.",
  },
  {
    date: "6 December 2026",
    said:
      "The article-claims guard and its dry run reported a complete audit of 1,000 published articles. That was not complete: the public data API caps a response at 1,000 rows, and the library held 1,744 published articles. The first 505-finding plan therefore left 744 public rows unexamined.",
    now:
      "The guard and correction planner now paginate in stable id order, require an exact total and fail on duplicate, missing or partial pages. The full read measured 712 banned claims across 272 articles, including 72 article URLs carrying the retired phrase. The correction changed 243 text or slug rows and 118 keyword arrays — 272 unique articles — through the same substitution table proven by the self-test. All 72 slugs were renamed with zero collisions, and the existing shared rewrite rule sends every old address to its current article. The post-write read found no banned claim and no introduced a/an disagreement in any of the 1,744 rows. Every changed field and destination URL was also compared with the apply report and matched exactly. The CI job is no longer advisory: a future banned claim or incomplete read now fails the deployment checks.",
    undertaking:
      "A corpus audit is complete only when it proves that every published row was read. A response limit is a page boundary, never a corpus boundary; old public URLs keep working after a correction; and a claim about all articles is made only after a post-write scan of all articles passes.",
  },
  {
    date: "15 November 2026",
    said:
      "Six public surfaces still told a stranger to install a verifier release the indexes no longer serve. The license page, the SDK table, the verify page, the pramaan page, the adversarial-review panel, llms.txt, llms-full.txt and the machine-readable protocol card named 1.5.0 as the published version; the README named 1.3.0, a release that contains no signature verification at all; and the security note told builders that 1.2.0 and earlier were the unsafe ones, which stopped being the whole truth once 1.3.0 and 1.5.0 were published. Meanwhile the 1,000 published articles under /articles — read at runtime by this site's own library page, written in a batch by a generator nobody re-reads since — were measured line by line for the first time, and 505 instances still called the product \u201ccryptographic truth\u201d, \u201ctamper-proof\u201d, \u201cirrefutable\u201d, \u201cindisputable\u201d, \u201ccompliant by design\u201d or \u201cthe world's first\u201d. Thirty-three of those articles carry one of those words in their own URL.",
    now:
      "The version copy is corrected and the correction is held by a guard instead of by memory. Both indexes are read at build time: npm serves apex-psi-verifier 1.6.0 and PyPI serves psi-verifier 1.6.0, measured 15 November 2026, and every install line, pin instruction and published-version claim in our own copy now names 1.6.0 and names what each earlier release actually does — 1.2.0 checks no signature at all, 1.3.0 reports a declared post-quantum signature as verified without checking it, 1.5.0 cannot verify an RFC 9162 consistency proof. The README, which is what a developer reads first, no longer tells anyone to pin 1.3.0. The guard is scripts/version-truth-check.mjs, and its failure case is demonstrated rather than asserted: pointing one install line back at 1.5.0 turns the run red with the file and the line named. At that time the article corpus was not yet corrected in the database; its completion is recorded separately on 6 December 2026. scripts/article-claims-check.mjs had found 505 banned claims and scripts/article-claims-fix.mjs had prepared the change plan, backup and dry run. That debt was recorded rather than described as done, and the guard remained advisory until the rows were written. Meanwhile every URL that carried a renamed word now resolves \u2014 /articles/ asks the current slug rules before it says an article does not exist, so an address already in a search result or a bookmark keeps working.",
    undertaking:
      "A version on this site is the version the registries serve on the day it is read, and a claim about the product is checked against every row the public can read, not against the pages somebody remembered to re-read. Where a correction is staged but not applied, this page says which one and what is missing \u2014 a 505-finding debt in a batch-written corpus is stated as an outstanding debt, with the guard that measures it, and not as work that was done.",
  },
  {
    date: "12 November 2026",
    said:
      "The clock on the home page read “Active since 27 February 2026 · 11:02 UTC”. The date was right — it is when this project began — but the 11:02 was a constant typed into the code with nothing behind it. No commit, no receipt, no way for a visitor to check it, and no way for us to prove it had not been edited.",
    now:
      "The date is not merely right, it is provable, and it was provable before tonight: measured today against the public repository, the first commit of this project is e78a7e968497597ed0f7396a2ea7dccccde94872, authored and committed at 2026-02-27T11:25:56Z, message “Branding refined across site”. The commit before it is a Lovable template dated 2025-01-01, so that is where this project starts, and anyone can confirm it with one command: git log --reverse --format=%cI | head -1. The clock now reads 11:25 UTC — the measured minute rather than the remembered one — and carries the commit it is anchored to, linked, directly beneath it. The public ledger is a different subject with a later date and is not passed off as the start: its first row is 2026-08-22T10:43:09Z, read live from the ledger-stats endpoint today (5,958 receipts, 4 confirmed anchors). The card at /.well-known/apex-protocol.json now names the project start with its commit and the ledger start with its endpoint, each with its subject.",
    undertaking:
      "A date on this site says what it is a date of. When this project was built, when the public ledger opened, and when a draft was filed are three different dates; the home page names the first, the impact wall names the second, and the card carries both with the command that checks them. A timestamp no one outside this repository can recompute is not evidence, and this one now can be.",
  },
  {
    date: "12 November 2026",
    said:
      "public/.well-known/apex-protocol.json — the machine-readable protocol card this site publishes — described draft-singh-psi-http as “not filed”, with a note that it has no datatracker record. It titled draft-singh-apex-psi-04 “APEX PSI Predicate Registry and Proof Formats”, gave draft-singh-psi revision 01, and carried two expiry dates the datatracker does not hold. The same card named 1.3.0 as the published verifier version and 1.4.0 as the source version, while both indexes serve 1.5.0. The /standards page claimed 62+ PSI predicates against a registry it prints itself, which holds 33. The home page countdown and the global regulation map printed the Article 50 penalty tier as €35,000,000 or 7% of global turnover — the tier that belongs to Article 5 prohibited practices. The downloadable record on the dashboard stated that the company “has undergone an EU AI Act compliance assessment via the APEX PSI verification platform”, and it carried the line “ABN: [Registration Number]”. A component that generated its own counters was in the tree: 47 organisations plus 2.4 per day from a hardcoded launch date, 112 enquiries plus 2.8 per day, 9 jurisdictions plus one every twelve days.",
    now:
      "Measured on 12 November 2026 against the datatracker, the card was wrong in both directions and seven documents are filed, not five. Every one of these returns HTTP 200 on its series URL and is an Active individual Internet-Draft in the Informational category: draft-singh-psi revision 02 (expires 16 April 2027), draft-singh-psi-http revision 00 (16 April 2027), draft-singh-psi-agent revision 01 (16 April 2027), draft-singh-psi-merkle revision 01 (16 April 2027), draft-singh-psi-post-quantum revision 00 (19 January 2027), draft-singh-apex-psi-04 revision 01 (16 April 2027) and draft-singh-apex-psi-05 revision 02 (10 February 2027). None is an approved standard, none is adopted by a working group, and none carries IETF endorsement; the card now says so beside the list, and carries the measured date. The card's “not filed” line was false. The real title of draft-singh-apex-psi-04 is “PSI-04: State-Chain Receipts for Records Concerning Vulnerable Persons”, not the title the card gave it, and two of its expiry dates were wrong. The verifier block now names 1.5.0 as published and 1.5.0 as source, measured 12 November 2026, and records rule R11.7 — a declared post-quantum signature is checked when a checker for that algorithm is supplied and reported unverifiable when none is, so it is never reported as verified. The predicate count is 33, measured by enumerating every predicateId in this repository rather than by counting the rows on one page. The Article 50 tier is Article 99(4): €15,000,000 or 3% of worldwide annual turnover; €35,000,000 or 7% under Article 99(3) applies to Article 5 prohibited practices, not to Article 50, and both pages now say which is which. The downloadable record states that it shows a self-assessment the company ran through the platform and that it is not a compliance decision, a legal opinion or a regulator's finding; it carries the ABN instead of a placeholder. The counter component is deleted: nothing referenced it, and it was a number that grew because a formula said so.",
    undertaking:
      "A draft is called filed only when its datatracker series URL returns 200 — the revision-suffixed URLs answer 404, so the series URL is the one a checker opens — and the card now carries the date it was measured. A predicate count is measured by enumerating the registry, a penalty tier by the article that sets it, and a version pin by what the index serves. Nothing on this site states a number that is only a formula's output.",
  },
  {
    date: "12 November 2026",
    said:
      "The pages that name an install command — /license, /sdk, /verify, /pramaan, the technical-specifications card and this file's own entry of 19 October — told every visitor to pin apex-psi-verifier@1.3.0 and psi-verifier==1.3.0, and recorded 1.3.0 as the release that rejects a forged seal.",
    now:
      "Measured from the artifacts the indexes serve, on 7 November and again today: 1.3.0 does check the Ed25519 signature and does reject that forgery, but it reads a declared post-quantum signature without verifying it. A seal carrying a genuine Ed25519 signature plus pq_alg \"ML-DSA-65\" and 512 bytes of random noise came back conformant=true, signature_status=verified, authentic=true from npm 1.3.0 and from PyPI 1.3.0 — the claim was copied into the verdict instead of checked. Rule R11.7 closes that gap and verifier 1.5.0 carries the rule; the text both languages emit is \"a claimed post-quantum signature nobody verified is not a verified one — rule 11.11\". As of today both indexes serve 1.5.0 as latest, the same forged envelope is refused in Node and in Python, and every install instruction on this site names 1.5.0. The npm rail's first attempt at 1.5.0 failed before publishing, and the reason is recorded here rather than quietly fixed: the packaged CLI used a top-level await, which has no CommonJS emission, and the package inherited this website's root tsconfig, so the declaration step died on node:fs, process and a .ts specifier. Three releases shipped a bin entry point that no rail had ever executed; one step now runs dist/cli.cjs and dist/cli.js against the fixture inside the tarball.",
    undertaking:
      "scripts/registry-truth-check.mjs drives the bytes npm and PyPI actually serve: the genuine seal, the hash forgery, a genuine seal wearing a fabricated post-quantum claim, and — since 1.6.0 — the split view, where an operator holding the log shows one client a tree and another client a different tree at the same moment, which an inclusion proof cannot see and an RFC 9162 consistency proof can. It fails if either index accepts any of those, or if the published release stops carrying the consistency-proof API at all. The 1.2.0 and 1.3.0 artifacts are installed alongside as the demonstrated failure cases so the guard cannot go blind by passing everything. The job that runs it reports rather than gates, because a registry outage is not a defect in the verifier, and the 07:00 scan reads its answer. A release is measured by what a stranger installs, not by what our build directory contains.",
  },
  {
    date: "21 October 2026",
    said:
      "public/llms.txt — the plain-text summary this site publishes for AI answer engines — stated that the Compliance-Receipt specification \u201cis in preparation and has not been filed\u201d, and named draft-singh-psi revision 01 as the PSI document on the IETF record. The correction of 19 October 2026 records that nineteen public surfaces were re-read against the datatracker and fixed. This file was not one of them.",
    now:
      "Re-measured on 21 October from the IETF archive: draft-singh-psi-02, draft-singh-psi-http-00, draft-singh-psi-agent-01, draft-singh-psi-merkle-01 and draft-singh-psi-post-quantum-00 each return HTTP 200, with the same expiry dates published here on 19 October. All five remain Individual Submissions in the Informational category: none is an approved standard, none is adopted by a working group, none carries IETF endorsement, and the file now says so beside the list. The sentence stayed false in the one place it matters most to a stranger, because a plain-text file is exactly what a model repeats without any of the page around it. The same file named four of the six tools the hosted manifest advertises and none of the five tools the installable npm server exposes, gave no version number for either verifier, and gave no free allowance. It is rewritten, and public/llms-full.txt is published beside it with the receipt field names read out of the notary that issues them, the limit we have not closed \u2014 the live ledger key signs the Merkle leaf while rule R11 specifies an Ed25519 signature over the ASCII seal_hash, so a hosted receipt proves publication and integrity and not the publisher\u2019s identity \u2014 and one methodology paragraph an auditor can paste into a workpaper. Two facts about our own checking are recorded here rather than quietly fixed. First, the served bundle had no Bitcoin or OpenTimestamps field in it at all: anchoring is a separate endpoint, and a table in the new file that had implied otherwise was corrected before it shipped. Second, scripts/live-copy-check.mjs reads the file a browser receives, so every public/*.txt sat outside the only guard that watches what a visitor actually gets.",
    undertaking:
      "A correction is not finished until the machine-readable copies carry it. scripts/static-copy-check.mjs now compares the live bytes of llms.txt and llms-full.txt against the committed bytes, fails on a false claim still being served, and exits non-zero on drift or absence; its failure case is today\u2019s own red run, which is the state this entry exists to end. A file no guard reads is a file that will drift, and the guard now reads it.",
  },
  {
    date: "20 October 2026",
    said:
      "The corrections entry of 19 October 2026 stated that three products were found active \u201cwhile no page names or prices them\u201d, and that APEX PSI Prover at $49 per month \u201cis still not named or priced on any page\u201d. It also recorded the store as holding 35 active products and 40 active prices, of which five are APEX PSI.",
    now:
      "Two things in that sentence were wrong, and both were found by measuring again rather than by re-reading it. First, the Products page has named a product called PSI Prover API the whole time, with its own feature list and its own button that reads \u201cRead the API docs\u201d; it carries no price and no way to pay. So \u201cno page names it\u201d was false \u2014 named, yes; priced, no; buyable, no. Second, the only place the number 49 appears anywhere in the file the browser receives is on this page, inside the sentence that says the number appears nowhere. A number written in prose is not a price offered to a customer, and the check that should have seen the difference was not looking at the difference at all. The fourth-door check has been rebuilt so that it no longer guesses from names. It now reads every checkout link on the merchant account, asks that link itself which price it charges, and matches that price against the links the served page actually carries. Measured on 20 October against the live site: the store holds 33 active products and 38 active prices, of which four carry the words APEX PSI. APEX PSI \u2014 Pro at $11.00 USD per month and APEX PSI \u2014 Ultra at $55.00 USD per month are each charged by exactly one live link, and both of those links are in the served file, so the two buttons on the page can take money and are proven to be the buttons for those prices. APEX PSI Prover at $49.00 USD per month has a live link on the account that no page reaches. And a fourth active APEX PSI price that nothing in our record had ever named was found: APEX PSI \u2014 NDIS Integrity Shield at $500.00 AUD per year, which has no checkout link at all and no number anywhere on the site. It stayed invisible because the check filtered products against a hand-written list of name fragments, and a product whose name is not on the list cannot be seen by it; that list is gone and the check now looks at every price whose product carries the words APEX PSI. The check also gained a second fatal rule: a button the page carries that cannot charge \u2014 a link that is not on this account, is switched off, or sells only archived prices \u2014 is now a contradiction, and the rule is proven by injecting a link no account owns and watching the run fail. Revenue is still measured rather than described: two customer records, both the operator\u2019s own, one active subscription the operator bought through this site\u2019s own checkout, and no third party has paid anything.",
    undertaking:
      "A price is offered only when the page carries the link that charges it, and a number appearing in prose proves nothing. The pairing between a button and a price is now made through the price identifier inside Stripe\u2019s own link object rather than through a product name, the check looks at every APEX PSI price instead of a hand-written list of names, and its new dead-button rule is demonstrated by an injected link that cannot exist on any account. The blind spot that kept a $500 annual price invisible to our own guard is recorded here instead of deleted from the record. Any active APEX PSI price that the site neither names with a button nor leaves alone will keep appearing on this page until it is either priced on a page or archived.",
  },
  {
    date: "19 October 2026",
    said:
      "The corrections of 30 September and 6 October 2026 described the paid hosted tiers as \u201cBuilder $11/mo\u201d and \u201cScale $55/mo\u201d, and the Products page tells suppliers of the transparency console that \u201cNo listing fee \u2014 there is no fee.\u201d",
    now:
      "The tier names were wrong: what shipped and what the merchant account sells are Pro at $11 per month and Ultra at $55 per month, and the legacy Builder and Scale identifiers survive only inside the provisioning code so that existing keys keep working; and the sentence about a listing fee was contradicted by the merchant account. On 19 October the payment channel was measured rather than described \u2014 the store held 35 active products and 40 active prices, of which five are APEX PSI, and the Pro and Ultra checkout links wrap exactly the two price identifiers the site\u2019s own code names. That measurement found two faults. First, three APEX PSI products were active on the account while no page names or prices them and no button reaches them: a Verified Supplier Registry Listing at $199 per month, an Article 50 Conformity Receipt at $29 once, and APEX PSI Prover at $49 per month. Second, the registry listing was one of them, so the sentence \u201cthere is no fee\u201d and an active product called \u201cVerified Supplier Registry Listing\u201d were both on the record at the same time. Both faults were closed the same evening. The $199.00 monthly price (price_1U0KPp1dcr4wA5Tx68sJ4Jfs) and its product are archived: publishing what a supplier does is a public-signal report, and charging a supplier to appear in it would have priced presence, not evidence. The $29.00 one-time Article 50 Conformity Receipt (price_1U0KNS1dcr4wA5TxmP1x1nze) is archived too, and for a reason already on this page: the withdrawal of 3 September was of outcome-priced and per-proof commerce, and it stands \u2014 a price attached to one receipt is per-proof commerce whatever it is called, and no tier of cryptography is sold above what the free receipt already carries. What the account now sells is hosted capacity only: Pro at $11 per month, Ultra at $55 per month, and Prover at $49 per month, the last of which is still not named or priced on any page and remains open. The measured revenue position is published here rather than described: the account holds two customer records, both the operator\u2019s own, and one active subscription \u2014 a Pro subscription the operator bought through this site\u2019s own checkout on 2 October 2026 at $11 per month, whose first charge attempt failed and whose second succeeded a minute later. No third party has yet paid anything. What did ship today: Pro and Ultra can be paid by card with no account and no conversation, at the same prices, and the key is issued after signing in with the email on the card.",
    undertaking:
      "A product the merchant account sells as active may not be described elsewhere as free, and a price the site quotes must be reachable by a button that charges it. Both halves are checked against the live store by scripts/commerce-truth-check.mjs, whose demonstrated failure case is the 19 October red run: the served \u201cthere is no fee\u201d sentence beside an active $199.00 USD monthly listing price. That contradiction stood for hours, not months, and it is recorded here with the price identifiers that were withdrawn, so the interval in which both halves existed is part of the public record rather than a line removed from it.",
  },
  {
    date: "19 October 2026",
    said:
      "The corrections of 4 September and 1 October 2026 recorded that no Apex package is published to npm or PyPI, that all nine names return 404, and that every install instruction clones the repository. /how-to-use, /verify and the technical-specifications card went further and told visitors the verifier itself was not published to a registry and had to be built from source.",
    now:
      "The verifier is published, and the claim was measured from the artifacts the registries actually serve rather than from our own build directory. apex-psi-verifier 1.3.0 is on npm and psi-verifier 1.3.0 is on PyPI; on both indexes latest points at 1.3.0, both releases were built by CI under OIDC trusted publishing, and the npm release carries a provenance attestation. The served tarball and wheel were downloaded and forged against: version 1.2.0 accepts a forged seal, because it contains no signature verification at all, and version 1.3.0 rejects the same bytes in Node and in Python. Version 1.2.0 stays installable for anyone who deliberately pins it, and the pages that name an install command say so. The four adapter packages under @apex/ are still not published to any registry, so the instructions that clone them from the repository remain correct — that half of the 1 October entry is untouched.",
    undertaking:
      "A registry is believed by installing what it serves and running the check against those bytes, not by reading our own source tree. No install instruction on this site may name a package the public index does not resolve, and the guard that holds that line is scripts/registry-truth-check.mjs, whose demonstrated failure case is the 1.2.0 artifact that still accepts a forgery.",
  },
  {
    date: "19 October 2026",
    said:
      "Nineteen public surfaces stated that the Compliance-Receipt header specification had not been filed with the IETF, and the working text published at /ietf/draft-singh-psi-http-01.txt asserted that the only PSI document on the IETF record was draft-singh-psi revision 01.",
    now:
      "Both are out of date, and the undertaking recorded on 1 October — that a draft is called filed only when its datatracker record is verified — is what caught it. Re-read against the datatracker on 19 October, five PSI documents are Active individual Internet-Drafts in the Informational category, all authored by K. Singh: draft-singh-psi revision 02 (posted 13 Oct 2026, expires 16 Apr 2027), draft-singh-psi-http revision 00 (posted 13 Oct 2026, expires 16 Apr 2027), draft-singh-psi-agent revision 01 (posted 13 Oct 2026, expires 16 Apr 2027), draft-singh-psi-merkle revision 01 (posted 13 Oct 2026, expires 16 Apr 2027) and draft-singh-psi-post-quantum revision 00 (posted 19 Jul 2026, expires 19 Jan 2027). None of them is an approved standard, none is adopted by any working group, and none carries IETF endorsement; the copy says so wherever it names one. The local revision 01 working text is still unsubmitted and now says exactly that, together with which revision is the filed record. Nothing on this page was rewritten — the 1 October entry stands below as it was written.",
    undertaking:
      "Filing status, revision numbers and expiry dates are read from the IETF datatracker on the day the sentence is written, never carried over from the last time it was checked. An under-claim is corrected with the same urgency as an over-claim: a public record we hold and do not state is still a statement that is false.",
  },
  {
    date: "6 October 2026",
    said:
      "The corrections of 4 September and 30 September 2026 said that sealing carries no charge because no payment processor exists, and that referral payouts were withdrawn and removed from the code.",
    now:
      "Both statements are now out of date, and this entry replaces them. The protocol, the specification, the schema and the MIT verifier are free forever, and checking any receipt needs no account. Hosted sealing above the free allowance is a paid API service processed by Stripe. The ten-seat Founding Member registry pays a disclosed referral commission of 25% of the net revenue APEX actually receives from a customer the member personally referred, for that customer's first 12 months. Nothing is paid for recruiting members, joining costs nothing, and the right to a commission cannot be transferred, sold or tokenised. The earlier entries stay below unchanged, so the record keeps its shape.",
    undertaking:
      "When a pricing or payment statement on this page stops being true, a new dated entry says so here on the same day the change ships.",
  },

  {
    date: "1 October 2026",
    said:
      "The preprint and the research pages presented an arXiv identifier, a DOI, peer review and third-party validation that do not exist, and quoted O(1) tamper detection, a 3-node MPC and zero-knowledge commitments as live capability.",
    now:
      "The paper is labelled a self-hosted preprint, not peer reviewed, with no identifier and no conference submission. Tamper detection is stated as a chain recompute. The quorum is described as redundant nodes operated by Apex, not multi-party computation. Every endorsement sentence in the source list is deleted and the list is retitled Sources & Related Reading, with an explicit note that none of those sources reviewed, tested or adopted APEX PSI.",
    undertaking:
      "No capability, citation, identifier or third-party endorsement appears on this site unless the artefact resolves and the code that implements it can be pointed to.",
  },
  {
    date: "1 October 2026",
    said:
      "The specification page published a normative-looking receipt structure with fields (receipt_id, payload.context, signature.suite, inclusion.path) that no emitter or verifier in the repository produces or reads.",
    now:
      "The published structure is the real one: the PSI-SEAL/1.0.0 seal envelope, with the field set the code actually builds and checks, and a note that action receipts returned by /v1/notarize carry a smaller different field set.",
    undertaking:
      "Every public schema example on this site is taken from the shipped code that generates it, not written to describe the idea.",
  },
  {
    date: "1 October 2026",
    said:
      "Fourteen public surfaces, including the machine-readable /.well-known/apex-protocol.json, described draft-singh-psi-http-01 as a filed IETF draft and pointed at a datatracker record that returns 404. Others cited draft-singh-psi-00, which revision 01 superseded.",
    now:
      "The Compliance-Receipt header is everywhere labelled a working specification in preparation that has not been filed, with no datatracker link. The filed document is named correctly: draft-singh-psi revision 01, individual submission, Informational, expiring 3 March 2027, not an approved standard. Citations were rebuilt to match.",
    undertaking:
      "A draft is called filed only when its datatracker URL returns 200, and that is re-checked before any revision is published.",
  },
  {
    date: "1 October 2026",
    said:
      "The deployed build still carried a referral and commission programme, an unlock-by-inviting gate, a partner earnings and white-label console, and a marketing card offering white-label protocol infrastructure, after this page recorded their removal.",
    now:
      "The components are deleted, the affiliate disclaimer is replaced by a plain statement that no referral, affiliate or commission programme exists, and the deployment cards no longer offer white-label infrastructure or describe Apex as a certifier. The operator wall is empty by design and fills only when a published receipt recomputes.",
    undertaking:
      "A removal is recorded here only when it is live, not when it is written. Until a change is deployed it is described as pending.",
  },
  {
    date: "29 September 2026",
    said:
      "The site used blanket language saying every APEX-hosted service was free without limit, while the live receipt API enforced a public allowance.",
    now:
      "Independent verification and self-hosted use remain free. The public APEX-hosted allowance is 20 receipts per minute and 100 per day; Pro, Ultra and Institutional operated products provide higher capacity by direct agreement.",
    undertaking:
      "Licensing freedom and hosted-service capacity are stated separately. A free verifier is never presented as unlimited use of APEX-operated infrastructure.",
  },
  {
    date: "3 September 2026",
    said:
      "The founding page published a finder fee: 20% on introductions to litigation funders.",
    now:
      "No fee is charged, and none is published, for introducing anyone to a litigation funder, a lawyer or any other third party. The fee line is deleted.",
    undertaking:
      "Such a fee could have required an Australian financial services licence and risked champerty. None is charged and none will be.",
  },
  {
    date: "3 September 2026",
    said:
      "The platform's original name appeared in code, copy, comments, filenames, assets, mailboxes and hostnames.",
    now:
      "The name is retired everywhere a stranger can read. Two untouchable places keep it by design: the live ledger table names and the already-applied historical migrations, which are the database's own record and are never shown as text to any visitor.",
    undertaking: "A dead brand stays dead: no new file, mailbox, hostname or comment carries it.",
  },
  {
    date: "3 September 2026",
    said: "The site footer stated \u201cAustralian Provisional Patent \u2014 Filed\u201d.",
    now:
      "No provisional application has been filed. The footer reads \u201cNo patent claimed \u2014 open standard (MIT)\u201d.",
    undertaking:
      "No patent, filing or grant is mentioned on this site unless a filing number can be produced on demand.",
  },
  {
    date: "3 September 2026",
    said:
      "The engine header described itself as an \u201cEU AI Act Enforcement Layer\u201d.",
    now:
      "Apex holds no enforcement power of any kind. The header reads \u201cEU AI Act transparency verification \u00b7 a compliance instrument, not an authority\u201d.",
    undertaking:
      "Enforcement belongs to regulators and courts. This platform verifies; it never enforces.",
  },
  {
    date: "3 September 2026",
    said:
      "The pause control and its error messages cited EU AI Act Art. 14 as if the Act created a protocol pause mechanism.",
    now:
      "Article 14 is the human-oversight obligation for high-risk systems; there is no statutory pause. All labels now read \u201cArt. 14 principle\u201d or \u201chuman-oversight pause\u201d.",
    undertaking: "Legal citations on this site name principles, never invented mechanisms.",
  },
  {
    date: "3 September 2026",
    said:
      "The engine badge printed the number of ledger entries loaded at startup (capped at 500) as \u201cpersisted\u201d, understating the ledger, which holds thousands of receipts.",
    now:
      "The badge reads \u201clatest loaded\u201d. The full ledger count is published on the impact wall, fetched live from the public ledger.",
    undertaking: "A counter shows what it actually measures, or it does not ship.",
  },
  {
    date: "3 September 2026",
    said:
      "The site published commercial tiers, per-unit prices, subscriptions and checkout: paid plans, a fee schedule with dollar amounts, \u201cContact sales\u201d offers and card and on-chain payment flows.",
    now:
      "All commerce is withdrawn. The protocol, the verifier, sealing and verification are free, with no account and no key. No price, tier, subscription, purchase offer or checkout appears anywhere on the site.",
    undertaking:
      "Charging for evidence gave anyone a reason to doubt the record, and paid tiers implied a standing Apex does not hold. Verification stays free so the record can be checked by anyone, at no cost, without asking us.",
  },
  {
    date: "4 September 2026",
    said:
      "The public repository README told developers to run \u201cnpm install @apex/psi-sdk\u201d.",
    now:
      "No Apex package is published to npm or PyPI \u2014 all nine names return 404. Every install instruction now clones the repository and installs from the local path, and each package is marked \u201cnot published\u201d.",
    undertaking:
      "No install command is published unless it runs as written against a registry that actually serves the package.",
  },
  {
    date: "4 September 2026",
    said:
      "The README, the paper, the IETF draft text and several pages described the protocol as \u201cOptimistic ZKML\u201d and listed \u201cZK-SNARK fraud proofs\u201d, with one row marked \u201cLive\u201d.",
    now:
      "There is no zero-knowledge system here: no ZK-SNARK, no ZKML, no circuit, no trusted setup and no pairing check. The implemented stack is SHA-256 hash chains, Merkle trees, RFC 8785 (JCS) canonicalisation, Ed25519 and post-quantum LMS/ML-DSA signing. The BN128 code is labelled everywhere as an experimental demonstration that is not zero-knowledge.",
    undertaking:
      "A cryptographic primitive is named only where it is implemented. Research placeholders carry the word experimental in the same sentence.",
  },
  {
    date: "4 September 2026",
    said:
      "The protocol was advertised as \u201c43 Predicates \u00b7 9 Jurisdictions \u00b7 3 Institutional Nodes\u201d, and the node layer as \u201c2-of-3 consensus \u2014 no single point of failure\u201d.",
    now:
      "The source contains 54 predicate definitions across 11 regulatory frameworks, counted from the registry in the code. All three verification nodes are operated by APEX: the 2-of-3 check is software redundancy inside one operator's infrastructure, not independent institutional consensus. No third party runs a node.",
    undertaking:
      "Counts are taken from the code, and the word institutional is never used for infrastructure we run ourselves.",
  },
  {
    date: "4 September 2026",
    said:
      "The README said \u201cWe open-sourced the math\u201d and gave the licence as \u201cMIT\u201d for the whole project, while the engine licence reserves all rights.",
    now:
      "The repository is dual-licensed and the README says so: verification is MIT and free forever (packages/psi-verifier and the Python reference verifier), while the PSI-SEAL/1 sealing engine is proprietary, all rights reserved (LICENSE-ENGINE.txt). Where marketing copy and the licence files disagree, the licence files govern.",
    undertaking:
      "One licence sentence, stated the same way in the README, on /license and in the licence files.",
  },
  {
    date: "4 September 2026",
    said:
      "The homepage case study compared Apex to \u201cfull ZKML at $1,000 per output\u201d, showed a $0.003 Apex cost and opened with 1,247 outputs and 2 challenges already logged.",
    now:
      "The invented price comparison and the pre-loaded counters are removed. The demo starts at zero, counts only this browser session, and states that costs and savings are not published because they have not been measured.",
    undertaking:
      "No number appears on the site unless it is measured, live, or plainly labelled as an invented illustration.",
  },
  {
    date: "4 September 2026",
    said:
      "The sealing engine licence stated that commercial, government or institutional sealing requires a PSI-05 royalty licence, the PSI-05 page published royalty tiers for issuers and registries, the seal gate offered an Accept - commercial (PSI-05 royalty) button, and the patent pledge said standard commercial terms apply to the hosted service. The payment edge functions (create-checkout, check-subscription, customer-portal, finalize-checkout, stripe-webhook, crypto-quote, crypto-watcher) were still present in the repository although unwired, and the privacy policy still said payment information is processed by third-party providers.",
    now:
      "All use of the sealing engine is free of charge, at any scale, in perpetuity - personal, commercial, government or institutional. The royalty tiers are withdrawn, the gate records free terms, the seven payment functions are deleted from the repository, and the privacy policy states that no payment information is collected because no payment processor exists. What remains reserved is copyright in the schema (no competing seal generator) and the APEX marks. No charge was ever made under any of the withdrawn terms.",
    undertaking:
      "If a licence file and a page ever disagree about money, the page is treated as wrong until the licence file is changed, and the change is listed here with its date.",
  },
  {
    date: "30 September 2026",
    said:
      "The correction of 3 September 2026 closed with the sentence \u201cNo price, tier, subscription, purchase offer or checkout appears anywhere on the site.\u201d",
    now:
      "That sentence stopped being true when the metered door opened. /upgrade offers two paid API keys (Builder $11/mo, Scale $55/mo) that raise the daily sealing cap from the free 100 to 2,000 and 20,000. Checking any published receipt stays free for everyone, with no account and no key, and the verifier, the schema and the specification stay free. Nothing that changes a finding, a result or a record is sold.",
    undertaking:
      "The withdrawal of 3 September was of outcome-priced and per-proof commerce, and it stands. Any future price is described on the day it ships, in the same words on every page, and never announced as an absence.",
  },
  {
    date: "30 September 2026",
    said:
      "This site carried a partner programme promising \u201cEarn 50% Commission on Every Subscription\u201d, a referral link with commission tracking, a payout-email setting and a white-label portal for restyling the platform.",
    now:
      "The commission programme, the referral payouts and the white-label portal are withdrawn and removed from the code. A partner takes an operator reference, which attributes their own seals to them and pays nothing. White-labelling is refused on principle: altering the presentation of a receipt breaks what the receipt is for. The badge and the APEX names are licensed as published, in writing.",
    undertaking:
      "No one is paid to speak for this protocol, and no one is paid to route traffic to it. Promotion is earned by a checkable receipt, never by a share of revenue.",
  },
  {
    date: "1 October 2026",
    said:
      "The correction of 4 September 2026 stated that \u201cEvery install instruction now clones the repository and installs from the local path, and each package is marked \u2018not published\u2019\u201d.",
    now:
      "That sentence was not true when it was published, and it stayed untrue for twenty-seven days. Six live surfaces still told developers to install packages that no registry serves: /verify showed two registry cards for @apex/psi-verifier and psi-verifier (PyPI) captioned \u201cFree forever. MIT. No permission required\u201d, /how-to-use printed npm i @apex/psi-hono, /license and /pramaan named @apex/psi-verifier as an installable package, /universal-seal put the dead package name inside machine-readable JSON that a partner's tool would parse, and the parity widget on /verify told visitors to reproduce its columns with require('@apex/psi-verifier'). All nine npm and PyPI names were re-probed against the registries on 1 October 2026: every @apex/* name, psi-verifier and apex-psi return 404. The only thing that resolves is the source in the repository and apex-psi-mcp on npm. Each of the six surfaces now clones from the repository or names what actually installs, and /sdk says in its own description that the SDKs are source and not published.",
    undertaking:
      "An undertaking recorded here is executed the same day it is written, or it is not written. Before any install command ships, it is run against the public registry, and the registry's own answer \u2014 not this site \u2014 decides whether the sentence appears.",
  },
  {
    date: "1 October 2026",
    said:
      "The cross-language parity widget on /verify compared two columns under the heading \u201cVerified, not asserted\u201d, implying both sides had just been computed.",
    now:
      "Only the left column is computed in your browser. The right column is a recorded Python result stored as a string in the page: no Python ran there, and no Apex package was installed to make it run. The columns are now labelled \u201cTypeScript \u2014 recomputed live in this browser\u201d and \u201cPython \u2014 recorded output, not run here\u201d, and the widget says plainly that agreement between them is not proof a Python process ran just now. The reproducible version of the claim lives at /conformance, which fetches the same golden vectors the Python suite produced and recomputes every digest in the visitor's browser, showing expected against got on any mismatch rather than hiding it.",
    undertaking:
      "A widget shows what it actually does at the moment you look at it. A recording is labelled a recording. If a claim needs a second machine to be true, the page says so or the claim comes off.",
  },
  {
    date: "1 October 2026",
    said:
      "The correction of 4 September 2026 said the protocol's zero-knowledge claims were fixed by labelling the BN128 code experimental everywhere.",
    now:
      "The pages were fixed; the machine layer behind them was not. Found and corrected on 1 October: the chat assistant's own instructions told it that PSI uses \u201cZero-Knowledge proofs\u201d and a \u201cZK-Oracle\u201d, so it was answering visitors with a capability that does not exist - those lines now state the implemented stack and instruct it to deny any ZK capability if asked; the lead follow-up email carried a \u201cZero-Knowledge - Prove compliance without revealing your models\u201d bullet, now replaced by what the record actually does; /sdk documented a zk_mode parameter on POST /prove-action, and the endpoint's source accepts only commit_id, so the parameter, its description and its dedicated feature card are gone; /auth said \u201cProtected by zero-knowledge cryptographic verification\u201d, which was never true of a password form; and the same overclaim sat in three unused components still readable in the public repository. Also corrected the same day in the same mail: a \u201cdeadline is August 2, 2026 - act now\u201d line written after that date had passed, a \u201cPlans start at $499/mo\u201d price that exists nowhere on this site, an unsubstantiated \u201cWe've helped companies across finance, healthcare and tech\u201d, JUDGE mode described as \u201csimulating regulatory inspection\u201d, and a \u201cReply STOP to unsubscribe\u201d instruction with no system behind it. The site's own pages (Architecture, Protocol, Paper, IETF draft, Engine) were already correct: this was the copy nobody reads aloud, where the old claims had survived.",
    undertaking:
      "A withdrawn claim is searched for in the whole repository, including edge functions, mail templates, assistant instructions and unused components - not just the pages that were edited last time. The grep, not the memory, decides whether a claim is gone.",
  },
];


const Corrections = () => (
  <div className="min-h-screen bg-background text-foreground">
    <Helmet>
      <title>{TITLE}</title>
      <meta name="description" content={DESCRIPTION} />
    </Helmet>
    <Navbar />
    <main className="mx-auto max-w-4xl px-6 pb-24 pt-32">
      <p className="mb-6 font-mono text-[10px] uppercase tracking-[0.5em] text-gold">
        The record keeps its shape
      </p>
      <h1 className="mb-6 font-serif text-4xl leading-tight md:text-6xl">
        Corrections &amp; <span className="italic text-gold">Undertakings</span>
      </h1>
      <p className="mb-10 max-w-2xl text-base leading-relaxed text-muted-foreground">
        When we get it wrong, we say so here — dated, plain and permanent. We do not quietly
        edit: a removed claim stays listed below so the record keeps its shape. A correction is
        not a weakness in the record; it is the record working.
      </p>

      <section className="mb-14 border border-border/40 bg-card/20 p-7">
        <h2 className="mb-4 font-serif text-2xl">Standing undertakings</h2>
        <ul className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          {[
            "If a product or fee is withdrawn while any customer holds it, every purchaser is refunded in full — asked or unasked.",
            "If a public claim of ours is found unsourced or wrong, it is corrected or removed and the change is listed here with its date.",
            "Anyone may report an error at business@apex-infrastructure.com. We aim to reply within 24–48 hours.",
            "Feedback changes the record, not the math: a sealed figure moves only when the arithmetic moves.",
            "Dissent is welcome on the impact wall and is sealed exactly like agreement.",
          ].map((l) => (
            <li key={l} className="flex gap-3">
              <span className="mt-1 text-gold">·</span>
              <span>{l}</span>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-xs leading-relaxed text-muted-foreground/70">
          The sister platform at apex-infrastructure.com keeps its own register of the same
          kind.
        </p>
      </section>

      <h2 className="mb-6 font-serif text-2xl">The register</h2>
      <div className="space-y-6">
        {ENTRIES.map((e) => (
          <article key={e.date + e.said} className="border border-border/40 bg-card/20 p-7">
            <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.3em] text-gold">
              {e.date}
            </p>
            <p className="mb-3 text-sm leading-relaxed">
              <span className="font-semibold">What was said:</span> {e.said}
            </p>
            <p className="mb-3 text-sm leading-relaxed text-muted-foreground">
              <span className="font-semibold text-foreground">What stands now:</span> {e.now}
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              <span className="font-semibold text-gold">Undertaking:</span> {e.undertaking}
            </p>
          </article>
        ))}
      </div>

      <p className="mt-12 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Found something we got wrong? Write to business@apex-infrastructure.com. If you are right,
        it appears above with your date and our name on it — and the ledger keeps the old version
        too, because nothing here deletes.
      </p>
    </main>
    <Footer />
  </div>
);

export default Corrections;
