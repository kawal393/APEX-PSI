# Bitcoin anchor display repair (24 Dec 2026)
- [x] Apply the existing block-hash storage update without altering proofs or access rules.
- [x] Align receipt, stream, Impact Wall, and connector displays with verified block attestations.
- [x] Verify the anchor rules and receipt/stream browser displays using controlled block-only responses; review clean.
- [ ] Publish website and generated connector — connector deployment is held by the platform until publication; live block-only confirmation was not available in this run.

# Bitcoin submissions (14 Dec 2026)
- [x] Replace the December aggregate proof with c4fa5d84-4845-4900-bf45-1e55c72c46d2 (pending; independently parsed).
- [x] Remove the defective Filmverse proof and freshly submit its commit as a0c11ee9-91e7-4d69-a836-3fba6aa70771 (pending; independently parsed).
- [x] Submit one newest-100 batch as c008ea30-0f30-4bed-b9ac-f876c76d3a03; read seven pending rows and 1,947 distinct roots since Sep 21. Database-confirmed batch membership includes 77, but its stored OTS proof fails canonical verification, leaving zero proven covered roots.
- [ ] Last three cron runs and current unmanaged callback targets remain unavailable: structured listing shows jobs 6 and 8 active, but cron internals reads are refused and edge logs return no records. Requires an exposed read-only schedule-history tool; no schedules changed.

# Free managed key journey (10 Dec 2026)
- [x] Connect each plan to sign-in and explicit key provisioning at the chosen capacity.
- [x] Remove obsolete payment confirmation and subscription syncing from the access page.
- [x] Preserve usage across plan changes and replacement keys; real Pro → Ultra → replacement retained 1 used receipt, concurrent requests reused one key.
- [x] Deploy provisioning and verify desktop/mobile, anonymous refusal, and real seal APEX-NTR-3D5F6BE7FE3DDD8B (public ML-DSA verification passed); 236 tests passed, 5 existing skips.
- [ ] Publish the website changes — backend is deployed; website publishing not requested in this turn.

# Notary resource-limit repair (9 Dec 2026)
- [x] Preserve signature bytes while removing per-hash asynchronous overhead and repeated ML-DSA key generation (cold disposable-key expansion 141–154 ms versus 1,511–1,637 ms).
- [x] Run parity, concurrent initialization, cache bounds and epoch-rotation tests (232 passed, 5 existing skips).
- [x] Deploy affected signers and verify real seal/lookup flows and fresh resource logs (APEX-NTR-DCB4CFA3C065A213: LMS and ML-DSA verified; no resource failures in the available fresh logs).
- [ ] Exercise a production epoch boundary and sustained traffic — not verified by the two diagnostic seals; requires naturally advancing production slots or a separate controlled load environment, not spending public allowance to force rotation.
- [x] Resolve only the requested monitoring finding after deployed verification; production epoch-boundary and sustained-load coverage remains explicitly open above.

# Live truth closure (6 Dec 2026)
- [x] Prove the public receipt lookup checks ML-DSA-65 on APEX-NTR-7A5ABD07E378B50A.
- [x] Deploy the current verify-hash and apex-psi-mcp functions.
- [x] Correct /protocol naming, regulatory and C2PA claims, trust-anchor wording and changelog.
- [x] Align /commence and sibling public pages with the full hosted signature suite.
- [x] Verify the database receipt count (6,788 at 2026-12-05 19:48 UTC).
- [x] Update funding.json with that verified count.
- [x] Run types, 218 tests, 45 live MCP checks and desktop/mobile preview acceptance checks.
- [x] Publish and pass the live copy sweep, all 117 static routes and every public acceptance check.
- [x] Confirm article-claims is advisory in CI; dry-run correction clears the corpus without writes.
- [x] Audit and correct all 1,744 published articles: 272 unique articles corrected, 72 URLs renamed with old-address redirects, zero remaining findings.
- [x] Commit and publish the completed site changes.

# Brand update

