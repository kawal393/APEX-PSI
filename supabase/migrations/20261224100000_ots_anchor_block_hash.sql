-- OTS anchor write-back fix (24 Dec 2026): a genuine OpenTimestamps Bitcoin
-- attestation names a block, not a transaction, so confirmation now records
-- the attested block's hash — the value the attested message was checked
-- against — and verify links the block itself. bitcoin_txid stays null for
-- OTS-attested anchors; it is never fabricated.
ALTER TABLE public.anchor_records ADD COLUMN IF NOT EXISTS block_hash TEXT;
ALTER TABLE public.ots_proofs ADD COLUMN IF NOT EXISTS block_hash TEXT;
