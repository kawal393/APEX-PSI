// ═══════════════════════════════════════════════════════════════════════
// APEX PSI — Unified Sync API (v1)
// POST /v1/notarize        — Notarize a decision (scope: notarize:write) — KEY REQUIRED
// GET  /v1/verify/:id      — Verify a hash OR receipt id. NO KEY, NO ACCOUNT.
// GET  /v1/verify?hash=…   — Same, query-string form. NO KEY, NO ACCOUNT.
// GET  /v1/health          — Liveness (includes the LMS public key)
// GET  /v1/pq-public-key   — Current LMS-W4-SHA256 Merkle root (public, no auth)
//
// Reads are free and keyless by doctrine; only the WRITE path is metered.
// Auth for the write path: pass EITHER
//   - Authorization: Bearer apex_sk_…  (scoped key from apex_api_keys)
//   - Authorization: Bearer apex_ntry_… (legacy notary key)
//   - X-Apex-Api-Key: <key>             (either format)
// ═══════════════════════════════════════════════════════════════════════
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { rfc6962Root, reserveLmsSlots, signEd25519Strict, signMlDsa65Strict, MERKLE_PROFILE, institutionalSigningSeed } from "../_shared/psi_core.ts";
import { lmsSignInstitutional, lmsInstitutionalPublicKey, LMS_ALGORITHM, LMS_STANDARD, LMS_LEAVES } from "../_shared/pq_lms.ts";
import { verifyRecordMlDsa65, MLDSA65_ALGORITHM, MLDSA65_STANDARD } from "../_shared/mldsa_verify.ts";
import { submitDigestToCalendars, buildDetachedProof, base64ToBytes } from "../_shared/ots.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-apex-api-key",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const json = (data: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", ...extra },
  });