# Agent door release (25 Nov 2026)
- [x] Confirm checkout, conformance example (93,462 bytes), MCP 1.3.0 card and session-aware breach pack match GitHub main.
- [x] Store supplied public keyring and shadow mode; deploy agent-checkout, machine-checkout and apex-psi-mcp without changing checkout source or replay rules.
- [x] Publish the supplied site files; served example and MCP 1.3.0 card match main byte-for-byte.
- [x] Section 9 checks 1 and 5–13 pass: six money refusals with no payment references, signed-in human checkout 200 with Stripe URL, and session-scoped conformance replay; 29 live probes and 39 unit tests pass.
- [ ] Section 9 checks 2–4 require STRIPE_PRICE_PRO and STRIPE_PRICE_ULTRA (secure form declined); do not spend the payment allow proposal before the prices are configured.
- [ ] Published /breach-pack example button: request includes the session but its function host contains undefined because VITE_SUPABASE_PROJECT_ID was absent from the publish output. Local signed-in browser succeeds; source unchanged per deployment-only instruction.

# Receiving door (25 Nov 2026)
- [x] Build /gate around the existing live authorization-receipt checker; no payment execution or signing changes.
- [x] Add private, downloadable check reports and link the existing mandate and payment recipe pages.
- [x] Test fail-closed results and verify real expired/missing receipt refusals and JSON/PDF exports on desktop and mobile (208 tests passed, 5 live-test skips). No live unexpired receipt was available; positive signature acceptance covered by signed unit tests, not a production action.
- [x] Receiver gate live as a server function; all 18 signed example cases answer exactly as the laptop measured (conformance mode, moves no money).
- [ ] Turn on live shadow mode — waiting for the real public keyring (server secret PSI_GATE_KEYRING) from whoever signs mandates.
- [ ] /breach-pack refusal bundle page — next build.
- [ ] Connect paid dispute exports — held by the standing no-public-checkout rule; no payment or certification claims.

# Phone launch recovery (18 Oct 2026)
- [x] Redirect legacy `/index` and `/index.html` launches while preserving query parameters and the selected home view.
- [x] Verify both launch paths on a phone-sized browser (no runtime errors); public site confirmed blank with `supabaseUrl is required`.
- [x] Load and validate managed public Cloud settings explicitly during bundling to prevent silent blank-screen releases.
- [ ] Update the published site and recheck the installed phone app — requires publishing; existing installed shortcuts on the drifted legacy domain may need reinstalling from the live domain.

# Website / coder alignment (17 Oct 2026)
- [x] Align public verification verdicts with cryptographic checks and distinguish online ledger lookups.
- [x] Correct audited Notary, SDK, MCP, draft metadata and parity-display mismatches without changing the frozen seal grammar.
- [x] Resolve the generated-file lint failure without editing managed connectors.
- [x] Run website, verifier and cross-language tests; check the public verification flow in the browser (94 passed, 5 intentional live-test skips; offline signature acceptance/rejection verified).

## Release dependencies
- [ ] Confirm external verifier package releases — requires registry publisher access.
- [ ] Confirm payment-key rotation — requires account owner confirmation; current source scan is clean.
- [ ] Confirm control-plane custodian fix — requires the separate laptop repository and its test results.

- [x] Rename current website brand descriptors and metadata.
- [x] Update sharing artwork.
- [x] Verify branding and existing tests (34 passed; homepage title and artwork checked).

# Hosted product model
- [x] Restore the limited public hosted allowance: 20 receipts per minute and 100 per day.
- [x] Distinguish unlimited independent verification from paid operated capacity.
- [x] List Builder, Scale and Institutional hosted products without publishing exact prices.

# Evidence interoperability (SCITT bridge)
- [x] `format: psi | scitt | both` on the sealing service.
- [x] Interop note updated with the live bridge output.
- [x] API page documents the bridge.
- [x] Deployed and tested live.

# Product surfaces
- [x] Agent receipts (/agent)
- [x] Evidence console (/console)
- [x] Media provenance bridge (/media)
- [x] Developer launch kit (README quick start, llms.txt, sitemap)

# Four-view homepage
- [x] Preserve the existing APEX visual identity and keep the company logo visible in navigation.
- [x] Divide the homepage into What is APEX, Why APEX, Explore APEX, and Live Seal views.
- [x] Keep every existing deep page and route available through the Explore view.
- [x] Add a real local-file fingerprinting and public-receipt workflow with media preview.

