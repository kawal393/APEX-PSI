# APEX PSI — Agent Action Receipt (AAR) Format v1

**Status:** CLAIM ARTEFACT — prepared 20 Dec 2026 at Master's order ("अगर वो कुर्सी सच में खाली है तो अभी के अभी उसे क्लेम कर लो"). Push to `kawal393/APEX-PSI` executes on the vacancy verdict.

## What this is

The public proof-of-action record for AI agents. An Agent Action Receipt is a sealed APEX PSI record of a single agent action, created at the moment of action, that any third party can verify without trusting the agent, its deployer, or APEX.

A receipt states a record, never a verdict: it proves that this instruction, this action and this output existed in this state, under this declared context, at or before this time, sealed by this key holder. It does not prove the action was right, lawful, or wise.

## The receipt (canonical fields)

| Field | Meaning |
|---|---|
| `aar_version` | `1` |
| `agent_id` | The acting agent's declared identifier (any scheme: DID, ERC-8004 id, platform id, key fingerprint) |
| `sponsor_id` | The accountable deployer/sponsor identifier, where declared |
| `instruction_hash` | SHA-256 of the canonicalised instruction given to the agent |
| `context` | Declared context: task id, session id, mandate reference (e.g. an AP2 mandate id) where applicable |
| `action` | Declared action type and target (tool name, endpoint, counterparty agent_id) |
| `action_payload_hash` | SHA-256 of the canonicalised action payload |
| `output_hash` | SHA-256 of the canonicalised output produced |
| `prev_receipt` | Hash of the agent's previous receipt (per-agent hash chain; gaps are visible) |
| `timestamp` | Issuance time; ordering is proven by the chain and the anchor, not by the clock alone |
| `seal` | APEX PSI seal: SHA-256 over the RFC 8785 canonical record; Ed25519 + ML-DSA-65 signatures; Merkle inclusion (RFC 6962) in the public ledger; Bitcoin anchor of the ledger root |

## The bilateral form (transit seals)

Where one agent acts on another, both sides may seal: the actor's receipt and the counterparty's counter-receipt carry each other's hash. The pair is the transit seal — the record of the exchange itself, held by neither side alone.

## The Harm Ledger form

A harmed party may seal an incident claim referencing the receipt (or the absence of one). Claims are records like any other: sealed at the moment they are made, unalterable, unbackdatable. The ledger holds deployer records and harm claims side by side; it judges neither.

## Verification

Free forever, by anyone, without an account: recompute the hashes, check the signatures, check Merkle inclusion, check the Bitcoin anchor. Verification is the root and is never charged. The toll, where one exists, sits on issuance-side services — never on verification.

## Lineage

APEX PSI — Proof of Stateful Integrity. Lead line: APEX PSI Universal Verification Protocol.
Form named by the house as Mountain Five: the Harm Ledger (14 Dec 2026).
