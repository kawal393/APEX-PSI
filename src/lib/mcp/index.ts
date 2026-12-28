import { defineMcp } from "@lovable.dev/mcp-js";
import sealTool from "./tools/seal";
import verifyHashTool from "./tools/verify-hash";
import anchorStatusTool from "./tools/anchor-status";
import listAttestationsTool from "./tools/list-attestations";
import ledgerStatsTool from "./tools/ledger-stats";
import protocolInfoTool from "./tools/protocol-info";

// No server-level `auth` here, deliberately. In @lovable.dev/mcp-js the OAuth
// setting is all-or-nothing: with it configured, every request — initialize
// and tools/list included — is refused 401 before any tool runs, so no agent
// can even discover this door without an account. Without it the transport
// stays open and each tool gates itself: the five read tools answer anyone
// (the ledger they read is public), and `seal`, the one write, keeps its own
// sign-in check in its handler. The door asks for nothing; the personal layer
// lives in the tool that needs it.
export default defineMcp({
  name: "apex-psi",
  title: "APEX PSI",
  version: "0.2.0",
  instructions:
    "Tools for APEX PSI, the cryptographic open-standard evidence protocol for AI governance. `verify_hash`, `anchor_status`, `list_attestations`, `ledger_stats` and `protocol_info` are public and answer without an account: use `verify_hash` to re-check a SHA-256 hash against the evidence ledger, `anchor_status` to read whether a receipt's Merkle root is committed to Bitcoin, `list_attestations` to browse recent attestations, `ledger_stats` for an integrity snapshot, and `protocol_info` for the protocol reference (canonicalization, signature suites, IETF drafts, anchoring). `seal` mints a post-quantum receipt for an action — the write half of the trust handshake — and requires a signed-in caller, so on this public door it refuses; sealing under your own identity happens through the authenticated surfaces.",
  tools: [sealTool, verifyHashTool, anchorStatusTool, listAttestationsTool, ledgerStatsTool, protocolInfoTool],
});
