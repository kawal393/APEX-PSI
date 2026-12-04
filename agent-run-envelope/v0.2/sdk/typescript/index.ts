/**
 * APEX Agent Run Envelope — thin TypeScript SDK for the local gateway
 * service (gateway_service.py). Local package, not published.
 *
 *   const c = new ApexEnvelopeClient("http://127.0.0.1:8791");
 *   const reg = await c.register("Example Pty Ltd", "ops@example.com", "fintech");
 *   const client = new ApexEnvelopeClient("http://127.0.0.1:8791", reg.api_key);
 *   const env = await client.createEnvelope(signedMandate);
 *   await client.propose(env.envelope_id, proposal);
 *   const out = await client.gate(env.envelope_id);
 *   await client.execute(env.envelope_id, "x402:...");
 *   await client.seal(env.envelope_id);
 *   const report = await client.verify(env.envelope_id);
 *
 * Also exports the mandate-signing helper used by the smoke test:
 * signMandate() implements the v0.2 preimage — domain prefix +
 * canonical JSON of the mandate body without the signature field —
 * with Node's built-in Ed25519. Its canonicalisation must match the
 * Python gate's byte-for-byte; the smoke test proves it does (the
 * Python gate verifies TS-made signatures).
 */
import { createHash, createPrivateKey, sign as cryptoSign } from "node:crypto";

export interface Json {
  [key: string]: unknown;
}

export class GatewayError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, body: unknown) {
    super(`gateway ${status}: ${JSON.stringify(body)}`);
    this.status = status;
    this.body = body;
  }
}

/** Canonical JSON: sorted keys, no spaces — byte-identical to the
 * Python side's json.dumps(sort_keys=True, separators=(",", ":")). */
export function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value) as string;
  }
  if (Array.isArray(value)) {
    return "[" + value.map(canonical).join(",") + "]";
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + canonical(obj[k])).join(",") + "}";
}

const PKCS8_PREFIX = Buffer.from("302e020100300506032b657004220420", "hex");

/** Sign a mandate body (v0.2): Ed25519 over
 * "APEX-ENVELOPE-MANDATE-V1\n" + canonical(body without signature).
 * seed32 is the principal's 32-byte Ed25519 seed; pub32 its public key. */
export function signMandate(mandate: Json, seed32: Buffer, pub32: Buffer): Json {
  const body: Json = {};
  for (const k of Object.keys(mandate)) {
    if (k !== "signature") body[k] = mandate[k];
  }
  const preimage = Buffer.concat([
    Buffer.from("APEX-ENVELOPE-MANDATE-V1\n", "utf8"),
    Buffer.from(canonical(body), "utf8"),
  ]);
  const key = createPrivateKey({
    key: Buffer.concat([PKCS8_PREFIX, seed32]),
    format: "der",
    type: "pkcs8",
  });
  const sig = cryptoSign(null, preimage, key);
  const kid = "key-" + createHash("sha256").update(pub32).digest("hex").slice(0, 16);
  return {
    ...mandate,
    signature: {
      alg: "Ed25519",
      kid,
      sig: sig.toString("base64"),
      public_key: pub32.toString("base64"),
    },
  };
}

export class ApexEnvelopeClient {
  baseUrl: string;
  apiKey: string | null;

  constructor(baseUrl: string, apiKey?: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.apiKey = apiKey ?? null;
  }

  async request(method: string, path: string, payload?: unknown): Promise<any> {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (this.apiKey) headers["X-Api-Key"] = this.apiKey;
    const res = await fetch(this.baseUrl + path, {
      method,
      headers,
      body: payload === undefined ? undefined : JSON.stringify(payload),
    });
    const text = await res.text();
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      body = { raw: text };
    }
    if (res.status >= 400) throw new GatewayError(res.status, body);
    return body;
  }

  register(name: string, contact: string, sector: string): Promise<any> {
    return this.request("POST", "/institutions/register", { name, contact, sector });
  }
  usage(): Promise<any> {
    return this.request("GET", "/usage");
  }
  createEnvelope(mandate: Json): Promise<any> {
    return this.request("POST", "/envelopes", { mandate });
  }
  propose(envelopeId: string, proposal: Json): Promise<any> {
    return this.request("POST", `/envelopes/${envelopeId}/proposals`, { proposal });
  }
  gate(envelopeId: string): Promise<any> {
    return this.request("POST", `/envelopes/${envelopeId}/gate`, {});
  }
  execute(envelopeId: string, settlementRef: string, detail?: string): Promise<any> {
    const payload: Json = { settlement_ref: settlementRef };
    if (detail) payload.detail = detail;
    return this.request("POST", `/envelopes/${envelopeId}/execute`, payload);
  }
  seal(envelopeId: string): Promise<any> {
    return this.request("POST", `/envelopes/${envelopeId}/seal`, {});
  }
  getEnvelope(envelopeId: string): Promise<any> {
    return this.request("GET", `/envelopes/${envelopeId}`);
  }
  verify(envelopeId: string): Promise<any> {
    return this.request("POST", `/envelopes/${envelopeId}/verify`, {});
  }
  revoke(mandateId: string, reason?: string): Promise<any> {
    return this.request("POST", "/revocations", { mandate_id: mandateId, reason: reason ?? "" });
  }
}
