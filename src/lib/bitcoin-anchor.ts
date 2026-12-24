export interface BitcoinAnchor {
  status?: string | null;
  bitcoin_txid?: string | null;
  block_hash?: string | null;
  bitcoin_block_height?: number | null;
  confirmations?: number | null;
  submitted_at?: string | null;
  created_at?: string | null;
  calendar_url?: string | null;
  explorer_url?: string | null;
}

export type AnchorPhase = "CONFIRMED" | "SUBMITTED" | "NOT_ANCHORED";

export function anchorPhase(anchor?: BitcoinAnchor | null): AnchorPhase {
  if (!anchor) return "NOT_ANCHORED";
  if (anchor.status === "confirmed" && (anchor.bitcoin_block_height ?? 0) > 0 &&
      (anchor.block_hash || anchor.bitcoin_txid)) return "CONFIRMED";
  if (anchor.bitcoin_txid || anchor.submitted_at ||
      (anchor.calendar_url && anchor.created_at && ["pending", "submitted"].includes(anchor.status ?? ""))) {
    return "SUBMITTED";
  }
  return "NOT_ANCHORED";
}

export function anchorExplorerUrl(anchor?: BitcoinAnchor | null): string | null {
  if (anchor?.block_hash) return `https://mempool.space/block/${anchor.block_hash}`;
  if (anchor?.bitcoin_txid) return `https://mempool.space/tx/${anchor.bitcoin_txid}`;
  return null;
}