async function sha256Hex(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

async function computeMerkleRoot(leaves: string[]): Promise<string> {
  if (leaves.length === 0) return await sha256Hex("EMPTY_TREE");
  let lvl = [...leaves];
  while (lvl.length > 1) {
    const nxt: string[] = [];
    for (let i = 0; i < lvl.length; i += 2) {
      const l = lvl[i]; const r = i + 1 < lvl.length ? lvl[i + 1] : l;
      nxt.push(await sha256Hex(`${l}|${r}`));
    }
    lvl = nxt;
  }
  return lvl[0];
}

interface AuthResult {
  ok: boolean;
  userId?: string | null;
  tier?: string;
  scopes?: string[];
  keyKind?: "sk" | "ntry";
  keyId?: string;
  dailyLimit?: number;
  dailyUsed?: number;
  error?: string;
}

async function authenticate(req: Request, supabase: any): Promise<AuthResult> {
  const raw =
    req.headers.get("x-apex-api-key") ||
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    "";
  if (!raw) return { ok: false, error: "Missing API key (Authorization: Bearer …, or X-Apex-Api-Key)" };

  const keyHash = await sha256Hex(raw);

  if (raw.startsWith("apex_sk_")) {
    const { data } = await supabase
      .from("apex_api_keys")
      .select("*")
      .eq("key_hash", keyHash)
      .eq("revoked", false)
      .maybeSingle();
    if (!data) return { ok: false, error: "Invalid or revoked API key" };
    return {
      ok: true, userId: data.user_id, tier: data.tier, scopes: data.scopes,
      keyKind: "sk", keyId: data.id, dailyLimit: data.daily_limit, dailyUsed: data.daily_used,
    };
  }

  if (raw.startsWith("apex_ntry_")) {
    const { data } = await supabase
      .from("notary_api_keys")
      .select("*")
      .eq("api_key_hash", keyHash)
      .eq("revoked", false)
      .maybeSingle();
    if (!data) return { ok: false, error: "Invalid or revoked notary key" };
    return {
      ok: true, userId: data.user_id, tier: data.tier,
      scopes: ["notarize:write", "verify:read"],
      keyKind: "ntry", keyId: data.id, dailyLimit: data.daily_limit, dailyUsed: data.daily_used,
    };
  }

  return { ok: false, error: "Unknown key format (expected apex_sk_… or apex_ntry_…)" };
}

async function bumpUsage(supabase: any, auth: AuthResult) {
  if (!auth.keyId) return;
  const table = auth.keyKind === "sk" ? "apex_api_keys" : "notary_api_keys";
  const now = new Date().toISOString();
  await supabase.from(table)
    .update({ daily_used: (auth.dailyUsed ?? 0) + 1, last_used_at: now })
    .eq("id", auth.keyId);
}

async function handleNotarize(req: Request, supabase: any, auth: AuthResult) {
  if (!auth.scopes?.includes("notarize:write"))
    return json({ error: "insufficient_scope", required: "notarize:write" }, 403);
  if (auth.dailyLimit !== -1 && (auth.dailyUsed ?? 0) >= (auth.dailyLimit ?? 0))
    return json({ error: "daily_limit_exceeded", limit: auth.dailyLimit }, 429);

  let body: any;
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }
  const decision = body?.decision;
  if (!decision || typeof decision !== "string" || !decision.trim())
    return json({ error: "Missing 'decision' (string)" }, 400);
  if (decision.length > 10000) return json({ error: "decision exceeds 10000 chars" }, 400);

  const predicateId = (body.predicate || "EU_ART_12").toString().slice(0, 64);
  const timestamp = new Date().toISOString();
  const rid = `APEX-PSI-${Array.from(crypto.getRandomValues(new Uint8Array(8))).map(b => b.toString(16).padStart(2, "0")).join("").toUpperCase()}`;

  const canonical = JSON.stringify({
    decision: decision.trim(),
    model_id: body.model_id ?? null,
    context: body.context ?? null,
    predicate: predicateId,
    timestamp,
  });
  const decisionHash = await sha256Hex(canonical);
  const commitHash = await sha256Hex(`${decision.trim()}|${predicateId}|${timestamp}`);
  const merkleLeaf = await sha256Hex(`${rid}|${commitHash}`);

  let merkleRoot: string;
  try {
    const { data: recent } = await supabase
      .from("gallows_ledger")
      .select("merkle_leaf_hash")
      .order("sequence_number", { ascending: false })
      .limit(255);
    const prior = (recent?.map((r: any) => r.merkle_leaf_hash) ?? []).reverse();
    merkleRoot = await rfc6962Root([...prior, merkleLeaf]);
  } catch {
    merkleRoot = await rfc6962Root([merkleLeaf]);
  }

  // Same institutional key as /notarize, so the published trust anchor verifies it.
  const signature = await signEd25519Strict(merkleLeaf, institutionalSigningSeed());
  const mldsa = await signMlDsa65Strict(merkleLeaf);

  // Post-quantum LMS-W4-SHA256 over the same signed payload
  let pqSignature: any = null;
  let pqPublicKey: string | null = null;
  try {
    const slot = await reserveLmsSlots(supabase, 1);
    const sig = await lmsSignInstitutional(new TextEncoder().encode(merkleLeaf), slot);
    pqSignature = sig;
    pqPublicKey = sig.public_key;
  } catch (e) {
    console.error("[psi-api] LMS signing failed", e);
  }

  const { error: insErr } = await supabase.from("gallows_ledger").insert({
    commit_id: rid,
    user_id: auth.userId ?? null,
    action: `PSI_API: sha256:${decisionHash.slice(0, 16)}`, // fingerprint only
    predicate_id: predicateId,
    phase: "VERIFIED",
    status: "APPROVED",
    commit_hash: commitHash,
    merkle_leaf_hash: merkleLeaf,
    proof_hash: decisionHash,
    ed25519_signature: signature,
    merkle_root: merkleRoot,
    pq_signature: pqSignature,
    pq_public_key: pqPublicKey,
    pq_algorithm: pqSignature ? LMS_ALGORITHM : null,
    mldsa65_signature: mldsa.sig,
  });
  if (insErr) return json({ error: "persist_failed", detail: insErr.message }, 500);

  // ── Enter the Bitcoin anchor pipeline at birth ─────────────────────
  // A receipt that waits for a batch run can wait forever: the batch
  // anchor runs only when the scheduled job calls it, and a receipt
  // sealed between runs sits in no batch — the 20 December lock
  // receipts were stranded exactly that way. So this receipt's own
  // Merkle root is submitted to the OpenTimestamps calendars now, in
  // the storage shape the anchor-commit action uses (its own proof,
  // keyed on the root), and the confirmation poller upgrades it once a
  // real Bitcoin block attests it. Fire-and-forget throughout:
  // anchoring must never fail, delay or alter a notarization, and the
  // batch anchor remains the backstop for anything this misses.
  const anchorSubmission = (async () => {
    try {
      const ots = await submitDigestToCalendars(merkleRoot);
      if (!ots.ok) {
        console.error("[psi-api] anchor submission failed", ots.error);
        return;
      }
      const { error } = await supabase.from("ots_proofs").insert({
        commit_id: rid,
        target_hash: merkleRoot,
        ots_base64: buildDetachedProof(merkleRoot, base64ToBytes(ots.ots_base64!)),
        calendar_url: ots.calendar_url!,
        status: "pending",
      });
      if (error) console.error("[psi-api] anchor proof store failed", error.message);
    } catch (e) {
      console.error("[psi-api] anchor submission error", e);
    }
  })();
  const er = (globalThis as unknown as {
    EdgeRuntime?: { waitUntil(p: Promise<unknown>): void };
  }).EdgeRuntime;
  if (er?.waitUntil) er.waitUntil(anchorSubmission);

  await bumpUsage(supabase, auth);

  return json({
    receipt_id: rid,
    timestamp,
    decision_hash: `sha256:${decisionHash}`,
    merkle_leaf: `sha256:${merkleLeaf}`,
    merkle_root: `sha256:${merkleRoot}`,
    ed25519_signature: signature,
    signed_payload: `sha256:${merkleLeaf}`,
    merkle_profile: MERKLE_PROFILE,
    mldsa65_signature: mldsa.sig,
    mldsa65_public_key: mldsa.pk,
    post_quantum: true,
    pq_signature: pqSignature,
    pq_public_key: pqPublicKey,
    algorithm: pqSignature ? "SHA-256 + Ed25519 + ML-DSA-65 + LMS-W4-SHA256" : "SHA-256 + Ed25519 + ML-DSA-65",
    predicate_applied: predicateId,
    receipt_version: "PSI-1.2",
    engine: "APEX PSI v1 — Unified API",
  }, 201);
}


