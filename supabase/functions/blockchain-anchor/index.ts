// ═══════════════════════════════════════════════════════════════════════
// APEX PSI — Bitcoin Anchor Layer (REAL, no simulation)
//
// Aggregates unanchored Merkle roots from gallows_ledger into one anchor
// digest, submits that digest to the OpenTimestamps calendars, stores the
// returned .ots proof, and records the anchor as `pending`.
//
// An anchor becomes `confirmed` ONLY when a real Bitcoin block is found for
// it via mempool.space / blockstream.info. No fabricated txids, no fake block
// numbers, no synthetic gas values, no "confirmed" on submission.
// ═══════════════════════════════════════════════════════════════════════

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "npm:zod@4";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { detachedSubmission } from "./submission.ts";
import { isInternalCall, resolveCaller } from "../_shared/caller.ts";
import {
  submitDigestToCalendars,
  getBitcoinTip,
  getTransactionStatus,
  base64ToBytes,
  bytesToBase64,
  sha256Hex,
  proofCoversDigest,
  verifyBitcoinAttestation,
  OTS_CALENDARS,
  buildDetachedProof,
  upgradeTimestamp,
} from "../_shared/ots.ts";


function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  try {
    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    const action: string = body.action ?? new URL(req.url).searchParams.get("action") ?? "history";

    // Writing anchors contacts external calendars and inserts rows: internal jobs or admins only.
    if (["anchor", "anchor-commit", "anchor-digest", "refresh"].includes(action) && !isInternalCall(req)) {
      const caller = await resolveCaller(req, supabase);
      if (!caller.isAdmin) return json({ error: "Anchoring is run by the scheduled job; read history or verify instead." }, 403);
    }

    // Explicit internal repair: store a fresh digest-bound proof before removing its predecessor.
    if (action === "anchor-digest") {
      const parsed = z.object({
        digest: z.string().regex(/^[a-f0-9]{64}$/),
        replace_proof_id: z.string().uuid().optional(),
      }).safeParse(body);
      if (!parsed.success) return json({ error: parsed.error.flatten() }, 400);
      const { digest, replace_proof_id } = parsed.data;
      if (replace_proof_id) {
        const { data: old, error } = await supabase.from("ots_proofs")
          .select("id,target_hash,status").eq("id", replace_proof_id).single();
        if (error || !old || old.target_hash !== digest || !["pending", "submitted"].includes(old.status))
          return json({ error: "Replacement must identify a pending proof for this exact digest" }, 400);
      }
      const ots = await submitDigestToCalendars(digest);
      if (!ots.ok) return json({ error: "OpenTimestamps calendar submission failed", details: ots.error }, 502);
      const { data: proof, error } = await supabase.from("ots_proofs").insert({
        commit_id: `anchor:${digest.slice(0,16)}`, target_hash: digest,
        ots_base64: detachedSubmission(digest, ots.ots_base64!),
        calendar_url: ots.calendar_url!, status: "pending",
      }).select("id,status,calendar_url").single();
      if (error) throw new Error(`Failed to store .ots proof: ${error.message}`);
      if (replace_proof_id) {
        const { error: removeError } = await supabase.from("ots_proofs").delete()
          .eq("id", replace_proof_id).eq("target_hash", digest).in("status", ["pending", "submitted"]);
        if (removeError) return json({ error: removeError.message, ots_proof_id: proof.id, status: "pending" }, 500);
      }
      return json({ success: true, target_hash: digest, ots_proof_id: proof.id,
        replaced_proof_id: replace_proof_id ?? null, ots_bytes: ots.ots_bytes_length,
        calendar_url: ots.calendar_url, status: "pending" });
    }

    // ── ANCHOR ─────────────────────────────────────────────────────────
    if (action === "anchor") {
      // Coverage before recency. A batch built from the newest 100 roots
      // alone can skip a root forever once it falls out of that window —
      // the 20 December lock receipts sat outside every batch that way,
      // because no batch ran after they were sealed and each run only
      // ever looked at the newest 100. So: exclude every root already
      // retained in an anchor record and every root carrying its own
      // per-commit proof, then take the newest 100 roots still uncovered,
      // scanning back until the batch is full or the ledger is exhausted.
      const { data: priorAnchors } = await supabase
        .from("anchor_records")
        .select("merkle_roots")
        .order("created_at", { ascending: false })
        .limit(200);
      const covered = new Set<string>();
      for (const a of priorAnchors ?? []) {
        for (const r of (a as { merkle_roots?: string[] }).merkle_roots ?? []) covered.add(r);
      }
      const { data: ownProofs } = await supabase
        .from("ots_proofs")
        .select("target_hash")
        .not("commit_id", "like", "anchor:%")
        .limit(1000);
      for (const p of ownProofs ?? []) covered.add((p as { target_hash: string }).target_hash);

      type LedgerEntry = { id: string; merkle_root: string; commit_id: string; created_at: string };
      const entries: LedgerEntry[] = [];
      const seen = new Set<string>();
      for (let page = 0; page < 10 && entries.length < 100; page++) {
        const { data: rows } = await supabase
          .from("gallows_ledger")
          .select("id, merkle_root, commit_id, created_at")
          .not("merkle_root", "is", null)
          .order("created_at", { ascending: false })
          .range(page * 500, page * 500 + 499);
        if (!rows || rows.length === 0) break;
        for (const row of rows as LedgerEntry[]) {
          if (entries.length >= 100) break;
          if (covered.has(row.merkle_root) || seen.has(row.merkle_root)) continue;
          seen.add(row.merkle_root);
          entries.push(row);
        }
        if (rows.length < 500) break;
      }

      if (entries.length === 0) {
        return json({ message: "No unanchored ledger entries with a Merkle root", anchored: 0 });
      }

      const merkleRoots = entries.map((e: Record<string, string>) => e.merkle_root).filter(Boolean);
      // Deterministic aggregation digest over the sorted roots.
      const anchorHash = await sha256Hex(merkleRoots.slice().sort().join("|"));

      // Real submission to the OpenTimestamps Bitcoin calendars.
      const ots = await submitDigestToCalendars(anchorHash);
      if (!ots.ok) {
        return json(
          {
            error: "OpenTimestamps calendar submission failed — no anchor was recorded",
            details: ots.error,
          },
          502,
        );
      }

      // Real chain tip at submission time (context only, never used as a proof).
      let tipHeight: number | null = null;
      try {
        tipHeight = (await getBitcoinTip()).height;
      } catch {
        tipHeight = null;
      }

      const { data: proofRow, error: proofErr } = await supabase
        .from("ots_proofs")
        .insert({
          commit_id: `anchor:${anchorHash.slice(0, 16)}`,
          target_hash: anchorHash,
          ots_base64: detachedSubmission(anchorHash, ots.ots_base64!),
          calendar_url: ots.calendar_url!,
          status: "pending",
        })
        .select()
        .single();
      if (proofErr) throw new Error(`Failed to store .ots proof: ${proofErr.message}`);

      const { data: anchorRow, error: anchorErr } = await supabase
        .from("anchor_records")
        .insert({
          anchor_hash: anchorHash,
          entries_count: entries.length,
          merkle_roots: merkleRoots,
          chain: "bitcoin",
          status: "pending",
        })
        .select()
        .single();
      if (anchorErr) throw new Error(`Failed to store anchor record: ${anchorErr.message}`);

      return json({
        success: true,
        anchor: anchorRow,
        target_hash: anchorHash,
        ots_proof_id: proofRow.id,
        ots_bytes: ots.ots_bytes_length,
        calendar_url: ots.calendar_url,
        chain_tip_at_submission: tipHeight,
        status: "pending",
        note:
          "Submitted to the OpenTimestamps Bitcoin calendars. This anchor stays pending until a real Bitcoin block includes it — typically within a few hours. Call action=refresh to upgrade it.",
        engine: "APEX PSI Bitcoin Anchor v2.0",
      });
    }

    // ── ANCHOR-COMMIT: timestamp one ledger entry's own Merkle root ──────
    // The batch anchor above aggregates roots, so an individual receipt can't
    // resolve to it. This gives a single commit its own real .ots proof, keyed
    // on its merkle_root so verify-hash can find it.
    if (action === "anchor-commit") {
      const commitId: string = body.commit_id ?? new URL(req.url).searchParams.get("commit_id") ?? "";
      if (!commitId) return json({ error: "commit_id is required" }, 400);

      const { data: entry } = await supabase
        .from("gallows_ledger")
        .select("commit_id, merkle_root")
        .eq("commit_id", commitId)
        .maybeSingle();

      if (!entry) return json({ error: "Commit not found in the ledger" }, 404);
      if (!entry.merkle_root) return json({ error: "Commit has no Merkle root to anchor" }, 400);

      const target = String(entry.merkle_root).replace(/^sha256:/, "");

      const { data: existing } = await supabase
        .from("ots_proofs")
        .select("id, status, calendar_url, bitcoin_block_height, bitcoin_txid")
        .eq("target_hash", target)
        .maybeSingle();
      if (existing) {
        return json({ success: true, already_anchored: true, proof: existing });
      }

      const ots = await submitDigestToCalendars(target);
      if (!ots.ok) {
        return json({ error: "OpenTimestamps calendar submission failed", details: ots.error }, 502);
      }

      const { data: proofRow, error: proofErr } = await supabase
        .from("ots_proofs")
        .insert({
          commit_id: entry.commit_id,
          target_hash: target,
          ots_base64: detachedSubmission(target, ots.ots_base64!),
          calendar_url: ots.calendar_url!,
          status: "pending",
        })
        .select("id, status, calendar_url")
        .single();
      if (proofErr) throw new Error(`Failed to store .ots proof: ${proofErr.message}`);

      return json({
        success: true,
        commit_id: entry.commit_id,
        target_hash: target,
        ots_proof_id: proofRow.id,
        ots_bytes: ots.ots_bytes_length,
        calendar_url: ots.calendar_url,
        status: "pending",
        note:
          "Accepted by the OpenTimestamps Bitcoin calendars. It stays pending until a real Bitcoin block includes it.",
      });
    }



    // ── REFRESH: pending → confirmed only on a real block ──────────────
    if (action === "refresh") {
      // Chain tip, for confirmation counts on the proofs confirmed below.
      let tipHeight: number | null = null;
      try {
        tipHeight = (await getBitcoinTip()).height;
      } catch {
        tipHeight = null;
      }

      const { data: pending } = await supabase
        .from("anchor_records")
        .select("*")
        .eq("status", "pending")
        .limit(50);

      const updated: unknown[] = [];
      let unbound = 0;
      for (const anchor of pending ?? []) {
        const { data: proof } = await supabase
          .from("ots_proofs")
          .select("*")
          .eq("target_hash", anchor.anchor_hash)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!proof) continue;

        // Upgrade the STORED proof at its own calendar — never re-submit a digest.
        const storedBytes = base64ToBytes(proof.ots_base64);
        const calendar = proof.calendar_url ?? OTS_CALENDARS[0];
        const upgraded = await upgradeTimestamp(calendar, storedBytes, anchor.anchor_hash);
        const bytes = upgraded.ok ? upgraded.bytes! : storedBytes;

        if (upgraded.ok) {
          try {
            const detached = buildDetachedProof(anchor.anchor_hash, upgraded.bytes!);
            if (detached !== proof.ots_base64) {
              await supabase.from("ots_proofs").update({ ots_base64: detached }).eq("id", proof.id);
            }
          } catch (_e) {
            // Malformed digest — leave the stored proof untouched.
          }
        }

        // A proof that does not carry the digest it is filed under is not
        // evidence for that digest. It can never be confirmed.
        if (!proofCoversDigest(bytes, anchor.anchor_hash)) {
          unbound++;
          continue;
        }

        // The attestation names a block, never a transaction. Confirm it
        // the OTS way: the message the proof computes at the attestation
        // node must equal that block's merkle root, checked against the
        // chain itself. bitcoin_txid stays null — none exists to record.
        const check = await verifyBitcoinAttestation(bytes, anchor.anchor_hash);
        if (!check.confirmed || check.height === undefined) continue; // still pending

        await supabase
          .from("anchor_records")
          .update({
            status: "confirmed",
            block_height: check.height,
            block_hash: check.block_hash ?? null,
            explorer_url: `https://mempool.space/block/${check.block_hash}`,
            confirmed_at: new Date().toISOString(),
          })
          .eq("id", anchor.id);

        await supabase
          .from("ots_proofs")
          .update({
            status: "confirmed",
            bitcoin_block_height: check.height,
            block_hash: check.block_hash ?? null,
            confirmations: tipHeight !== null ? Math.max(1, tipHeight - check.height + 1) : 1,
          })
          .eq("id", proof.id);

        updated.push({
          anchor_hash: anchor.anchor_hash,
          block_height: check.height,
          block_hash: check.block_hash,
        });
      }

      // ── Standalone proofs: rows with no anchor_records entry ─────────
      // A specification fingerprint is anchored on its own, so it has an
      // ots_proofs row and no aggregate anchor row. Those rows are refreshed
      // here too, or they can never leave `pending`.
      const { data: standalone } = await supabase
        .from("ots_proofs")
        .select("id, commit_id, target_hash, ots_base64, calendar_url")
        .in("status", ["pending", "submitted"])
        .is("bitcoin_txid", null)
        .limit(100);

      const refreshed: unknown[] = [];
      for (const proof of standalone ?? []) {
        let storedBytes: Uint8Array;
        try {
          storedBytes = base64ToBytes(proof.ots_base64 as string);
        } catch {
          continue;
        }

        const calendar = proof.calendar_url ?? OTS_CALENDARS[0];
        const upgraded = await upgradeTimestamp(calendar, storedBytes, proof.target_hash);
        const bytes = upgraded.ok && upgraded.bytes ? upgraded.bytes : storedBytes;

        if (!proofCoversDigest(bytes, proof.target_hash as string)) {
          unbound++;
          continue;
        }

        const check = await verifyBitcoinAttestation(bytes, proof.target_hash as string);
        if (!check.confirmed || check.height === undefined) continue;

        await supabase
          .from("ots_proofs")
          .update({
            status: "confirmed",
            bitcoin_block_height: check.height,
            block_hash: check.block_hash ?? null,
            confirmations: tipHeight !== null ? Math.max(1, tipHeight - check.height + 1) : 1,
            last_polled_at: new Date().toISOString(),
            ots_base64: bytesToBase64(bytes),
          })
          .eq("id", proof.id);

        refreshed.push({
          commit_id: proof.commit_id,
          block_height: check.height,
          block_hash: check.block_hash,
        });
      }

      return json({
        success: true,
        checked: pending?.length ?? 0,
        confirmed: updated.length + refreshed.length,
        proof_does_not_cover_digest: unbound,
        confirmations: updated,
        refreshed,
      });
    }

    // ── HISTORY (real records only) ────────────────────────────────────
    if (action === "history") {
      const { data: anchors } = await supabase
        .from("anchor_records")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);

      return json({
        anchors: anchors ?? [],
        confirmed: (anchors ?? []).filter((a: Record<string, string>) => a.status === "confirmed").length,
        pending: (anchors ?? []).filter((a: Record<string, string>) => a.status === "pending").length,
        simulation: false,
      });
    }

    // ── VERIFY a specific txid against the real chain ──────────────────
    if (action === "verify") {
      const txid: string | undefined = body.txid ?? body.tx_id;
      if (!txid) return json({ error: "txid required" }, 400);

      const { data: anchor } = await supabase
        .from("anchor_records")
        .select("*")
        .eq("bitcoin_txid", txid)
        .maybeSingle();

      const chain = await getTransactionStatus(txid);

      return json({
        verified: chain.confirmed && !!anchor,
        on_chain: chain,
        anchor: anchor ?? null,
        message: !anchor
          ? "No APEX anchor references this transaction"
          : chain.confirmed
            ? "Anchor confirmed on the Bitcoin blockchain"
            : "Transaction seen but not yet confirmed in a block",
      });
    }

    return json({ error: "Unknown action. Use anchor | anchor-digest | anchor-commit | refresh | history | verify" }, 400);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[blockchain-anchor]", msg);
    return json({ error: msg }, 500);
  }
});
