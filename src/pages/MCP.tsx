import { useTranslation } from "react-i18next";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, ExternalLink, Terminal } from "lucide-react";
import {
  HOSTED_COUNT,
  HOSTED_OPEN_COUNT,
  HOSTED_OPEN_PATH,
  HOSTED_OPEN_TOOLS,
  HOSTED_PATH,
  HOSTED_TOOLS,
  LOCAL_COMMAND,
  LOCAL_COUNT,
  LOCAL_TOOLS,
  SURFACE_SENTENCE,
} from "@/lib/mcp-surfaces";

// The hosted doors' addresses are the project's Supabase host, built exactly the way ConnectAI builds them.
// The site's own domain answers that path with the SPA shell, so printing
// www.ai-governance-standard.com/functions/v1/mcp here would hand an agent an HTML page and a
// confusing parse error instead of the JSON-RPC endpoint.
const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID || "qhtntebpcribjiwrdtdd";
const HOSTED_URL = `https://${projectRef}.supabase.co${HOSTED_PATH}`;
const HOSTED_OPEN_URL = `https://${projectRef}.supabase.co${HOSTED_OPEN_PATH}`;

const INSTALL = LOCAL_COMMAND;
const CLAUDE_CODE = "claude mcp add apex-psi -- npx -y apex-psi-mcp";
const MCPRUSH_URL = "https://mcprush.com/kawal393/apex-psi-mcp";
const CONFIG = `{
  "mcpServers": {
    "apex-psi": {
      "command": "npx",
      "args": ["-y", "apex-psi-mcp"]
    }
  }
}`;


// Per-client copy-paste configs. Same package, same five stdio tools, each client's own config shape.
const CLIENT_SNIPPETS: { client: string; where: string; code: string }[] = [
  { client: "VS Code (Copilot agent mode)", where: ".vscode/mcp.json", code: `{
  "servers": {
    "apex-psi": { "type": "stdio", "command": "npx", "args": ["-y", "apex-psi-mcp"] }
  }
}` },
  { client: "Windsurf", where: "~/.codeium/windsurf/mcp_config.json", code: CONFIG },
  { client: "Zed", where: "settings.json", code: `{
  "context_servers": {
    "apex-psi": { "command": "npx", "args": ["-y", "apex-psi-mcp"] }
  }
}` },
  { client: "LangChain / LangGraph (Python)", where: "pip install langchain-mcp-adapters", code: `from langchain_mcp_adapters.client import MultiServerMCPClient

client = MultiServerMCPClient({
    "apex-psi": {"command": "npx", "args": ["-y", "apex-psi-mcp"], "transport": "stdio"}
})
tools = await client.get_tools()  # seal, verify, anchor, cite, verify_chain` },
  { client: "Hugging Face smolagents", where: "pip install 'smolagents[mcp]'", code: `from mcp import StdioServerParameters
from smolagents import ToolCollection, CodeAgent, InferenceClientModel

params = StdioServerParameters(command="npx", args=["-y", "apex-psi-mcp"])
with ToolCollection.from_mcp(params, trust_remote_code=True) as tc:
    agent = CodeAgent(tools=[*tc.tools], model=InferenceClientModel())
    agent.run("Seal this decision and return the receipt")` },
  { client: "OpenAI Agents SDK", where: "pip install openai-agents", code: `from agents import Agent
from agents.mcp import MCPServerStdio

async with MCPServerStdio(params={"command": "npx", "args": ["-y", "apex-psi-mcp"]}) as apex:
    agent = Agent(name="ops", mcp_servers=[apex])` },
];

const Code = ({ children }: { children: React.ReactNode }) => (
  <pre className="bg-muted/80 border border-border rounded p-4 overflow-x-auto text-xs font-mono text-foreground leading-relaxed">
    <code>{children}</code>
  </pre>
);

// The gate. The five tools are available to an agent, but nothing in MCP makes an agent
// call them, so an agent that never calls `seal` leaves no gap in the ledger — the ledger
// stays complete and says nothing about that action. The gate is the only version of this
// that is mechanical rather than advisory: it seals first and acts second, inside the
// process that performs the side effect, so the action cannot happen without a receipt.
const GATE_JS = `import { createGate, createNotarySealer } from "apex-psi-mcp/gate";

const gate = createGate({ sealer: createNotarySealer(), label: "payments-bot" });

const { value, receipt } = await gate.run(
  () => payments.transfer({ amount: 500, to: "acct-42" }),
  { tool: "transfer", amount: 500, to: "acct-42" },
);`;