# Technical 10/10
- [x] Python add-on (decorator + LangChain handler), live-tested
- [x] ML-DSA-65 on every new receipt, verified against trust anchor
- [x] Public inclusion-proof lookup, verified live
- [x] One-command conformance check (npm run test:conformance)
- [x] IETF merkle-01, agent-01, http-00 uploaded (awaiting user email confirmation); 05/06 left to lapse
- [x] ML-DSA-65 on batch and API sealing too

## Automation (Oct 2026)
- [x] Free API key issued automatically on first visit to /upgrade after sign-in
- [x] Upgrade link in every limit-reached response (already live)
- [x] Automatic emails on plan cancellation / failed payment
- [x] Founding: welcome kit email with seat, approved script, may/may-not-say rules
- [x] Founding: optional auto-approve flag (off by default)
- [x] Safety wall: banned claims blocked on Founding applications
- Deferred outside this website alignment pass: abusive-key revocation alerts, monthly referral digest, and usage-warning emails. These are not implemented or verified here.

# Strict signature enforcement (24 Oct 2026)
- [x] Proof bundles: missing signature, unpinned key, forged payload, altered leaf/root all fail.
- [x] Receipt ID lookup: signature checked locally before "verified".
- [x] In-band media: VALID only under the pinned APEX anchor; otherwise INTEGRITY ONLY.
- [x] Engine export includes the ledger signature and commit timestamp; odd-tree inclusion proofs fixed.
- [x] Commit service fails closed instead of issuing a pseudo-signature (deployed, live-tested).
- [ ] Publish the site so the live checker uses the strict rules.

# Launch-day tidy (11 Nov 2026)
- [x] Show the mcprush badge at the top of the home page.
- [x] Remove the unpublished Consumer Shield site from the network menu.
- [x] Check API key and paid-plan conversions.
- [ ] Put the changes on the live site — requires publishing.

# Distribution & enterprise pull (12 Nov 2026)
- [x] Every hosted receipt carries a public receipt page link and copy-paste verify/proof commands (unsigned convenience fields).
- [x] Hosted receipt service accepts a notary key sent as `Authorization: Bearer apex_ntry_…` (what the MCP package already sends).
- [x] MCP package 1.2.0 patch: send key correctly, surface receipt page + allowance + upgrade step — ready for the laptop/npm publisher.
- [ ] Publish apex-psi-mcp 1.2.0 to npm — requires the GitHub/npm publisher on the laptop.
- [ ] Publish the website so /pilot and /recipe/agent-payment go live — requires the Publish button.
- [x] /pilot — 14-day parallel evidence pilot page with request form (no prices).
- [x] /recipe/agent-payment — agent payment + evidence walkthrough, stating the machine-payment door is dormant until configured.

# Security sweep (12 Nov 2026)
- [x] Fix 32 code-level findings and 8 database form/read findings; mark 13 intentional public records as public by design.
- [x] Fix public ledger mirror crash and remove free text from it.
- [ ] Re-create the hourly lead-email, hourly post-quantum signing and daily social-proof schedules with the platform scheduler — the scheduling tool was not available in this session; the old schedules are now refused (two had nothing pending).
- [ ] Decide whether the public company status lookup stays public — needs owner decision.
- [ ] Publish the website so visitors get the sign-in redirect, certificate and score-card fixes.

# Authority binding and key revocation (19 Nov 2026)
- [x] Optional signed role / policy fingerprint / delegation on permission slips, checked by the receiver (11 tests).
- [x] SDKs send expectations the checker actually reads (nested `claims` and `expires_in` were silently ignored before).
- [x] Append-only revocation list in the published key file; public checker refuses revoked keys and records when it checked (7 tests).
- [x] Signers refuse to sign under any key the public key file does not list (guard live on permission slips, tested).
- [ ] Replace APEX_PSI_ED25519_SEED with the vault seed that derives 111284cd… — the value saved 19 Nov derives 39a405177480…, so permission-slip issuing refuses to sign; laptop can confirm with `node scripts/derive-anchor-key.mjs --check 111284cd…`.
- [ ] Do not redeploy notarize / notarize-batch / psi-api / commit-action until the seed is right: they will refuse to sign too.
- [ ] After the seed is set, switch the key file's active key to apex-psi-2026-11 (laptop AI's rotation step).
- [ ] Publish so the key file and Ask Before You Act page update live.
