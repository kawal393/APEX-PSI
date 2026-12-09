import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import InBandTool from "@/components/eu/InBandTool";
import { EU_EVIDENCE } from "@/data/eu-evidence";
import { SITE_URL } from "@/lib/site";
import { HYBRID_SUITE } from "@/lib/psi-pqc";
import { PSI_MANIFEST_SPEC } from "@/lib/c2pa-inband";

const E = EU_EVIDENCE;
const CANONICAL = `${SITE_URL}/eu-section-1-evidence`;

const pct = (x: number) => `${(x * 100).toFixed(2)}%`;
const sync = (x: number) => x.toFixed(4);
const short = (h: string, n = 16) => (h.length > n * 2 + 1 ? `${h.slice(0, n)}…${h.slice(-8)}` : h);

const Section = ({ n, title, children }: { n: string; title: string; children: React.ReactNode }) => (
  <section className="mb-12">
    <h2 className="text-lg sm:text-xl font-black uppercase tracking-widest text-foreground mb-4">
      <span className="text-gold mr-3">{n}</span>
      <span className="text-gold-gradient">{title}</span>
    </h2>
    {children}
  </section>
);

const Card = ({ children }: { children: React.ReactNode }) => (
  <div className="rounded-xl border border-border bg-card/40 p-5">{children}</div>
);

// The sealed sample assets are published as base64 text artifacts (the
// repository path used for this pack carries text). This reconstructs the
// exact sealed file in the browser — check its SHA-256 against the value
// printed beside it.
const SampleDownload = ({ b64Path, fileName, mime }: { b64Path: string; fileName: string; mime: string }) => (
  <button
    type="button"
    className="mt-1 rounded-md border border-gold/40 bg-gold/5 px-3 py-1.5 text-[11px] font-bold text-gold hover:bg-gold/10 transition-colors"
    onClick={async () => {
      const text = await (await fetch(b64Path)).text();
      const bin = atob(text.replace(/\s+/g, ""));
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }}
  >
    Download {fileName} — the exact sealed bytes
  </button>
);

type ReqRow = { req: string; mech: string; artifacts: { label: string; to?: string; href?: string }[] };

const REQUIREMENTS: ReqRow[] = [
  {
    req: "Digitally signed, time-stamped, tamper-evident metadata attached to the content",
    mech: "PSI-INBAND-v1 manifest embedded inside the file bytes (JUMBF framing; JPEG APP11, PNG caBX, MP4 uuid box, WAV RIFF chunk, PDF/text trailer block). The claim is canonicalised with RFC 8785 (JCS) and hybrid-signed; hard_binding.pre_embed_sha256 binds the exact pre-embed bytes, so any later edit fails the binding check.",
    artifacts: [
      { label: "Specification + live tool", to: "/inband" },
      { label: "Sealed sample (PNG, base64 artifact)", href: "/eu-evidence/sample-sealed.png.b64.txt" },
      { label: "Sample manifest JSON", href: "/eu-evidence/sample-sealed.manifest.json" },
    ],
  },
  {
    req: "An imperceptible watermark",
    mech: "psi.dct-qim-v2 — a transform-domain mark in the 8×8 block DCT of the luminance channel (quantisation index modulation, delta 30). 160-bit payload: a 32-bit PSI1 sync word plus the first 128 bits of the asset's SHA-256. Embedded before the manifest is written, so the signed claim binds the marked pixels. Raster images only.",
    artifacts: [
      { label: "Method source — psi-watermark-dct.ts", href: "https://github.com/kawal393/APEX-PSI/blob/main/src/lib/psi-watermark-dct.ts" },
      { label: "Frozen results — section 6 below", to: "/eu-section-1-evidence" },
      { label: "Interactive benchmark", to: "/robustness" },
    ],
  },
  {
    req: "Effectiveness, reliability, robustness, interoperability of the marking",
    mech: "Robustness is published as frozen, dated measurements (section 6), not as a live demo alone: three corpora × nine distortion channels, produced by executing the repository's own library code, failures included. Interoperability is published as dated runs against genuine third-party C2PA assets (section 8).",
    artifacts: [
      { label: "Frozen run record (JSON)", href: "/eu-evidence/eu-evidence-run-2026-12-09.json" },
      { label: "Interop record (JSON)", href: "/eu-evidence/interop-results-2026-12-09.json" },
      { label: "Open evaluation record", to: "/eu-code" },
    ],
  },
  {
    req: "Detection generally available",
    mech: "The detector runs client-side in the browser — the file is never uploaded — and the hash-lookup verification endpoint is public and keyless. Verdicts: VALID, INTEGRITY_ONLY, TAMPERED, UNSIGNED. VALID additionally requires the signing keys to match the published trust anchor.",
    artifacts: [
      { label: "Detector", to: "/inband" },
      { label: "Cross-standard referee", to: "/verify-any" },
      { label: "Trust anchor (JSON)", href: "/.well-known/apex-psi-trust-anchor.json" },
    ],
  },
];

