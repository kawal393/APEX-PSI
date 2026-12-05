import { useState, useRef, useCallback, useEffect } from "react";
import { SEAL_ALGORITHM } from "@/lib/seal-algorithm";
import { useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import LeadCaptureOffer from "@/components/LeadCaptureOffer";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Upload,
  Shield,
  Download,
  CheckCircle2,
  Copy,
  Sparkles,
  Globe,
  Code,
  Link as LinkIcon,
  FileImage,
  FileVideo,
  FileAudio,
  FileText,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import ApexVerifiedStamp from "@/components/ApexVerifiedStamp";
import Rosette from "@/components/Rosette";
import SealCeremony from "@/components/seal/SealCeremony";
import { createSHA256 } from "hash-wasm";
import EngineLicenseGate, { useEngineLicence, readAcceptance } from "@/components/psi/EngineLicenseGate";
import { buildSealEnvelope, PSI_SCHEMA_ID } from "@/lib/psi-schema";
import { COMMENCEMENTS } from "@/data/commencements";

const NOTARIZE_URL = "https://qhtntebpcribjiwrdtdd.supabase.co/functions/v1/notarize";
const VERIFY_URL = "https://qhtntebpcribjiwrdtdd.supabase.co/functions/v1/verify-hash";

type SealResult = {
  receipt_id: string;
  timestamp: string;
  sha256: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  decision_hash?: string;
  merkle_leaf?: string;
  merkle_root?: string;
  ed25519_signature?: string;
  predicate_applied?: string;
  receipt_version?: string;
};

// One queued artefact in pack mode (act context only). Each item is sealed
// through the same single-seal call as a lone file; the pack binding lives in
// the sealed context (act + shared pack_id + position), not in a bundle
// receipt — no bundle receipt exists.
type PackItem = {
  file: File;
  status: "queued" | "sealing" | "sealed" | "error";
  receipt_id?: string;
  sha256?: string;
  error?: string;
};

async function sha256Hex(buf: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function bytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function kindIcon(type: string) {
  if (type.startsWith("image/")) return FileImage;
  if (type.startsWith("video/")) return FileVideo;
  if (type.startsWith("audio/")) return FileAudio;
  return FileText;
}

const UniversalSeal = () => {
  const [searchParams] = useSearchParams();
  // Act context carried from /commence (?act=<id>): shown in a banner here and
  // passed to the notarize call through its existing `context` field, which
  // the endpoint includes in the sealed canonical payload.
  const actParam = searchParams.get("act");
  const actContext = actParam ? COMMENCEMENTS.find((c) => c.id === actParam) ?? null : null;
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string>("");
  const [result, setResult] = useState<SealResult | null>(null);
  const [history, setHistory] = useState<SealResult[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const { accept, accepted } = useEngineLicence();

  useEffect(() => {
    try {
      const raw = localStorage.getItem("apex.seal.history");
      if (raw) setHistory(JSON.parse(raw));
    } catch { /* ignore */ }
  }, []);

  // The act context the notarize endpoint folds into the sealed canonical
  // payload, or null when no act was carried in from /commence.
  const actSealContext = useCallback((): Record<string, unknown> | null => {
    if (!actContext) return null;
    return {
      surface: "universal-seal",
      act_id: actContext.id,
      act: actContext.act,
      jurisdiction: actContext.region
        ? `${actContext.country} — ${actContext.region}`
        : actContext.country,
      commencement_date: actContext.commencementDate,
    };
  }, [actContext]);

  // Hash one file locally (streaming SHA-256 — chunked, no size limit; the
  // file never leaves the device) and record it in the ledger through the
  // existing notarize call. `context`, when given, rides in the call's
  // existing context field and is included in the sealed canonical payload.
  const sealFile = useCallback(
    async (
      file: File,
      context: Record<string, unknown> | null,
      onProgress: (p: string) => void,
    ): Promise<SealResult> => {
      const CHUNK = 8 * 1024 * 1024; // 8 MB
      const hasher = await createSHA256();
      hasher.init();
      let read = 0;
      const total = file.size;
      const t0 = performance.now();
      while (read < total) {
        const end = Math.min(read + CHUNK, total);
        const chunk = new Uint8Array(await file.slice(read, end).arrayBuffer());
        hasher.update(chunk);
        read = end;
        const pct = total > 0 ? Math.floor((read / total) * 100) : 100;
        onProgress(`Hashing locally · ${pct}% · ${bytes(read)} / ${bytes(total)} (file never leaves your device)`);
        // Yield to UI
        await new Promise((r) => setTimeout(r, 0));
      }
      const hash = hasher.digest("hex");
      const elapsed = ((performance.now() - t0) / 1000).toFixed(1);
      onProgress(`Hashed ${bytes(total)} in ${elapsed}s · anchoring to APEX ledger…`);

      const res = await fetch(NOTARIZE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision: `APEX_SEAL sha256:${hash}`,
          model_id: "apex.universal.seal",
          predicate: "APEX_TRUTH_PROTOCOL",
          ...(context ? { context } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Seal failed");

      return {
        receipt_id: data.receipt_id,
        timestamp: data.timestamp,
        sha256: hash,
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type || "application/octet-stream",
        decision_hash: data.decision_hash,
        merkle_leaf: data.merkle_leaf,
        merkle_root: data.merkle_root,
        ed25519_signature: data.ed25519_signature,
        predicate_applied: data.predicate_applied,
        receipt_version: data.receipt_version,
      };
    },
    [],
  );

  const recordHistory = useCallback((sealed: SealResult) => {
    setHistory((prev) => {
      const next = [sealed, ...prev].slice(0, 25);
      try { localStorage.setItem("apex.seal.history", JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }, []);

  const handleFile = useCallback(async (file: File) => {
    if (!file) return;
    if (!readAcceptance()) {
      toast.error("Accept the sealing engine licence to generate a seal.");
      return;
    }
    setBusy(true);
    setResult(null);
    try {
      const sealed = await sealFile(file, actSealContext(), setProgress);
      setResult(sealed);
      recordHistory(sealed);
      toast.success("Sealed. Truth anchored to APEX ledger.");
    } catch (e: any) {
      toast.error(e.message || "Could not seal file");
    } finally {
      setBusy(false);
      setProgress("");
    }
  }, [sealFile, actSealContext, recordHistory]);

  // ── Pack mode (act context only) ────────────────────────────────────────
  // An act's pack is sealed artefact-by-artefact through the same single-seal
  // call. Every artefact's sealed context carries the act plus one shared
  // pack_id and the artefact's position — that shared context is the binding.
  // There is no bundle receipt and no pack-level Merkle root, and the UI
  // copy below says exactly that.
  const [packQueue, setPackQueue] = useState<PackItem[]>([]);
  const [packId, setPackId] = useState<string | null>(null);
  const [packTotal, setPackTotal] = useState<number | null>(null);
  const [packBusy, setPackBusy] = useState(false);
  const [packProgress, setPackProgress] = useState("");
  const [packErrorAt, setPackErrorAt] = useState<number | null>(null);
  const packInputRef = useRef<HTMLInputElement>(null);

  const addPackFiles = useCallback((files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    setPackId((prev) => prev ?? crypto.randomUUID());
    setPackQueue((prev) => [
      ...prev,
      ...list.map((file) => ({ file, status: "queued" as const })),
    ]);
  }, []);

  const resetPack = useCallback(() => {
    setPackQueue([]);
    setPackId(null);
    setPackTotal(null);
    setPackErrorAt(null);
    setPackProgress("");
  }, []);

  const runPack = useCallback(async () => {
    if (!actContext || packBusy) return;
    if (!readAcceptance()) {
      toast.error("Accept the sealing engine licence to generate a seal.");
      return;
    }
    const base = actSealContext();
    if (!base) return;
    const id = packId ?? crypto.randomUUID();
    if (!packId) setPackId(id);
    // pack_total is fixed by the queue as it stands when sealing first runs,
    // so every receipt in the pack declares the same total.
    const total = packTotal ?? packQueue.length;
    if (packTotal === null) setPackTotal(total);
    setPackBusy(true);
    setPackErrorAt(null);
    try {
      for (let i = 0; i < packQueue.length; i++) {
        const item = packQueue[i];
        if (item.status === "sealed") continue;
        setPackQueue((prev) =>
          prev.map((p, idx) => (idx === i ? { ...p, status: "sealing", error: undefined } : p)),
        );
        try {
          const sealed = await sealFile(
            item.file,
            {
              ...base,
              pack_id: id,
              pack_index: i + 1,
              pack_total: total,
              artefact_name: item.file.name,
            },
            setPackProgress,
          );
          recordHistory(sealed);
          setPackQueue((prev) =>
            prev.map((p, idx) =>
              idx === i
                ? { ...p, status: "sealed", receipt_id: sealed.receipt_id, sha256: sealed.sha256 }
                : p,
            ),
          );
        } catch (e: any) {
          // Stop on the first failure: the queue stays exactly as it stands,
          // so a part-sealed pack is never silently incomplete. Resume picks
          // up from the failed artefact under the same pack_id.
          setPackQueue((prev) =>
            prev.map((p, idx) =>
              idx === i ? { ...p, status: "error", error: e?.message || "Seal failed" } : p,
            ),
          );
          setPackErrorAt(i);
          toast.error(`Pack stopped at artefact ${i + 1} of ${total}: ${e?.message || "seal failed"}`);
          return;
        }
      }
      toast.success("Pack sealed — every artefact carries its own receipt under one shared pack context.");
    } finally {
      setPackBusy(false);
      setPackProgress("");
    }
  }, [actContext, packBusy, packId, packTotal, packQueue, actSealContext, sealFile, recordHistory]);

  useEffect(() => {
    const el = dropRef.current;
    if (!el) return;
    const prevent = (e: DragEvent) => { e.preventDefault(); e.stopPropagation(); };
    const onDrop = (e: DragEvent) => {
      prevent(e);
      const f = e.dataTransfer?.files?.[0];
      if (f) handleFile(f);
    };
    ["dragenter", "dragover", "dragleave", "drop"].forEach((ev) => el.addEventListener(ev, prevent as any));
    el.addEventListener("drop", onDrop as any);
    return () => {
      ["dragenter", "dragover", "dragleave", "drop"].forEach((ev) => el.removeEventListener(ev, prevent as any));
      el.removeEventListener("drop", onDrop as any);
    };
  }, [handleFile]);

  const copy = (text: string, label = "Copied") => {
    navigator.clipboard.writeText(text);
    toast.success(label);
  };

  const downloadReceipt = async () => {
    if (!result) return;
    const licence = readAcceptance();
    // Schema-conformant envelope (PSI-SEAL/1) produced by the licensed engine.
    const envelope = await buildSealEnvelope({
      name: result.fileName,
      size_bytes: result.fileSize,
      media_type: result.fileType,
      hash: result.sha256,
      tier: licence?.tier ?? "personal",
      accepted_at: licence?.accepted_at,
    });
    // 17 Oct 2026: the ledger's Ed25519 signature is over the MERKLE LEAF
    // (`signLedgerLeaf`, supabase/functions/_shared/ed25519_ledger.ts:106), while
    // R11 defines envelope.signature.value as a signature over the ASCII
    // SEAL_HASH. Those are different messages, so pasting the ledger signature
    // into envelope.signature — which is what this line used to do — made every
    // receipt claim an R11 signature that could never verify. The ledger
    // signature now travels as what it actually is, and envelope.signature stays
    // empty until the sealing engine signs the seal_hash with a named key.
    const receipt = {
      ...envelope,
      ledger_signature: {
        alg: "Ed25519",
        value: result.ed25519_signature ?? "",
        signed_message: "merkle_leaf (not seal_hash — see R11)",
        key_id: "apex-psi-ledger-ed25519",
      },
      anchor: {
        ledger: "apex-psi",
        receipt_id: result.receipt_id,
        merkle_leaf: result.merkle_leaf,
        merkle_root: result.merkle_root,
        predicate: result.predicate_applied,
      },
      verify_url: VERIFY_URL,
      verify_instructions:
        "Verify at verify_url (free, no key), or recompute locally with the MIT verifier source at https://github.com/kawal393/APEX-PSI/tree/main/packages/psi-verifier.",
      issuer: "apex.psi.universal.seal",
      conformance: `Only ${PSI_SCHEMA_ID}-conformant seals are considered PSI-compliant.`,
    };
    const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${result.fileName}.apex.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const shareUrl = result
    ? `${window.location.origin}/verify?hash=${result.sha256}&receipt=${result.receipt_id}`
    : "";

  const embedSnippet = `<iframe src="${window.location.origin}/embed/seal" width="420" height="520" style="border:0;border-radius:14px;overflow:hidden" loading="lazy" title="APEX Universal Seal"></iframe>`;

  const curlSnippet = `curl -X POST ${NOTARIZE_URL} \\
  -H "Content-Type: application/json" \\
  -d '{"decision":"APEX_SEAL sha256:<your-file-hash>","predicate":"APEX_TRUTH_PROTOCOL"}'`;

  const jsSnippet = `// Drop this on any page. Zero dependencies.
async function apexSeal(file) {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buf);
  const sha256 = Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, "0")).join("");
  const res = await fetch("${NOTARIZE_URL}", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      decision: "APEX_SEAL sha256:" + sha256,
      predicate: "APEX_TRUTH_PROTOCOL"
    })
  });
  return await res.json(); // { receipt_id, merkle_root, ed25519_signature, ... }
}`;

  const KindIcon = result ? kindIcon(result.fileType) : Upload;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Helmet>
        <title>APEX Seal — Post-Quantum Integrity Seal for Any File — Apex PSI — Universal Verification Protocol</title>
        <meta
          name="description"
          content="Stamp any photo, video, audio, document, or file with APEX PSI · APEX Pramaan. Client-side SHA-256, anchored receipt, verifiable forever. Free, open, no login."
        />
        <link rel="canonical" href="https://www.ai-governance-standard.com/seal" />
      </Helmet>
      <Navbar />

      {/* HERO */}
      <section className="relative border-b border-border overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,hsl(var(--primary)/0.12),transparent_60%)]" />
        <div className="container mx-auto max-w-6xl px-4 py-16 md:py-24 relative">
          <div className="inline-flex items-center gap-2 text-[10px] md:text-xs font-mono uppercase tracking-[0.2em] text-emerald-400 border border-emerald-400/30 rounded-full px-3 py-1 mb-6">
            <Sparkles className="h-3 w-3" /> APEX PSI · APEX PRAMAAN
          </div>
          <h1 className="text-3xl md:text-6xl font-black tracking-tight mb-4 leading-[1.05]">
            <span className="text-chrome-gradient">Post-Quantum Integrity</span>
            <br />
            <span className="text-gold-gradient">Seal for Any File</span>
          </h1>
          <p className="text-base md:text-xl text-muted-foreground max-w-3xl mb-8">
            Drop any photo, video, audio, document, or archive. APEX hashes it in your browser, records it in an append-only ledger, and returns a verifiable receipt — in seconds. No login. No upload. No vendor. It proves the file existed in this exact byte state at this time — not that its contents are true.
          </p>
          <div className="flex flex-wrap gap-3 text-xs font-mono">
            <span className="px-3 py-1.5 rounded-full border border-emerald-400/30 text-emerald-400">SHA-256 in browser</span>
            <span className="px-3 py-1.5 rounded-full border border-gold/30 text-gold">Ed25519 signed</span>
            <span className="px-3 py-1.5 rounded-full border border-primary/30 text-primary">Merkle anchored</span>
            <span className="px-3 py-1.5 rounded-full border border-border text-muted-foreground">Verifiable forever</span>
          </div>
          <p className="mt-4 font-mono text-xs text-muted-foreground">Hosted seal: {SEAL_ALGORITHM}.</p>
        </div>
      </section>

      {/* SEAL — the production sealing surface comes first */}
      <section id="seal" className="container mx-auto max-w-6xl px-4 py-12">
        {actContext && (
          <div className="mb-6 border border-primary/40 bg-primary/5 rounded-lg px-5 py-4">
            <p className="text-sm md:text-base font-bold">
              Sealing for: {actContext.act} — commences{" "}
              {new Date(`${actContext.commencementDate}T00:00:00Z`).toLocaleDateString("en-AU", {
                day: "numeric",
                month: "long",
                year: "numeric",
                timeZone: "UTC",
              })}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {actContext.region ? `${actContext.country} · ${actContext.region}` : actContext.country}. This act
              travels with your seal: its name, jurisdiction and commencement date are recorded in the sealed
              statement's declared context. Sealing this act's whole artefact pack in one sitting? Pack mode is
              directly below the seal box.
            </p>
          </div>
        )}
        <div className="grid lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 p-6 bg-card/60 backdrop-blur-xl border-border">
            <div className="flex items-center gap-2 mb-4">
              <Shield className="h-5 w-5 text-emerald-400" />
              <h2 className="text-lg font-bold">Universal Seal — Any File, Any Size</h2>
            </div>

            {!accepted && (
              <EngineLicenseGate className="mb-5" onAccept={(tier) => accept(tier)} />
            )}

            <div
              ref={dropRef}
              onClick={() => !busy && accepted && inputRef.current?.click()}
              className={`border-2 border-dashed transition-colors rounded-lg p-10 text-center bg-background/40 ${accepted ? "border-emerald-400/30 hover:border-emerald-400/70 cursor-pointer" : "border-border opacity-50 cursor-not-allowed"}`}
            >
              {busy ? (
                <>
                  <Loader2 className="h-10 w-10 mx-auto mb-3 text-emerald-400 animate-spin" />
                  <p className="font-mono text-sm">{progress || "Working…"}</p>
                </>
              ) : (
                <>
                  <Upload className="h-10 w-10 mx-auto mb-3 text-emerald-400/70" />
                  <p className="font-mono text-sm">Drop any file here — photo · video · audio · doc · zip · ANY size</p>
                  <p className="text-xs text-muted-foreground mt-2">Streaming SHA-256 via <code>hash-wasm</code>. Only the hash leaves your device. No file-size limit.</p>
                </>
              )}
              <input
                ref={inputRef}
                type="file"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
              />
            </div>

            <p className="text-[11px] font-mono text-muted-foreground mt-3">
              Hosted free allowance: 20 seals per minute, 100 per day. Verification is always free; higher
              volume is arranged directly.
            </p>

            {result && (
              <div className="mt-6 grid md:grid-cols-[1fr_auto] gap-6 items-start">
                <div className="space-y-3 font-mono text-xs">
                  <div className="flex items-center gap-2 text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" /> APEX VERIFIED · receipt {result.receipt_id}
                  </div>
                  <div className="bg-background/60 rounded p-3 border border-border space-y-2">
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground flex items-center gap-1"><KindIcon className="h-3 w-3" /> file</span>
                      <span className="truncate">{result.fileName} · {bytes(result.fileSize)}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">sha256</span>
                      <button onClick={() => copy(result.sha256, "SHA-256 copied")} className="truncate text-emerald-400 hover:underline flex items-center gap-1">
                        {result.sha256.slice(0, 24)}… <Copy className="h-3 w-3" />
                      </button>
                    </div>
                    {result.merkle_root && (
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground">merkle_root</span>
                        <button onClick={() => copy(result.merkle_root!, "Merkle root copied")} className="truncate text-gold hover:underline">
                          {result.merkle_root.slice(0, 18)}…
                        </button>
                      </div>
                    )}
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">sealed_at</span>
                      <span>{new Date(result.timestamp).toLocaleString()}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={downloadReceipt} size="sm" variant="hero">
                      <Download className="h-3 w-3 mr-1" /> Download Receipt
                    </Button>
                    <Button onClick={() => copy(shareUrl, "Verify URL copied")} size="sm" variant="heroOutline">
                      <LinkIcon className="h-3 w-3 mr-1" /> Copy Verify URL
                    </Button>
                  </div>
                </div>
                <div className="flex flex-col items-center md:items-end gap-6">
                  <Rosette hash={result.sha256} size={160} animate />
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground text-center md:text-right">
                    Rosette engraved from this digest. Same bytes, same pattern, forever.
                  </p>
                  <ApexVerifiedStamp hash={result.sha256} btcBlock={result.receipt_id.slice(-6)} size="md" />
                </div>
                <div className="md:col-span-2 mt-2 pt-6 border-t border-border/60">
                  <p className="text-sm font-semibold text-foreground mb-2">
                    Need this to hold up with a regulator?
                  </p>
                  <LeadCaptureOffer intent="sealed_artifact" variant="inline" />
                </div>
              </div>
            )}

          </Card>


          <Card className="p-6 bg-card/60 backdrop-blur-xl border-border">
            <div className="flex items-center gap-2 mb-4">
              <Globe className="h-5 w-5 text-gold" />
              <h2 className="text-lg font-bold">Why It Holds Up</h2>
            </div>
            <ul className="text-xs font-mono space-y-2 text-foreground/80">
              <li>· Open protocol — no vendor lock</li>
              <li>· Works on any device, any browser</li>
              <li>· No login, no email, no friction</li>
              <li>· Hash never leaves verifiable math</li>
              <li>· Embed on any site in one line</li>
              <li>· Free for public seals · forever</li>
            </ul>
            <div className="mt-4 pt-4 border-t border-border text-[10px] font-mono text-emerald-400">● APEX LEDGER LIVE</div>
          </Card>
        </div>

        {/* PACK MODE — act context only: the act's artefacts, sealed one by
            one under a shared sealed context (act + pack_id + position). */}
        {actContext && (
          <Card className="mt-6 p-6 bg-card/60 backdrop-blur-xl border-border">
            <div className="flex items-center gap-2 mb-3">
              <Shield className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-bold">Pack mode — seal this act's whole pack</h2>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              Queue every artefact for {actContext.act} and seal them one after another. Each artefact is
              sealed on its own, through the same seal as the box above, and gets its own receipt. What binds
              the set is a shared sealed context: every artefact's sealed statement carries this act and one
              shared pack ID, plus the artefact's position in the pack. A pack is a set of individual
              receipts bound by that shared sealed context — there is no single bundle receipt and no
              pack-level Merkle root.
            </p>

            {actContext.fulfilment.checklist.length > 0 && (
              <div className="mb-4">
                <p className="text-xs font-mono uppercase tracking-[0.2em] text-muted-foreground mb-2">
                  Gather these first
                </p>
                <ul className="text-xs font-mono space-y-1.5 text-foreground/80">
                  {actContext.fulfilment.checklist.map((c) => (
                    <li key={c}>· {c}</li>
                  ))}
                </ul>
              </div>
            )}

            <div
              onClick={() => {
                if (!packBusy && packTotal === null && accepted) packInputRef.current?.click();
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (!packBusy && packTotal === null && accepted) addPackFiles(e.dataTransfer.files);
              }}
              className={`border-2 border-dashed rounded-lg p-6 text-center bg-background/40 transition-colors ${
                !packBusy && packTotal === null && accepted
                  ? "border-primary/30 hover:border-primary/70 cursor-pointer"
                  : "border-border opacity-50 cursor-not-allowed"
              }`}
            >
              <Upload className="h-8 w-8 mx-auto mb-2 text-primary/70" />
              <p className="font-mono text-sm">Drop the pack's artefacts here, or click to add files</p>
              <p className="text-xs text-muted-foreground mt-2">
                {packTotal !== null
                  ? "This pack's total is fixed once sealing starts — start a new pack below to seal more artefacts."
                  : "Add as many files as the pack needs. Files are hashed locally; only hashes leave your device."}
              </p>
              <input
                ref={packInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) addPackFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>

            {packQueue.length > 0 && (
              <div className="mt-5">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <p className="text-xs font-mono text-muted-foreground">
                    Pack{" "}
                    {packId ? <span className="text-foreground">{packId}</span> : "—"} ·{" "}
                    {packQueue.filter((p) => p.status === "sealed").length} of {packQueue.length} sealed
                  </p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="hero"
                      onClick={runPack}
                      disabled={packBusy || !accepted || packQueue.every((p) => p.status === "sealed")}
                    >
                      {packBusy ? (
                        <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                      ) : (
                        <Shield className="h-3 w-3 mr-1" />
                      )}
                      {packErrorAt !== null
                        ? "Resume sealing"
                        : packQueue.some((p) => p.status === "sealed")
                          ? "Seal the rest"
                          : "Seal pack"}
                    </Button>
                    <Button size="sm" variant="heroOutline" onClick={resetPack} disabled={packBusy}>
                      Start a new pack
                    </Button>
                  </div>
                </div>
                {packBusy && packProgress && (
                  <p className="font-mono text-xs text-muted-foreground mb-3">{packProgress}</p>
                )}
                <ul className="divide-y divide-border/50 border border-border rounded-lg overflow-hidden">
                  {packQueue.map((p, i) => (
                    <li
                      key={`${p.file.name}-${i}`}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs font-mono bg-background/40"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="text-muted-foreground">{i + 1}.</span>
                        <span className="truncate">{p.file.name}</span>
                        <span className="text-muted-foreground shrink-0">{bytes(p.file.size)}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        {p.status === "queued" && <span className="text-muted-foreground">queued</span>}
                        {p.status === "sealing" && <span className="text-primary">sealing…</span>}
                        {p.status === "sealed" && (
                          <button
                            onClick={() => copy(p.receipt_id!, "Receipt ID copied")}
                            className="text-emerald-400 hover:underline"
                          >
                            sealed · receipt {p.receipt_id}
                          </button>
                        )}
                        {p.status === "error" && (
                          <span className="text-destructive">failed — {p.error}</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="text-[11px] font-mono text-muted-foreground mt-3">
                  Sealing runs one artefact at a time and stops at the first failure, so a part-sealed pack is
                  never silently incomplete; resume keeps the same pack ID. Hosted free allowance: 20 seals
                  per minute, 100 per day — a large pack may take more than one sitting.
                </p>
              </div>
            )}
          </Card>
        )}
      </section>

      {/* CEREMONY — sandbox demonstration, subordinate to the production seal above */}
      <section className="container mx-auto max-w-6xl px-4 pb-12 opacity-75">
        <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-muted-foreground mb-3">
          Demonstration only — local sandbox. The Ceremony below runs locally in your browser and is not a
          production seal: nothing made there is recorded in the APEX ledger. For a record that holds, use the
          Universal Seal above.
        </p>
        <SealCeremony />
      </section>

      {/* SYNC EVERYWHERE */}
      <section id="sync" className="container mx-auto max-w-6xl px-4 py-12">
        <div className="mb-8">
          <h2 className="text-2xl md:text-4xl font-black mb-2 text-chrome-gradient">Sync Any Website. One Line.</h2>
          <p className="text-muted-foreground max-w-3xl">
            APEX is a protocol, not a product. Drop the widget, paste the snippet, or call the API — any site instantly gains tamper-evident sealing.
          </p>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <Card className="p-6 bg-card/60 border-border">
            <div className="flex items-center gap-2 mb-3">
              <Code className="h-4 w-4 text-emerald-400" />
              <h3 className="font-bold">Embed Widget (iframe)</h3>
            </div>
            <p className="text-xs text-muted-foreground mb-3">Drop this anywhere — blog, CMS, intranet, kiosk.</p>
            <pre className="text-[10px] font-mono bg-background/60 p-3 rounded border border-border overflow-x-auto whitespace-pre-wrap break-all">{embedSnippet}</pre>
            <Button size="sm" variant="heroOutline" className="mt-3" onClick={() => copy(embedSnippet, "Embed snippet copied")}>
              <Copy className="h-3 w-3 mr-1" /> Copy Embed
            </Button>
          </Card>

          <Card className="p-6 bg-card/60 border-border">
            <div className="flex items-center gap-2 mb-3">
              <Code className="h-4 w-4 text-gold" />
              <h3 className="font-bold">JavaScript SDK (0 deps)</h3>
            </div>
            <p className="text-xs text-muted-foreground mb-3">Native browser crypto. No packages. Just paste.</p>
            <pre className="text-[10px] font-mono bg-background/60 p-3 rounded border border-border overflow-x-auto max-h-48">{jsSnippet}</pre>
            <Button size="sm" variant="heroOutline" className="mt-3" onClick={() => copy(jsSnippet, "JS snippet copied")}>
              <Copy className="h-3 w-3 mr-1" /> Copy Snippet
            </Button>
          </Card>

          <Card className="p-6 bg-card/60 border-border">
            <div className="flex items-center gap-2 mb-3">
              <Code className="h-4 w-4 text-primary" />
              <h3 className="font-bold">REST API (curl)</h3>
            </div>
            <p className="text-xs text-muted-foreground mb-3">Server-side, mobile, CI/CD, anywhere HTTP exists.</p>
            <pre className="text-[10px] font-mono bg-background/60 p-3 rounded border border-border overflow-x-auto whitespace-pre-wrap break-all">{curlSnippet}</pre>
            <Button size="sm" variant="heroOutline" className="mt-3" onClick={() => copy(curlSnippet, "curl copied")}>
              <Copy className="h-3 w-3 mr-1" /> Copy curl
            </Button>
          </Card>
        </div>

        <div className="mt-6 text-center">
          <Button asChild variant="hero">
            <a href="/api"><LinkIcon className="h-4 w-4 mr-1" /> Get Your API Key</a>
          </Button>
        </div>
      </section>

      {/* HISTORY */}
      {history.length > 0 && (
        <section className="container mx-auto max-w-6xl px-4 py-12">
          <Card className="p-6 bg-card/60 border-border">
            <h2 className="text-lg font-bold mb-4">Your Recent Seals (local)</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono">
                <thead>
                  <tr className="text-muted-foreground border-b border-border">
                    <th className="text-left py-2 px-2">When</th>
                    <th className="text-left py-2 px-2">File</th>
                    <th className="text-left py-2 px-2">SHA-256</th>
                    <th className="text-left py-2 px-2">Receipt</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((h) => (
                    <tr key={h.receipt_id} className="border-b border-border/40">
                      <td className="py-2 px-2 text-muted-foreground">{new Date(h.timestamp).toLocaleString()}</td>
                      <td className="py-2 px-2 truncate max-w-[200px]">{h.fileName}</td>
                      <td className="py-2 px-2">
                        <button onClick={() => copy(h.sha256, "Hash copied")} className="text-emerald-400 hover:underline">{h.sha256.slice(0, 14)}…</button>
                      </td>
                      <td className="py-2 px-2 text-gold">{h.receipt_id}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </section>
      )}

      <Footer />
    </div>
  );
};

export default UniversalSeal;
