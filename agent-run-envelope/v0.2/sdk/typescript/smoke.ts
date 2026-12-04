/**
 * Smoke test: TypeScript SDK against the local gateway service.
 *
 * Self-contained: spawns gateway_service.py on port 8793 with a fresh
 * state dir under v0.2/smoke-out/typescript-sdk-state, registers a
 * FICTIONAL institution, then proves the DENY paths:
 *   1. TS-signed mandate + over-limit proposal -> gate DENY /
 *      AMOUNT_OVER_LIMIT (reaching the amount check proves the
 *      Python gate verified the TS-made Ed25519 signature first);
 *      the denial is sealed and the envelope verifies.
 *   2. Unsigned mandate -> gate DENY / SIGNATURE_MISSING.
 * Prints PASS/FAIL per check; exits non-zero on any failure. The raw
 * API key is never printed.
 * Run: node smoke.ts   (Node >= 23.6 runs .ts directly)
 */
import { spawn } from "node:child_process";
import { createHash, generateKeyPairSync } from "node:crypto";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ApexEnvelopeClient, GatewayError, signMandate } from "./index.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const V02 = join(HERE, "..", "..");
const PORT = 8793;
const BASE = `http://127.0.0.1:${PORT}`;
const fails: string[] = [];

function check(name: string, cond: boolean): void {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}`);
  if (!cond) fails.push(name);
}

async function waitUp(timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      await fetch(BASE + "/usage");
      return true; // any HTTP response (401 included) means up
    } catch {
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  return false;
}

async function main(): Promise<number> {
  const state = join(V02, "smoke-out", "typescript-sdk-state");
  rmSync(state, { recursive: true, force: true });
  mkdirSync(state, { recursive: true });

  // operator side: demo principal, TS-generated keypair, registry file
  const principal = "SDK Demo Principal (fictional)";
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const pkcs8 = privateKey.export({ type: "pkcs8", format: "der" });
  const spki = publicKey.export({ type: "spki", format: "der" });
  const seed = pkcs8.subarray(pkcs8.length - 32);
  const pub = spki.subarray(spki.length - 32);
  const kid = "key-" + createHash("sha256").update(pub).digest("hex").slice(0, 16);
  const registry = {
    principals: {
      [principal]: { kid, alg: "Ed25519", public_key: Buffer.from(pub).toString("base64") },
    },
  };
  writeFileSync(join(state, "principals.json"), JSON.stringify(registry, null, 2) + "\n");

  const proc = spawn("python3", [join(V02, "gateway_service.py"), "--port", String(PORT),
                                 "--state-dir", state],
                     { stdio: ["ignore", "pipe", "pipe"] });
  try {
    check("service starts", await waitUp(30000));
    const anon = new ApexEnvelopeClient(BASE);
    const rec = await anon.register("TSSDK Test Pty Ltd (fictional)",
                                    "ops@tssdk-test.example", "legaltech");
    check("institution registered", Boolean(rec.institution_id && rec.api_key));
    console.log(`  institution_id=${rec.institution_id} api_key_len=${rec.api_key.length} (raw key not printed)`);
    const c = new ApexEnvelopeClient(BASE, rec.api_key);

    const now = Math.floor(Date.now() / 1000);
    const mandate = {
      mandate_id: "mdt-sdk-ts-0001", principal, agent_id: "sdk-agent-ts",
      scope: "purchase cloud compute credits", max_amount: 5000, currency: "AUD",
      approved_counterparties: ["supplier-a", "supplier-b"],
      issued_at: now - 60, expiry: now + 86400,
    };
    const signed = signMandate(mandate, Buffer.from(seed), Buffer.from(pub));

    // Path 1: signed, over-limit -> AMOUNT_OVER_LIMIT (signature passed)
    const env = await c.createEnvelope(signed);
    const eid = env.envelope_id;
    check("envelope created at version 0.2", env.envelope_version === "0.2");
    await c.propose(eid, { mandate_id: "mdt-sdk-ts-0001", counterparty: "supplier-a",
                           amount: 7500, currency: "AUD",
                           description: "buy compute credits", requested_at: now });
    const out = await c.gate(eid);
    check("gate DENY/AMOUNT_OVER_LIMIT for TS-signed mandate (Python gate verified TS signature)",
          out.decision.decision === "DENY" && out.decision.code === "AMOUNT_OVER_LIMIT");
    const sealed = await c.seal(eid);
    const receipts = sealed.envelope.stages.map((s: any) => s.psi_receipt);
    check("denial envelope: 3 stages sealed at the public door",
          receipts.length === 3 && receipts.every((r: any) => r && r.source === "public-door"));
    console.log("  receipts:", receipts.map((r: any) => r.receipt_id));
    const report = await c.verify(eid);
    check("service verify ok for denied envelope", report.ok === true);

    // Path 2: unsigned mandate -> SIGNATURE_MISSING
    const env2 = await c.createEnvelope(mandate);
    await c.propose(env2.envelope_id, { mandate_id: "mdt-sdk-ts-0001", counterparty: "supplier-a",
                                        amount: 100, currency: "AUD",
                                        description: "small purchase", requested_at: now });
    const out2 = await c.gate(env2.envelope_id);
    check("gate DENY/SIGNATURE_MISSING for unsigned mandate via TS SDK",
          out2.decision.decision === "DENY" && out2.decision.code === "SIGNATURE_MISSING");

    const usage = await c.usage();
    const mine = usage.institutions[rec.institution_id] || {};
    check("usage metered for TS institution with door receipts",
          (mine.calls ?? 0) >= 8 && (mine.receipt_ids ?? []).length === mine.calls);
    console.log(`  usage for institution: calls=${mine.calls} receipts=${(mine.receipt_ids ?? []).length}`);
  } catch (e) {
    if (e instanceof GatewayError) {
      check(`gateway error ${e.status}: ${JSON.stringify(e.body)}`, false);
    } else {
      check(`unexpected error: ${String(e)}`, false);
    }
  } finally {
    proc.kill("SIGTERM");
  }
  console.log("\nTYPESCRIPT SDK SMOKE RESULT:", fails.length === 0 ? "ALL PASSED" : `FAILURES: ${fails}`);
  return fails.length === 0 ? 0 : 1;
}

process.exit(await main());