const DOMAIN_MAP: { old: string; now: string; to?: string }[] = [
  { old: "digital-gallows.apex-infrastructure.com/inband", now: "ai-governance-standard.com/inband", to: "/inband" },
  { old: "digital-gallows.apex-infrastructure.com/eu-ai-act", now: "ai-governance-standard.com/eu-ai-act", to: "/eu-ai-act" },
  { old: "digital-gallows.apex-infrastructure.com/verify", now: "ai-governance-standard.com/verify", to: "/verify" },
  { old: "digital-gallows.apex-infrastructure.com (trust anchor)", now: "ai-governance-standard.com/.well-known/apex-psi-trust-anchor.json", to: "/eu-section-1-evidence" },
  { old: "github.com/kawal393/-apex-digital-gallows", now: "github.com/kawal393/APEX-PSI" },
];

const EUSection1Evidence = () => (
  <div className="min-h-screen bg-background">
    <Helmet>
      <title>Section 1 Evidence Pack — APEX PSI — Universal Verification Protocol</title>
      <meta
        name="description"
        content="The APEX PSI evidence pack for Section 1 of the EU Code of Practice on Transparency of AI-Generated Content: in-band signed metadata, a transform-domain watermark with frozen dated robustness results, a pre-sealed sample, trust anchor and third-party interop results."
      />
      <link rel="canonical" href={CANONICAL} />
      <meta property="og:title" content="Section 1 Evidence Pack | APEX PSI" />
      <meta
        property="og:description"
        content="Publicly available, verifiable technical documentation for the two Section 1 marking measures: in-band signed metadata and watermarking — with frozen measurements, a pre-sealed sample and interop results."
      />
      <meta property="og:type" content="article" />
      <meta name="twitter:card" content="summary_large_image" />
    </Helmet>
    <Navbar />
    <main className="pt-28 pb-24 px-4">
      <div className="max-w-5xl mx-auto">
        <p className="text-[10px] uppercase tracking-[0.3em] text-gold mb-3">EU Code of Practice · Section 1 · Evidence pack</p>
        <h1 className="text-3xl sm:text-5xl font-black text-foreground mb-4">
          Section 1 Evidence Pack
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground max-w-3xl mb-4">
          This page is the single, self-contained evidence pack for APEX PSI under Section 1 of the Code of Practice
          on Transparency of AI-Generated Content. It exists to answer, with artifacts rather than assertions, the two
          questions the AI Office put to us in its assessment correspondence. Everything a reviewer needs is on this
          page or one click from it, and every measurement on it is frozen, dated and reproducible from the published
          method and source code.
        </p>
        <p className="text-xs text-muted-foreground max-w-3xl mb-10">
          APEX PSI is not a signatory of the Code, and nothing on this page claims signatory status, certification,
          conformity assessment or endorsement by any regulator. Adherence to the Code is in any event not conclusive
          evidence of compliance with Article 50. This pack documents what the technology does, measured — the
          evaluation is the reader&apos;s.
        </p>

        <Section n="1" title="What this page answers">
          <Card>
            <div className="space-y-4 text-sm text-foreground/85">
              <p>
                In its preliminary assessment, the AI Office wrote that it had{" "}
                <em>
                  “not been able to verify that your solution provides the means to implement the relevant mandatory
                  marking and detection measures under Section 1 of the Code, namely in-band signed metadata attached
                  to the content and/or watermarking”
                </em>
                , and asked for{" "}
                <em>
                  “publicly available and verifiable technical documentation demonstrating that your solution
                  supports in-band signed tamperproof metadata and/or watermarking”
                </em>
                .
              </p>
              <p>
                In its final reply, the Office recorded that{" "}
                <em>
                  “our technical evaluation identified several remaining gaps in your solution, including with regard
                  to the robustness of the watermark”
                </em>
                .
              </p>
              <p>
                This pack answers both points directly. The in-band mechanism is specified, implemented in public
                code, and demonstrated by a pre-sealed sample asset whose manifest and verification record are
                published in section 5. The watermark that was evaluated in August 2026 has been withdrawn and
                replaced; the replacement&apos;s robustness is published in section 6 as frozen measurements —
                including the channels where recovery fails. The change-log in section 9 states, with dates, what
                changed and when.
              </p>
              <div className="rounded-lg border border-border bg-background/60 p-4">
                <p className="text-[10px] font-black uppercase tracking-widest text-gold mb-2">
                  Earlier links — domain note
                </p>
                <p className="text-xs text-muted-foreground mb-3">
                  Correspondence in 2026 pointed at the domain digital-gallows.apex-infrastructure.com and at a
                  GitHub repository that no longer resolves. The living locations are:
                </p>
                <ul className="space-y-1.5 text-xs">
                  {DOMAIN_MAP.map((d) => (
                    <li key={d.old} className="font-mono break-all">
                      <span className="text-muted-foreground line-through decoration-destructive/60">{d.old}</span>
                      <span className="text-gold"> → </span>
                      {d.to ? (
                        <Link to={d.to} className="text-foreground hover:text-gold">
                          {d.now}
                        </Link>
                      ) : (
                        <a
                          href="https://github.com/kawal393/APEX-PSI"
                          target="_blank"
                          rel="noreferrer"
                          className="text-foreground hover:text-gold"
                        >
                          {d.now}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Card>
        </Section>

        <Section n="2" title="Requirement → mechanism → artifact">
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-card/60 text-[10px] uppercase tracking-widest text-muted-foreground">
                  <th className="p-3 font-black">Section 1 requirement</th>
                  <th className="p-3 font-black">Mechanism</th>
                  <th className="p-3 font-black">Artifact</th>
                </tr>
              </thead>
              <tbody>
                {REQUIREMENTS.map((r) => (
                  <tr key={r.req} className="border-b border-border/60 align-top">
                    <td className="p-3 font-bold text-foreground min-w-[180px]">{r.req}</td>
                    <td className="p-3 text-foreground/75 min-w-[300px]">{r.mech}</td>
                    <td className="p-3 min-w-[170px]">
                      <ul className="space-y-1.5">
                        {r.artifacts.map((a) => (
                          <li key={a.label}>
                            {a.to ? (
                              <Link to={a.to} className="text-gold hover:underline">
                                {a.label}
                              </Link>
                            ) : (
                              <a href={a.href} target="_blank" rel="noreferrer" className="text-gold hover:underline">
                                {a.label}
                              </a>
                            )}
                          </li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            Licensing, stated exactly as the repository states it: the verification code is MIT-licensed and free
            forever; the PSI-SEAL sealing engine is proprietary (LICENSE-ENGINE.txt). The in-band specification and
            the watermark method source are in the public repository linked above.
          </p>
        </Section>

        <Section n="3" title="The specification">
          <Card>
            <div className="space-y-3 text-sm text-foreground/85">
              <p>
                <span className="font-mono text-gold text-xs">{PSI_MANIFEST_SPEC}</span> — one self-describing
                manifest box, framed the JUMBF way, carried natively per container: JPEG APP11 marker segment, PNG
                caBX ancillary chunk, MP4 uuid box, WAV RIFF chunk, and a length-prefixed trailer block for PDF and
                text. The manifest carries the claim (asset digest, issuer, declared generator, timestamps), the
                hard binding to the pre-embed bytes, and both signatures.
              </p>
              <p>
                Signature suite: <span className="font-mono text-xs">{HYBRID_SUITE}</span>. The claim is canonicalised
                with RFC 8785 (JCS) before signing; a verdict of VALID requires both signatures to verify, the hard
                binding to match, and the signing keys to match the published trust anchor (section 7).
              </p>
              <p className="text-xs text-muted-foreground">
                Full specification, container layouts and the verification algorithm:{" "}
                <Link to="/inband" className="text-gold hover:underline">
                  /inband
                </Link>
                . The Section 1 measure-by-measure mapping is on{" "}
                <Link to="/eu-ai-act" className="text-gold hover:underline">
                  /eu-ai-act
                </Link>{" "}
                and the open evaluation record on{" "}
                <Link to="/eu-code" className="text-gold hover:underline">
                  /eu-code
                </Link>
                .
              </p>
            </div>
          </Card>
        </Section>

        <Section n="4" title="Try it — the live tool">
          <p className="text-sm text-muted-foreground mb-4 max-w-3xl">
            The same tool the specification describes, running entirely in your browser. Seal a file or drop a sealed
            file to verify it; nothing is uploaded. If the institutional signer is unreachable, the tool falls back
            to a self seal and says so — see the seal-mode note in section 5.
          </p>
          <InBandTool />
        </Section>

        <Section n="5" title="Verify without us — pre-sealed sample">
          <Card>
            <div className="space-y-4 text-sm text-foreground/85">
              <p>
                One asset, sealed in institutional mode on {E.meta.runDate} with the repository&apos;s own code, is
                published here with everything needed to check it without trusting this site: the sealed file, its
                manifest JSON, and the verification record produced by the published verification code. The sealed
                assets are published as base64 text artifacts; the download buttons reconstruct the exact sealed
                files in your browser, and the SHA-256 values printed below are the hashes of those reconstructed
                files — verify them after downloading.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-border bg-background/60 p-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-gold mb-2">Sample — PNG (watermarked)</p>
                  <ul className="space-y-1.5 text-xs">
                    <li>
                      <a href="/eu-evidence/sample-sealed.png.b64.txt" className="text-gold hover:underline font-mono">
                        sample-sealed.png.b64.txt
                      </a>{" "}
                      — the sealed PNG as a base64 artifact; {E.samples.png.sealedBytes.toLocaleString()} bytes
                      when decoded.
                      <br />
                      <SampleDownload b64Path="/eu-evidence/sample-sealed.png.b64.txt" fileName="sample-sealed.png" mime="image/png" />
                    </li>
                    <li className="font-mono break-all text-muted-foreground">SHA-256 {E.samples.png.finalSha256}</li>
                    <li>
                      Mechanism: {E.samples.png.mechanism}. Seal mode: {E.samples.png.actualMode} (issuer{" "}
                      {E.samples.png.issuer}).
                    </li>
                    <li>
                      <a href="/eu-evidence/sample-sealed.manifest.json" className="text-gold hover:underline font-mono">
                        sample-sealed.manifest.json
                      </a>{" "}
                      — the full manifest, exactly as embedded.
                    </li>
                  </ul>
                </div>
                <div className="rounded-lg border border-border bg-background/60 p-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-gold mb-2">Sample — JPEG (manifest only)</p>
                  <ul className="space-y-1.5 text-xs">
                    <li>
                      <a href="/eu-evidence/sample-sealed.jpg.b64.txt" className="text-gold hover:underline font-mono">
                        sample-sealed.jpg.b64.txt
                      </a>{" "}
                      — the sealed JPEG as a base64 artifact; {E.samples.jpeg.sealedBytes.toLocaleString()} bytes
                      when decoded.
                      <br />
                      <SampleDownload b64Path="/eu-evidence/sample-sealed.jpg.b64.txt" fileName="sample-sealed.jpg" mime="image/jpeg" />
                    </li>
                    <li className="font-mono break-all text-muted-foreground">SHA-256 {E.samples.jpeg.finalSha256}</li>
                    <li>
                      Mechanism: {E.samples.jpeg.mechanism}. Seal mode: {E.samples.jpeg.actualMode}. This sample
                      carries no watermark: it was sealed from an already-compressed source, and the mark is embedded
                      only when sealing from a lossless raster.
                    </li>
                    <li>
                      <a href="/eu-evidence/sample-sealed.jpg.manifest.json" className="text-gold hover:underline font-mono">
                        sample-sealed.jpg.manifest.json
                      </a>
                    </li>
                  </ul>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-background/60 p-4">
                <p className="text-[10px] font-black uppercase tracking-widest text-gold mb-2">
                  What the published verification code returned for these files
                </p>
                <p className="text-xs text-muted-foreground mb-3">
                  Run on {E.meta.runDate} with the repository&apos;s own verifier (verifyInBandCredentials), against
                  the two trust-anchor documents APEX PSI currently publishes. Both signatures and the hard binding
                  verify under both documents. The verdict differs for one disclosed reason: the anchor document
                  served by the signer service names the hybrid signing key as its headline Ed25519 key, while the
                  anchor file served as a static page on this site names the rotated ledger key as its headline
                  Ed25519 key. The signing keys themselves are published in the anchor&apos;s keys[] list under both
                  documents — compare the keys inside the sample manifest against that list directly.
                  Which key is the headline key of the APEX PSI trust anchor was settled by the founder&apos;s
                  ruling of 9 December 2026: the headline Ed25519 key is the rotated ledger key (apex-psi-2026) —
                  the headline the published anchor file on this site carries. The signer-served document&apos;s
                  top-level field is that service&apos;s own signing identity, the in-band signing key
                  (apex-psi-hybrid-ed25519), published in the anchor&apos;s keys[] list with the status
                  hybrid-only; it is not a second headline. The ruling settles the designation only: it changes
                  no key, no signature and neither verdict in the record below, and both verdicts stand as
                  measured. The full record
                  is{" "}
                  <a href="/eu-evidence/sample-verification-2026-12-09.json" className="text-gold hover:underline">
                    sample-verification-2026-12-09.json
                  </a>
                  .
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[10px] uppercase tracking-widest text-muted-foreground">
                        <th className="p-2 font-black">File</th>
                        <th className="p-2 font-black">Anchor document</th>
                        <th className="p-2 font-black">Verdict</th>
                        <th className="p-2 font-black">Signatures</th>
                        <th className="p-2 font-black">Binding</th>
                        <th className="p-2 font-black">Attribution</th>
                      </tr>
                    </thead>
                    <tbody>
                      {E.sampleVerification.samples.map((s) =>
                        s.runs.map((r) => (
                          <tr key={`${s.file}-${r.anchorMode}`} className="border-b border-border/60">
                            <td className="p-2 font-mono">{s.file}</td>
                            <td className="p-2">{r.anchorMode === "signer" ? "Signer-served anchor" : "Site static anchor file"}</td>
                            <td className="p-2 font-bold text-foreground">{r.verdict}</td>
                            <td className="p-2">{r.signatureValid ? "both verify" : "fail"}</td>
                            <td className="p-2">{r.bindingValid ? "matches" : "fails"}</td>
                            <td className="p-2">{r.attribution}</td>
                          </tr>
                        )),
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <p className="text-xs font-bold text-foreground mb-2">Offline verification, step by step</p>
                <ol className="list-decimal ml-5 space-y-1.5 text-xs text-foreground/80">
                  <li>Download the sample with the button above (or decode the published base64 artifact yourself) and take its manifest JSON. No account, no key, no call to this site is needed for any step. Confirm the downloaded file&apos;s SHA-256 equals the value printed above before relying on it.</li>
                  <li>Extract the manifest box from the file using the container layout specified at <Link to="/inband" className="text-gold hover:underline">/inband</Link> (PNG: the caBX chunk whose payload begins with the APEXPSI-C2PA-V1 magic) and confirm it is byte-identical to the published manifest JSON.</li>
                  <li>Canonicalise the manifest&apos;s claim object with RFC 8785 (JCS) and verify the Ed25519 signature (RFC 8032) and the ML-DSA-65 signature (FIPS 204) with any standard library, using the public keys carried in the manifest.</li>
                  <li>Compare those public keys against the published trust anchor (section 7): the signing keys are the anchor&apos;s keys[] entries apex-psi-hybrid-ed25519 and apex-psi-mldsa65.</li>
                  <li>Remove the manifest box, recompute SHA-256 over the remaining bytes, and compare against hard_binding.pre_embed_sha256 in the claim. A match proves the asset is byte-identical to what was sealed.</li>
                  <li>Or run the code: the verifier used for the record above is verifyInBandCredentials in src/lib/c2pa-inband.ts of the public repository — it runs locally and needs no network except fetching the trust anchor, which can equally be read from a local copy. The published psi-verifier packages (version 1.7.0) verify ledger seals (PSI-SEAL/1); the in-band manifest verifier is the repository code in this step.</li>
                </ol>
              </div>

              <p className="text-xs text-muted-foreground">
                Seal modes, stated plainly: an institutional seal is signed by the published APEX PSI identity and
                can return VALID. A self seal uses an ephemeral keypair generated in the browser; it proves the asset
                is unmodified since sealing and nothing about who sealed it, and its verdict is INTEGRITY_ONLY. If
                the institutional signer is unreachable, the tool falls back to a self seal and says so in a warning
                at seal time. A fallback seal is never presented as an institutional one.
              </p>
            </div>
          </Card>
        </Section>

        <Section n="6" title="The watermark — frozen robustness results">
          <Card>
            <div className="space-y-4 text-sm text-foreground/85">
              <p>
                Method <span className="font-mono text-xs text-gold">{E.meta.method}</span>: a 160-bit payload (32-bit
                PSI1 sync word + the first 128 bits of the asset&apos;s SHA-256) embedded by quantisation index
                modulation (delta {E.meta.delta}) in the mid-frequency coefficients of the 8×8 block DCT of the
                luminance channel, tiled across the raster and recovered by majority vote with a grid-offset,
                tile-shift and rescale search. Recovery means the exact 128-bit payload is recovered; bit accuracy
                and the sync score (fraction of sync words locked; the detector requires ≥ 0.9) are reported
                alongside, so near-misses are visible as near-misses.
              </p>
              <p className="text-xs text-muted-foreground">
                How these numbers were produced: on {E.meta.runDate}, the repository&apos;s own benchmark code
                (runRobustnessBench in psi-watermark-dct.ts, library commit {E.meta.libraryGitHead.slice(0, 8)}) was
                executed unmodified in a Node {E.meta.node} harness. Images were rasterised and re-encoded with{" "}
                {E.meta.canvasImpl} {E.meta.canvasVersion} ({E.meta.jpegEncoder}) — a Skia encoder, not a browser
                encoder, so absolute JPEG numbers may differ slightly from a browser run; the method, payload and
                detector are identical. Payload digest for every run:{" "}
                <span className="font-mono break-all">{short(E.meta.digest, 20)}</span> (full value in the run
                record). The complete machine-readable record, including every per-channel detector reading, is{" "}
                <a href="/eu-evidence/eu-evidence-run-2026-12-09.json" className="text-gold hover:underline">
                  eu-evidence-run-2026-12-09.json
                </a>
                . The interactive version of the same benchmark is at{" "}
                <Link to="/robustness" className="text-gold hover:underline">
                  /robustness
                </Link>
                .
              </p>
              {E.benchRuns.map((run) => (
                <div key={run.corpus}>
                  <p className="text-xs font-bold text-foreground">
                    Corpus: {run.label} <span className="font-normal text-muted-foreground">— {run.note}</span>
                  </p>
                  <p className="font-mono text-[11px] text-muted-foreground break-all mb-2">
                    corpus SHA-256 {run.sourceSha256}
                  </p>
                  <div className="overflow-x-auto rounded-lg border border-border">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-border bg-background/60 text-[10px] uppercase tracking-widest text-muted-foreground">
                          <th className="p-2 font-black">Channel</th>
                          <th className="p-2 font-black">Exact 128-bit recovery</th>
                          <th className="p-2 font-black">Bit accuracy</th>
                          <th className="p-2 font-black">Sync lock</th>
                        </tr>
                      </thead>
                      <tbody>
                        {run.rows.map((r) => (
                          <tr key={r.channel} className="border-b border-border/60">
                            <td className="p-2">
                              <span className="font-bold text-foreground">{r.label}</span>
                              <span className="block text-muted-foreground">{r.detail}</span>
                            </td>
                            <td className="p-2 font-bold text-foreground">{r.recoveredExact128 ? "Recovered" : "Not recovered"}</td>
                            <td className="p-2 font-mono">{pct(r.bitAccuracy)}</td>
                            <td className="p-2 font-mono">{sync(r.syncScore)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
              <p className="text-xs text-muted-foreground">
                Read plainly: JPEG recompression, rescaling and screenshots were survived on all three corpora in
                this run. Cropping defeated exact recovery on the synthetic raster and the photographic card (the
                sync word still locked on both; the payload came back at 89.06% and 99.22% bit accuracy — close is
                not recovery, and it is recorded as failure). On the photographic card, the 0.5× downscale, the
                social-repost chain and the chained attack also failed. The mark is one layer of two; the layer that
                survives editing is the subject of the next table.
              </p>
            </div>
          </Card>
        </Section>

        <Section n="6.5" title="Manifest survival — what the second layer is for">
          <Card>
            <div className="space-y-4 text-sm text-foreground/85">
              <p>
                The two layers have different jobs. The in-band manifest is tamper-evidence: it proves an asset is
                byte-identical to what was sealed, and it is removed — detectably — by any re-encode, because
                re-encoding rewrites the bytes it binds. The watermark is the survival layer: it lives in the pixels
                and is what remains after the manifest is gone. The measurements below were produced in the same{" "}
                {E.meta.runDate} run, from the published PNG sample.
              </p>
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-card/60 text-[10px] uppercase tracking-widest text-muted-foreground">
                      <th className="p-2 font-black">Pipeline</th>
                      <th className="p-2 font-black">Manifest after pipeline</th>
                      <th className="p-2 font-black">Watermark after pipeline</th>
                    </tr>
                  </thead>
                  <tbody>
                    {E.survival.map((r) => (
                      <tr key={r.channel} className="border-b border-border/60 align-top">
                        <td className="p-2">
                          <span className="font-bold text-foreground">{r.label}</span>
                          <span className="block text-muted-foreground">{r.detail}</span>
                        </td>
                        <td className="p-2">
                          {r.manifest.found ? (
                            <span className="font-bold text-foreground">{r.manifest.verdict} — intact</span>
                          ) : (
                            "Removed by the pipeline (asset reads UNSIGNED — unmarked, never falsely marked)"
                          )}
                        </td>
                        <td className="p-2">
                          {r.watermark == null
                            ? "Not applicable — the JPEG sample carries no watermark"
                            : r.watermark.present
                              ? `Present — sync ${sync(r.watermark.syncScore)}, declared digest recovered`
                              : "Not detected"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-muted-foreground">
                This is the honest framing, and it is the design: stripping a manifest makes an asset unmarked; it
                cannot make an unmarked asset marked, and it cannot alter a marked asset without breaking the
                binding. What survives redistribution is the watermark, measured in section 6. One precision on
                the control row: its VALID verdict was returned in the harness run, where the trust anchor resolves
                from the signer service; against this site&apos;s static anchor file the same untouched sample
                returns INTEGRITY_ONLY, for the reason disclosed in section 5.
              </p>
            </div>
          </Card>
        </Section>

        <Section n="7" title="Trust anchor">
          <Card>
            <div className="space-y-4 text-sm text-foreground/85">
              <p>
                The published APEX PSI identity is the trust anchor at{" "}
                <a href="/.well-known/apex-psi-trust-anchor.json" className="text-gold hover:underline font-mono text-xs">
                  /.well-known/apex-psi-trust-anchor.json
                </a>{" "}
                (spec {E.anchor.spec}; suite {E.anchor.suite}; issuer {E.anchor.issuer}). Revocations:{" "}
                {E.anchor.revocations}. Key fingerprints below are SHA-256 of the raw public key bytes, computed
                from the anchor document itself.
              </p>
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-background/60 text-[10px] uppercase tracking-widest text-muted-foreground">
                      <th className="p-2 font-black">Key</th>
                      <th className="p-2 font-black">Algorithm</th>
                      <th className="p-2 font-black">Status</th>
                      <th className="p-2 font-black">Valid from</th>
                      <th className="p-2 font-black">SHA-256 fingerprint of public key</th>
                    </tr>
                  </thead>
                  <tbody>
                    {E.anchor.keys.map((k) => (
                      <tr key={k.keyId} className="border-b border-border/60 align-top">
                        <td className="p-2 font-mono font-bold text-foreground">{k.keyId}</td>
                        <td className="p-2">{k.algorithm}</td>
                        <td className="p-2">{k.status}</td>
                        <td className="p-2">{k.validFrom}</td>
                        <td className="p-2 font-mono break-all">{k.fingerprint}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-muted-foreground">
                Rotation in one line: the original ledger key (apex-psi-2026) was rotated — not revoked — on 22
                November 2026 and remains listed so receipts signed before that date still verify; apex-psi-2026-11
                is the active ledger key, and the in-band hybrid suite signs with apex-psi-hybrid-ed25519 together
                with apex-psi-mldsa65, the two keys carried in the sample manifest in section 5. Two disclosures a
                precise reviewer should have: the anchor labels the ML-DSA-65 key “experimental” and the hybrid
                Ed25519 key “hybrid-only”, and — as section 5 records — this file&apos;s headline
                Ed25519 field names the rotated ledger key, confirmed as the headline key of the trust anchor by
                the founder&apos;s ruling of 9 December 2026, while the signer-served anchor document&apos;s
                top-level field names that service&apos;s own signing identity, the hybrid key; the keys[] list, which the sample is checked against in the offline steps, is identical in
                both.
              </p>
            </div>
          </Card>
        </Section>

        <Section n="8" title="Interoperability — third-party C2PA runs">
          <Card>
            <div className="space-y-4 text-sm text-foreground/85">
              <p>
                On {E.interop.runDate}, genuine third-party C2PA-marked assets — the published test fixtures of the
                c2pa-rs project (the reference implementation behind the C2PA specification) — were read with{" "}
                {E.interop.reader}. Results are published exactly as returned, pass or fail. The PSI readers were run
                over the same files: no PSI manifest and no PSI watermark were found in any of them, which is the
                correct reading for third-party assets. Asset hashes are given so any reviewer can obtain the
                identical files and reproduce every line. The machine-readable record is{" "}
                <a href="/eu-evidence/interop-results-2026-12-09.json" className="text-gold hover:underline">
                  interop-results-2026-12-09.json
                </a>
                .
              </p>
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-background/60 text-[10px] uppercase tracking-widest text-muted-foreground">
                      <th className="p-2 font-black">Asset (SHA-256)</th>
                      <th className="p-2 font-black">C2PA reader result</th>
                      <th className="p-2 font-black">PSI readers</th>
                    </tr>
                  </thead>
                  <tbody>
                    {E.interop.rows.map((row) => {
                      const c = row.c2pa as unknown as Record<string, unknown>;
                      const statuses = (c.validation_status as { code: string }[] | undefined)?.map((s) => s.code).join("; ");
                      return (
                        <tr key={row.file} className="border-b border-border/60 align-top">
                          <td className="p-2">
                            <span className="font-mono font-bold text-foreground">{row.file}</span>
                            <span className="block font-mono text-muted-foreground break-all">{row.sha256}</span>
                            <span className="block text-muted-foreground">{row.sizeBytes.toLocaleString()} bytes · {row.source}</span>
                          </td>
                          <td className="p-2">
                            {typeof c.error === "string" ? (
                              <span>Reader error: {c.error}</span>
                            ) : (
                              <span>
                                Validation state: <span className="font-bold text-foreground">{String(c.validation_state)}</span>
                                {statuses ? <span className="block text-muted-foreground">Status codes: {statuses}</span> : null}
                                <span className="block text-muted-foreground">
                                  Claim generator: {String(c.claim_generator)} · Signer:{" "}
                                  {String((c.signature_info as Record<string, unknown>)?.issuer)} (
                                  {String((c.signature_info as Record<string, unknown>)?.alg)})
                                </span>
                              </span>
                            )}
                          </td>
                          <td className="p-2">
                            {row.psi
                              ? `No PSI manifest (verdict ${row.psi.verdict}); PSI watermark ${row.psi.watermarkPresent ? "present" : "absent"}`
                              : "Not run"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-muted-foreground">
                Two readings deserve plain words. The two fixtures that validate as “Valid” still carry the status
                signingCredential.untrusted — their signing certificate is a test certificate, which the reader
                reports without failing validation; the distinction is the reader&apos;s, and it is reproduced here
                unedited. And cloud.jpg&apos;s manifest is hosted remotely and could not be fetched from the test
                environment, so that file&apos;s C2PA state is recorded as not established, not as absent.
              </p>
            </div>
          </Card>
        </Section>

        <Section n="9" title="Open evaluation record + change-log">
          <Card>
            <div className="space-y-4 text-sm text-foreground/85">
              <p>
                The full open evaluation record — the original assessment correspondence, answered point by point —
                is maintained on{" "}
                <Link to="/eu-code" className="text-gold hover:underline">
                  /eu-code
                </Link>
                . The dated change-log of the mechanisms themselves is kept here, because the gap between what was
                evaluated and what exists today is a matter of dates:
              </p>
              <ul className="space-y-2 text-xs text-foreground/80">
                <li>
                  • <span className="font-bold text-foreground">Until August 2026</span> — the watermark in
                  production was psi.lsb-spread-v1, a spatial least-significant-bit scheme. It survives only lossless
                  handling and is destroyed by any lossy re-encode. The AI Office&apos;s robustness finding was made
                  against this scheme.
                </li>
                <li>
                  • <span className="font-bold text-foreground">14 August 2026</span> — psi.dct-qim-v2, the
                  transform-domain watermark specified in section 3, was first committed to the public repository.
                  The LSB scheme was withdrawn from the production path and its withdrawal recorded on /eu-code.
                </li>
                <li>
                  • <span className="font-bold text-foreground">25 August 2026</span> — the cross-standard detection
                  referee shipped at /verify-any.
                </li>
                <li>
                  • <span className="font-bold text-foreground">{E.meta.runDate}</span> — the benchmark methodology
                  was frozen into dated, static results (section 6); manifest-survival measurements were published
                  (section 6.5); the pre-sealed sample and its verification record were published (section 5);
                  third-party C2PA interop runs were completed and published (section 8); two stale descriptions
                  were corrected (the withdrawn LSB wording on /eu-ai-act, and the /eu-code method-source link,
                  which now points at the watermark source in this repository); and this evidence page was
                  published, collecting all of it into the single link the correspondence asked for.
                </li>
                <li>
                  • <span className="font-bold text-foreground">9 December 2026</span> — the headline-key
                  designation was settled by the founder&apos;s ruling: the headline Ed25519 key of the trust
                  anchor is the rotated ledger key (apex-psi-2026), as published in the anchor file in section 7.
                  The hybrid key remains published in the anchor&apos;s keys[] list as the in-band signing key.
                  No key was rotated, generated or changed by the ruling, and no signature or verdict in this
                  pack was altered by it.
                </li>
              </ul>
              <p className="text-xs text-muted-foreground">
                Nothing in this log is backdated: the frozen results are the results of the runs made on the date
                stated, produced from the code at the commit stated, and the failures in them are part of the
                record.
              </p>
            </div>
          </Card>
        </Section>

        <Section n="10" title="Scope and limits">
          <Card>
            <ul className="space-y-2 text-xs text-foreground/80">
              <li>
                • <span className="font-bold text-foreground">Media scope.</span> The watermark covers raster
                images only. Audio, video, text and every other format carry the in-band manifest only (MP4 uuid
                box, WAV RIFF chunk, PDF/text trailer blocks). A sealed video or audio file has tamper-evidence,
                not a surviving mark, and no page of this pack claims otherwise.
              </li>
              <li>
                • <span className="font-bold text-foreground">A seal proves state, not truth.</span> A valid seal
                establishes that an exact byte sequence existed in that state, under the declared context, at or
                before a time, sealed by a key holder. It does not establish that the content is accurate,
                lawful, or made by any particular process beyond what the claim declares.
              </li>
              <li>
                • <span className="font-bold text-foreground">The manifest is removable — by design.</span>{" "}
                Anyone holding a file can strip its manifest; the asset then reads UNSIGNED. Removal cannot forge
                a mark or alter a sealed asset without breaking its binding. Survival across re-encoding is the
                watermark&apos;s job, and its measured limits are in section 6 — including generative
                re-rendering, which is expected to destroy any watermark of this class.
              </li>
              <li>
                • <span className="font-bold text-foreground">What this pack is not.</span> It is not a claim of
                signatory status under the Code, not a certification, not a conformity assessment, and not an
                endorsement by the AI Office or any regulator. Whether the mechanisms meet Section 1 is the
                evaluator&apos;s judgement to make from the artifacts; the pack&apos;s job is to make that
                judgement possible without taking our word for anything.
              </li>
              <li>
                • <span className="font-bold text-foreground">Key status, as published.</span> The trust anchor
                labels the ML-DSA-65 key experimental and the hybrid Ed25519 key hybrid-only; both signatures are
                nevertheless required for a VALID verdict, and both verify on the published sample. The headline
                designation disclosed in sections 5 and 7 was settled by the founder&apos;s ruling of 9 December
                2026 — the rotated ledger key is the headline key — and the history of the two verdicts is kept
                in the record rather than rewritten.
              </li>
              <li>
                • <span className="font-bold text-foreground">Benchmark environment.</span> The frozen numbers in
                section 6 were produced with a Skia rasteriser/encoder in a Node harness, not a browser; the
                method and detector are the site&apos;s own code, and the interactive benchmark at /robustness
                runs the identical code in the browser for comparison.
              </li>
            </ul>
          </Card>
        </Section>

        <Section n="11" title="Contact">
          <Card>
            <p className="text-sm text-foreground/85">
              Evaluation correspondence and technical questions about this pack:{" "}
              <a href="mailto:business@apex-infrastructure.com" className="text-gold hover:underline">
                business@apex-infrastructure.com
              </a>
              . The specification, source code and records linked from this page are the primary sources; if any
              statement here and the code disagree, the code governs and the page will be corrected on the record.
            </p>
          </Card>
        </Section>
      </div>
    </main>
    <Footer />
  </div>
);

export default EUSection1Evidence;