async function handleVerify(hash: string | null, supabase: any, auth: AuthResult) {
  if (!auth.scopes?.includes("verify:read"))
    return json({ error: "insufficient_scope", required: "verify:read" }, 403);
  // Accept a hex digest OR a receipt id (APEX-NTR-…): a buyer holding only a
  // receipt number must be able to verify it with no key and no account.
  const clean = typeof hash === "string" ? hash.trim().replace(/^sha256:/i, "") : "";
  // Strictly a 64-hex digest or an APEX receipt id, so it cannot alter the lookup filter.
  const isDigest = /^[a-f0-9]{64}$/i.test(clean);
  const isReceiptId = !isDigest && /^(APEX|GENESIS)-[A-Za-z0-9-]{4,80}$/.test(clean);
  if (!isDigest && !isReceiptId)
    return json({ error: "Invalid or missing hash or receipt id" }, 400);
  const needle = isDigest ? clean.toLowerCase() : clean;
  // commit_id is included so a receipt NUMBER resolves, not only a digest. Its
  // shape is `APEX-NTR-` + 16 uppercase hex, which cannot collide with the
  // 64-char lowercase-hex digest columns — so this widens the lookup without
  // introducing ambiguity. (The public verify-hash function already did this.)
  const { data, error } = await supabase
    .from("gallows_ledger")
    // Public verification fields only — never the owner or the action text.
    .select("commit_id, predicate_id, phase, status, merkle_root, merkle_leaf_hash, ed25519_signature, pq_signature, pq_public_key, pq_algorithm, mldsa65_signature, created_at")
    .or(isDigest
      ? `commit_hash.eq.${needle},merkle_leaf_hash.eq.${needle},proof_hash.eq.${needle},challenge_hash.eq.${needle}`
      : `commit_id.eq.${needle}`)
    .limit(1);
  if (error) return json({ error: "query_failed", detail: error.message }, 500);

  await bumpUsage(supabase, auth);

  if (!data || data.length === 0) {
    return json({
      verified: false, found: false, queried_hash: clean,
      queried_at: new Date().toISOString(), engine: "APEX PSI v1",
    });
  }
  const e = data[0];

  // ── Bitcoin anchor state for this receipt ──────────────────────────
  // A receipt is anchored one of two ways: its own per-commit .ots
  // proof (filed under its commit_id, or under its Merkle root), or
  // membership in a batch anchor whose member roots are retained in
  // anchor_records. Report whichever exists — the same timestamp_anchor
  // shape the public verify-hash door publishes — and answer null when
  // neither does. An unanchored receipt says so; it never borrows
  // another receipt's block.
  let timestampAnchor: Record<string, unknown> | null = null;
  const { data: proof } = await supabase
    .from("ots_proofs")
    .select("id, status, calendar_url, bitcoin_block_height, bitcoin_txid, block_hash, confirmations, submitted_at, created_at")
    .or(`commit_id.eq.${e.commit_id},target_hash.eq.${e.merkle_root ?? ""}`)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (proof) {
    timestampAnchor = {
      scope: "commit",
      status: proof.status,
      calendar_url: proof.calendar_url,
      bitcoin_block_height: proof.bitcoin_block_height,
      bitcoin_txid: proof.bitcoin_txid,
      block_hash: proof.block_hash ?? null,
      confirmations: proof.confirmations ?? null,
      submitted_at: proof.submitted_at ?? proof.created_at ?? null,
      explorer_url: proof.bitcoin_txid
        ? `https://mempool.space/tx/${proof.bitcoin_txid}`
        : proof.block_hash
          ? `https://mempool.space/block/${proof.block_hash}`
          : null,
      ots_proof_id: proof.id,
    };
  } else if (e.merkle_root) {
    // Batch membership is tested in JavaScript over a plain select — the
    // pattern blockchain-anchor uses. A .contains("merkle_roots", …) query
    // whose error is destructured away fails invisibly and reports every
    // batch-anchored receipt as unanchored, so the error is logged here
    // and the membership test cannot fail silently.
    const { data: anchorRows, error: anchorError } = await supabase
      .from("anchor_records")
      .select("id, anchor_hash, status, bitcoin_txid, block_height, block_hash, explorer_url, confirmed_at, created_at, merkle_roots")
      .order("created_at", { ascending: false })
      .limit(200);
    if (anchorError) {
      console.error("[psi-api] anchor lookup failed", anchorError.message);
    }
    const batch = (anchorRows ?? []).find((a: any) =>
      Array.isArray(a.merkle_roots) && a.merkle_roots.includes(e.merkle_root)
    );
    if (batch) {
      const { data: batchProof } = await supabase
        .from("ots_proofs")
        .select("id")
        .eq("target_hash", batch.anchor_hash)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      timestampAnchor = {
        scope: "batch",
        status: batch.status,
        anchor_hash: batch.anchor_hash,
        bitcoin_block_height: batch.block_height,
        bitcoin_txid: batch.bitcoin_txid,
        block_hash: batch.block_hash ?? null,
        confirmations: null,
        submitted_at: batch.created_at ?? null,
        confirmed_at: batch.confirmed_at ?? null,
        explorer_url: batch.explorer_url ??
          (batch.block_hash
            ? `https://mempool.space/block/${batch.block_hash}`
            : batch.bitcoin_txid
              ? `https://mempool.space/tx/${batch.bitcoin_txid}`
              : null),
        ots_proof_id: batchProof?.id ?? null,
      };
    }
  }

  // The free public door names ML-DSA-65 for a row that carries one; this door
  // must not answer a different algorithm string for the same receipt.
  const mldsa = await verifyRecordMlDsa65(e);
  return json({
    verified: true, found: true,
    commit_id: e.commit_id, predicate_id: e.predicate_id, phase: e.phase, status: e.status,
    merkle_root: e.merkle_root, ed25519_signature: e.ed25519_signature,
    signed_payload: e.merkle_leaf_hash ? `sha256:${e.merkle_leaf_hash}` : null,
    post_quantum: !!e.pq_signature,
    pq_signature: e.pq_signature ?? null,
    pq_public_key: e.pq_public_key ?? null,
    pq_algorithm: e.pq_algorithm ?? null,
    mldsa65_signature: e.mldsa65_signature ?? null,
    mldsa65_verified: mldsa.verified,
    mldsa65_error: mldsa.error,
    mldsa65_public_key: mldsa.public_key,
    mldsa65_key_source: mldsa.key_source,
    mldsa65_algorithm: mldsa.present ? MLDSA65_ALGORITHM : null,
    mldsa65_standard: mldsa.present ? MLDSA65_STANDARD : null,
    algorithm: [
      "SHA-256",
      "Ed25519",
      ...(mldsa.present ? ["ML-DSA-65"] : []),
      ...(e.pq_signature ? ["LMS-W4-SHA256"] : []),
    ].join(" + "),
    timestamp_anchor: timestampAnchor,
    created_at: e.created_at, queried_hash: clean,
    queried_at: new Date().toISOString(),
    engine: "APEX PSI v1",
  });
}