const GATE_PY = `from apex_psi import ExecutionGate, NotarySealer

gate = ExecutionGate(sealer=NotarySealer(label="payments-bot"))

result = gate.run(payments.transfer, amount=500, to="acct-42")
print(result.value, result.receipt["decision_hash"])`;

// Tool names and descriptions live in one module, src/lib/mcp-surfaces.ts, because APEX PSI
// ships TWO MCP servers and this page used to print them as if they were one: it advertised
// verify_hash / anchor_status / list_attestations / ledger_stats / protocol_info beside the
// npm install command, and those five are the hosted connector's names, not the package's.
// An agent that installed `apex-psi-mcp` and called them got "unknown tool" — and a directory
// scraped this page and published the same mix, with our version number attached to the wrong
// door. The guard scripts/tool-name-check.mjs now fails the build on a mix.
const LOCAL_LINKS: Record<string, { label: string; to: string }> = {
  seal: { label: "Read the protocol", to: "/protocol" },
  verify: { label: "Open verifier", to: "/verify" },
  anchor: { label: "Ledger explorer", to: "/explorer" },
  cite: { label: "Look a record up", to: "/verify" },
  verify_chain: { label: "Ledger explorer", to: "/explorer" },
};

const HOSTED_LINKS: Record<string, { label: string; to: string }> = {
  seal: { label: "Read the protocol", to: "/protocol" },
  verify_hash: { label: "Open verifier", to: "/verify" },
  anchor_status: { label: "Ledger explorer", to: "/explorer" },
  list_attestations: { label: "Ledger explorer", to: "/explorer" },
  ledger_stats: { label: "Ledger explorer", to: "/explorer" },
  protocol_info: { label: "Read the protocol", to: "/protocol" },
};

// Both counts are derived from the measured lists, never typed. The hand-typed "6" that used
// to sit here is what a third-party directory copied onto a listing we now manage.
// These two mcprush tiles are fields their own badge publishes (aria-label, measured 11 Nov
// 2026); they replaced a numeric score the badge has never carried. mcprush-claim-check
// re-reads the badge and goes red if the tiles drift.
const SIGNALS = [
  { value: "A", label: "mcprush security grade · 11 Nov 2026" },
  { value: "14", label: "clients mcprush lists it works with" },
  { value: String(LOCAL_COUNT), label: "Tools in the npm package · no account" },
  { value: String(HOSTED_COUNT), label: "Tools on the hosted connector · sign-in" },
];

const DEEPER = [
  { label: "Full REST API docs", to: "/api" },
  { label: "Read the protocol", to: "/protocol" },
  { label: "Generate scoped API keys", to: "/dashboard" },
  { label: "Try to break APEX PSI", to: "/challenge" },
];

const MCP = () => {
  const { t } = useTranslation();
  return (
  <div className="min-h-screen bg-background text-foreground">
    <Helmet>
      <title>Apex PSI MCP Server — Model Context Protocol integration — Apex PSI — Universal Verification Protocol</title>
      <meta
        name="description"
        content="Three APEX PSI MCP doors, one ledger: the npm package (stdio, 5 tools, no account), the public hosted door (streamable-http, 5 tools, no account) and the signed-in hosted connector (streamable-http, 6 tools, OAuth sign-in). Published on npm and the official MCP Registry."
      />
    </Helmet>
    <Navbar />

    <main className="pt-24 pb-24 max-w-5xl mx-auto px-4">
      <header className="mb-14 border-b border-border pb-10">
        <div className="flex items-center gap-2 mb-3 text-xs uppercase tracking-widest text-primary font-mono">
          <Terminal className="w-4 h-4" /> APEX PSI · MCP
        </div>
        <h1 className="text-4xl md:text-6xl font-black tracking-tight mb-4">
          <span className="text-chrome-gradient">Cryptographic evidence</span>{" "}
          <span className="text-gold-gradient">for every AI agent.</span>
        </h1>
        <p className="text-lg text-muted-foreground max-w-3xl mb-6">
          {t("mcp.description", "Connect an MCP-compatible agent to create receipts, look up hashes, and read anchoring status. The npm client and the hosted MCP server are separate integrations; publication does not imply endorsement by MCP or the IETF.")}
        </p>
        <div className="flex flex-wrap gap-3 mb-6">
          <a
            href="https://www.npmjs.com/package/apex-psi-mcp"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-5 py-3 rounded font-semibold"
          >
            Install via npm <ExternalLink className="w-4 h-4" />
          </a>
          <a
            href="https://modelcontextprotocol.io/registry?search=apex-psi-mcp"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 border border-border px-5 py-3 rounded font-semibold"
          >
            Registry listing <ExternalLink className="w-4 h-4" />
          </a>
          <a
            href={MCPRUSH_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 border border-gold/50 text-gold px-5 py-3 rounded font-semibold"
          >
            mcprush · security A <ExternalLink className="w-4 h-4" />
          </a>
        </div>
        <div className="flex flex-wrap gap-2 font-mono">
          {/* No version digit here on purpose: npm moves ahead of this page every patch, and a
              stale "v1.1.1" on our own site is how a directory ended up printing one. */}
          <Badge variant="outline">apex-psi-mcp · install from npm</Badge>
          <Badge variant="outline">io.github.kawal393/apex-psi-mcp — ACTIVE</Badge>
          <Badge variant="outline">Free tier: 20 seals/min · 100/day</Badge>
        </div>
      </header>

      <section className="mb-14">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-px bg-border border border-border rounded overflow-hidden">
          {SIGNALS.map((s) => (
            <div key={s.label} className="bg-background p-5">
              <div className="text-3xl md:text-4xl font-black tracking-tight text-gold-gradient">{s.value}</div>
              <div className="mt-2 text-[10px] font-mono uppercase tracking-[0.2em] text-muted-foreground">
                {s.label}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[11px] font-mono text-muted-foreground">
          What appears on these two tiles is{" "}
          <a href={MCPRUSH_URL} target="_blank" rel="noopener noreferrer" className="text-primary underline">
            mcprush
          </a>
          &apos;s own measurement of this published code — as at 11&nbsp;Nov&nbsp;2026 their badge
          reads security&nbsp;A, low access, no sign-in, 6&nbsp;tools, works with 14&nbsp;clients.
          We claimed and manage that listing, so read it as a third party&apos;s measurement of our
          public source — not as an endorsement, a partnership, or a rating APEX PSI gives anything.
          APEX PSI issues no scores; a seal proves a record was made, never that it is correct.
        </p>
      </section>

      <section className="mb-14">
        <h2 className="text-2xl font-bold mb-3">1 · Install — door 1, the npm package</h2>
        <p className="text-muted-foreground text-sm mb-3">
          stdio on your machine, {LOCAL_COUNT} tools, nothing to sign in to.
        </p>
        <Code>{INSTALL}</Code>
        <p className="text-muted-foreground text-sm mt-4 mb-3">Claude Code, one line:</p>
        <Code>{CLAUDE_CODE}</Code>
        <p className="text-muted-foreground text-sm mt-4 mb-3">
          Claude Desktop, Cursor, Windsurf or any MCP client config:
        </p>
        <Code>{CONFIG}</Code>
        <div className="mt-6 space-y-5">
          {CLIENT_SNIPPETS.map((c) => (
            <div key={c.client}>
              <p className="text-sm text-foreground font-bold mb-1">
                {c.client} <span className="font-mono text-xs text-muted-foreground">· {c.where}</span>
              </p>
              <Code>{c.code}</Code>
            </div>
          ))}
        </div>
        <p className="text-muted-foreground text-sm mt-4 mb-3">
          Door 2 is the public hosted door, for clients that speak streamable-http and will not
          sign in. Its address is this project&apos;s Supabase host plus{" "}
          <code className="text-primary">{HOSTED_OPEN_PATH}</code> — an anonymous call is
          answered, and the free allowance is 20 operations per minute, 100 per day:
        </p>
        <Code>{HOSTED_OPEN_URL}</Code>
        <p className="text-muted-foreground text-sm mt-4 mb-3">
          Door 3 is the signed-in connector, for clients that speak streamable-http and will do
          an OAuth sign-in. Its address is this project&apos;s Supabase host plus{" "}
          <code className="text-primary">{HOSTED_PATH}</code> — an anonymous call returns{" "}
          <code className="text-primary">401</code> with the OAuth metadata pointer, which is the
          protocol asking for a session:
        </p>
        <Code>{HOSTED_URL}</Code>
        <div className="mt-4 text-sm text-muted-foreground space-y-1">
          <p>
            Optional env vars: <code className="text-primary">APEX_API_BASE</code> (API override),{" "}
            <code className="text-primary">APEX_API_KEY</code> (secret, institutional access).
          </p>
          <p>
            Backend: the live APEX PSI ledger — the same notarize/verify system this site uses.
          </p>
          <p>
            Source:{" "}
            <a
              href="https://github.com/kawal393/apex-psi-mcp-server"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline inline-flex items-center gap-1"
            >
              github.com/kawal393/apex-psi-mcp-server <ExternalLink className="w-3 h-3" />
            </a>
          </p>
        </div>
      </section>

      <section className="mb-14">
        <h2 className="text-2xl font-bold mb-3">2 · Make the seal unavoidable — the execution gate</h2>
        <p className="text-muted-foreground text-sm mb-4 max-w-3xl">
          The tools below are available to your agent, but nothing in MCP makes an agent call
          them. An agent that never calls <code className="text-primary">seal</code> leaves no gap
          in the ledger — the ledger stays complete and says nothing about that action. If your
          agent can move money, send a request or write to a system, that gap is the whole
          problem.
        </p>
        <p className="text-muted-foreground text-sm mb-4 max-w-3xl">
          So the npm package also ships a gate. It seals first and acts second, inside the process
          that performs the side effect. If the seal fails, the action is never called.
        </p>
        <Code>{GATE_JS}</Code>
        <p className="text-muted-foreground text-sm mt-4 mb-3">
          The same gate in the Python runtime, for LangChain and CrewAI:
        </p>
        <Code>{GATE_PY}</Code>
        <ul className="mt-5 space-y-2 text-sm text-muted-foreground max-w-3xl list-disc pl-5">
          <li>
            It enforces the <span className="text-foreground">order</span>: the receipt exists
            before the action runs. A gate with no sealer configured refuses every action.
          </li>
          <li>
            It cannot reach a process that never routes its side effect through it, and it cannot
            attest what a model did inside a GPU. The receipt covers the action as you declared it
            and the order in which the two happened.
          </li>
          <li>
            <code className="text-primary">createLocalSealer()</code> seals into an in-process
            hash chain with no network and no account — a local permit, not a ledger receipt.{" "}
            <code className="text-primary">createNotarySealer()</code> returns a ledger receipt.
          </li>
          <li>
            For a payout, <code className="text-primary">requireReceipt()</code> refuses anything
            that is not a receipt carrying a hash — no receipt, no payout.
          </li>
        </ul>
      </section>

      <section className="mb-14">
        <h2 className="text-2xl font-bold mb-3">3 · The tools — three doors, one ledger</h2>
        <p className="text-sm text-muted-foreground mb-6 max-w-3xl">
          {SURFACE_SENTENCE} Both write to the same append-only ledger, so a record sealed through
          either door is verifiable through both.{" "}
          <span className="font-mono text-[11px]">
            A seal proves a record was made, never that it is true.
          </span>
        </p>

        <h3 className="text-xs font-mono uppercase tracking-[0.2em] text-gold mb-3">
          Door 1 · npm package — stdio, runs on your machine, no account ({LOCAL_COUNT} tools)
        </h3>
        <div className="grid md:grid-cols-2 gap-4 mb-10">
          {LOCAL_TOOLS.map((tool) => {
            const link = LOCAL_LINKS[tool.name] ?? { label: "Read the protocol", to: "/protocol" };
            return (
              <Card key={`local-${tool.name}`}>
                <CardContent className="p-5">
                  <div className="font-mono text-sm text-primary mb-2">
                    {tool.name}
                    {tool.write ? (
                      <span className="ml-2 text-[10px] uppercase tracking-widest text-gold">
                        writes
                      </span>
                    ) : null}
                  </div>
                  <p className="text-sm text-muted-foreground mb-4">{tool.desc}</p>
                  <Link
                    to={link.to}
                    className="text-sm font-semibold inline-flex items-center gap-1 hover:text-gold transition-colors"
                  >
                    {link.label} <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <h3 className="text-xs font-mono uppercase tracking-[0.2em] text-gold mb-3">
          Door 2 · public hosted door — streamable-http, no sign-in ({HOSTED_OPEN_COUNT} tools)
        </h3>
        <p className="text-sm text-muted-foreground mb-4 max-w-3xl">
          The same five tools as the npm package, answered by the hosted server — an anonymous
          call is answered, so a client or an index can list the tools without an account. Free
          allowance: 20 operations per minute, 100 per day.
        </p>
        <div className="grid md:grid-cols-2 gap-4 mb-10">
          {HOSTED_OPEN_TOOLS.map((tool) => {
            const link = LOCAL_LINKS[tool.name] ?? { label: "Read the protocol", to: "/protocol" };
            return (
              <Card key={`hosted-open-${tool.name}`}>
                <CardContent className="p-5">
                  <div className="font-mono text-sm text-primary mb-2">
                    {tool.name}
                    {tool.write ? (
                      <span className="ml-2 text-[10px] uppercase tracking-widest text-gold">
                        writes
                      </span>
                    ) : null}
                  </div>
                  <p className="text-sm text-muted-foreground mb-4">{tool.desc}</p>
                  <Link
                    to={link.to}
                    className="text-sm font-semibold inline-flex items-center gap-1 hover:text-gold transition-colors"
                  >
                    {link.label} <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <h3 className="text-xs font-mono uppercase tracking-[0.2em] text-gold mb-3">
          Door 3 · signed-in connector — streamable-http, OAuth sign-in ({HOSTED_COUNT} tools)
        </h3>
        <p className="text-sm text-muted-foreground mb-4 max-w-3xl">
          The hosted server is a separate integration from the npm package and it keeps its own
          tool names. An unauthenticated caller gets{" "}
          <code className="text-primary">HTTP 401</code> with a{" "}
          <code className="text-primary">WWW-Authenticate</code> pointer to its OAuth metadata —
          that is the Model Context Protocol asking you to sign in, not a missing door. It is the
          same project Supabase serves, so the records are identical.
        </p>
        <div className="grid md:grid-cols-2 gap-4">
          {HOSTED_TOOLS.map((tool) => {
            const link = HOSTED_LINKS[tool.name] ?? { label: "Read the protocol", to: "/protocol" };
            return (
              <Card key={`hosted-${tool.name}`}>
                <CardContent className="p-5">
                  <div className="font-mono text-sm text-primary mb-2">
                    {tool.name}
                    {tool.write ? (
                      <span className="ml-2 text-[10px] uppercase tracking-widest text-gold">
                        writes
                      </span>
                    ) : null}
                  </div>
                  <p className="text-sm text-muted-foreground mb-4">{tool.desc}</p>
                  <Link
                    to={link.to}
                    className="text-sm font-semibold inline-flex items-center gap-1 hover:text-gold transition-colors"
                  >
                    {link.label} <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="mb-14">
        <h2 className="text-2xl font-bold mb-4">4 · Go deeper</h2>
        <ul className="grid sm:grid-cols-2 gap-3">
          {DEEPER.map((item) => (
            <li key={item.to}>
              <Link
                to={item.to}
                className="flex items-center justify-between border border-border rounded px-4 py-3 hover:border-primary/50 transition-colors"
              >
                <span className="text-sm font-semibold">{item.label}</span>
                <ArrowRight className="w-4 h-4 text-primary" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <p className="border-t border-border pt-6 text-xs font-mono text-muted-foreground">
        {t("mcp.scope", "PSI drafts are individual proposals, not approved IETF standards. A receipt’s Merkle root does not itself prove Bitcoin anchoring; check the returned anchor status and proof.")}
      </p>
    </main>
    <Footer />
  </div>
);
};

export default MCP;