/** Current institutional LMS state (public, unauthenticated). */
async function pqState(supabase: any) {
  const { count } = await supabase
    .from("gallows_ledger")
    .select("id", { count: "exact", head: true })
    .not("pq_signature", "is", null);
  const used = count ?? 0;
  return {
    algorithm: LMS_ALGORITHM,
    standard: LMS_STANDARD,
    public_key: await lmsInstitutionalPublicKey(used),
    tree_height: 5,
    one_time_keys_per_epoch: LMS_LEAVES,
    epoch: Math.floor(used / LMS_LEAVES),
    signatures_used_in_epoch: used % LMS_LEAVES,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const url = new URL(req.url);
  // strip /functions/v1/psi-api prefix
  const path = url.pathname.replace(/^.*\/psi-api/, "") || "/";
  if (path === "" || path === "/") return json({
    engine: "APEX PSI Unified API v1",
    endpoints: {
      "POST /v1/notarize": "Notarize a decision (scope: notarize:write)",
      "GET /v1/verify/:hash": "Verify a hash (scope: verify:read)",
      "GET /v1/verify?hash=…": "Verify a hash (query)",
      "GET /v1/health": "Liveness probe",
      "GET /v1/pq-public-key": "Post-quantum LMS-W4-SHA256 public key (no auth)",
    },
    auth: "Authorization: Bearer apex_sk_…  OR  apex_ntry_…",
    docs: "https://ai-governance-standard.com/api",
  });

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  if (path === "/v1/health") {
    let pq: any = null;
    try { pq = await pqState(supabase); } catch { /* liveness must not fail */ }
    return json({ ok: true, ts: new Date().toISOString(), post_quantum: pq });
  }

  if (path === "/v1/pq-public-key") {
    try { return json(await pqState(supabase)); }
    catch (e: any) { return json({ error: "pq_state_failed", detail: e?.message }, 500); }
  }

  // KEYLESS READ — /v1/verify
  //
  // Verification is a pure read: it adds nothing to the ledger and costs one
  // indexed lookup. The estate's standing promise is "verification free
  // forever — no account, no key, no subscription" (see the frozen core spec
  // and the /challenge + /license pages). Requiring a scoped key here made
  // that promise false on our own documented API, and it was recorded in the
  // empire ledger as a live defect. The METERED surface is /v1/notarize (the
  // write path) — reads are never metered, because a metered read is a tax on
  // people checking our work, which is the opposite of the doctrine.
  if (path.startsWith("/v1/verify") && req.method === "GET") {
    const m = path.match(/^\/v1\/verify\/([A-Za-z0-9:._-]+)$/);
    const target = m ? m[1] : url.searchParams.get("hash");
    return await handleVerify(target, supabase, { ok: true, scopes: ["verify:read"] });
  }

  // Everything else — the write path — is metered and requires a key.
  const auth = await authenticate(req, supabase);
  if (!auth.ok) return json({ error: auth.error }, 401);

  try {
    if (path === "/v1/notarize" && req.method === "POST") {
      return await handleNotarize(req, supabase, auth);
    }
    return json({ error: "not_found", path, method: req.method }, 404);
  } catch (e: any) {
    console.error("[psi-api]", e);
    return json({ error: "internal_error", detail: e?.message }, 500);
  }
});
