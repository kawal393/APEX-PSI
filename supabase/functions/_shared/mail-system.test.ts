import { describe, expect, it } from "vitest";
import { MAX_ATTEMPTS, isExhausted, isRetryDue, resultFromResend, retryDueAt } from "./mail-policy.ts";
import { classifyInbound, mayAutoReply, type InboundMessage } from "./inbound-classify.ts";
import { signSvix, verifySvix } from "./svix-verify.ts";
import { acknowledgementReply, generalReply, packReply } from "./inbound-templates.ts";

const msg = (p: Partial<InboundMessage>): InboundMessage => ({
  from: "Jane Doe <jane@example.org>", subject: "", text: "", headers: {}, ...p,
});
const T0 = new Date("2026-12-20T10:00:00.000Z");
const after = (min: number) => new Date(T0.getTime() + min * 60_000);

describe("a send is sent only on a real Resend success", () => {
  it("2xx with a message id is sent", () => {
    expect(resultFromResend(200, '{"id":"abc"}')).toEqual({ ok: true, id: "abc", error: null });
  });
  it("2xx without a message id is failed", () => {
    expect(resultFromResend(200, "{}").ok).toBe(false);
  });
  it("a rejection is failed and keeps Resend's error", () => {
    const r = resultFromResend(403, '{"message":"domain not verified"}');
    expect(r.ok).toBe(false);
    expect(r.error).toContain("403");
    expect(r.error).toContain("domain not verified");
  });
});

describe("queue retries: growing gaps, five attempts at most", () => {
  it("allows five attempts", () => expect(MAX_ATTEMPTS).toBe(5));
  it("a row never tried is due at once", () => expect(isRetryDue(0, null, T0)).toBe(true));
  it("waits 15 minutes after the first failure", () => {
    expect(isRetryDue(1, T0, after(14))).toBe(false);
    expect(isRetryDue(1, T0, after(15))).toBe(true);
  });
  it("waits 1 hour, 4 hours, then 12 hours", () => {
    expect(retryDueAt(2, T0)).toEqual(after(60));
    expect(retryDueAt(3, T0)).toEqual(after(240));
    expect(retryDueAt(4, T0)).toEqual(after(720));
  });
  it("is never retried after the fifth attempt", () => {
    expect(retryDueAt(5, T0)).toBeNull();
    expect(isRetryDue(5, T0, after(100000))).toBe(false);
    expect(isExhausted(5)).toBe(true);
    expect(isExhausted(4)).toBe(false);
  });
});

describe("inbound sorting", () => {
  it("a pack request gets the pack", () => {
    expect(classifyInbound(msg({ subject: "Article 50 pack", text: "Please send me the pack." }))).toBe("pack");
  });
  it("a general question gets the published-facts answer", () => {
    expect(classifyInbound(msg({ subject: "Question", text: "How does verification work?" }))).toBe("general");
  });
  it.each([
    ["legal", "Our lawyers will be in touch about this."],
    ["financial", "Please send a refund for my invoice."],
    ["partnership terms", "We would like to discuss partnership terms."],
    ["complaint", "I want to make a complaint."],
    ["dispute", "We dispute this charge."],
    ["media", "I am a journalist writing about AI."],
    ["government", "I am writing from the Ministry of Digital Affairs."],
  ])("%s mail is acknowledged only", (_k, text) => {
    expect(classifyInbound(msg({ text }))).toBe("sensitive");
  });
  it("a government sender is acknowledged only, whatever it asks", () => {
    expect(classifyInbound(msg({ from: "a@ec.europa.eu", text: "Send the pack please" }))).toBe("sensitive");
  });
  it("sensitive wins over a pack request in the same message", () => {
    expect(classifyInbound(msg({ text: "Send the Article 50 pack and your contract." }))).toBe("sensitive");
  });
  it.each([
    ["an auto-responder header", { headers: { "auto-submitted": "auto-replied" } }],
    ["bulk mail", { headers: { precedence: "bulk" } }],
    ["a newsletter", { headers: { "list-unsubscribe": "<mailto:x@y.z>" } }],
    ["a no-reply sender", { from: "no-reply@shop.example" }],
    ["an out-of-office subject", { subject: "Automatic reply: away" }],
    ["our own sending address", { from: "APEX PSI <noreply@apex-infrastructure.com>" }],
  ])("%s is never answered", (_k, p) => {
    const m = msg({ text: "Send the pack", ...(p as Partial<InboundMessage>) });
    expect(classifyInbound(m)).toBe("automated");
    expect(mayAutoReply("automated", null, T0)).toBe(false);
  });
  it("Auto-Submitted: no is a person", () => {
    expect(classifyInbound(msg({ text: "hello", headers: { "auto-submitted": "no" } }))).toBe("general");
  });
});

describe("one automatic reply per sender per 24 hours", () => {
  it("replies when none was sent", () => expect(mayAutoReply("general", null, T0)).toBe(true));
  it("stays silent within 24 hours", () => expect(mayAutoReply("pack", T0, after(23 * 60 + 59))).toBe(false));
  it("replies again after 24 hours", () => expect(mayAutoReply("pack", T0, after(24 * 60))).toBe(true));
});

describe("webhook signature", () => {
  const secret = "whsec_" + btoa("0123456789abcdef0123456789abcdef");
  const body = '{"type":"email.received","data":{"email_id":"e1"}}';
  const ts = String(Math.floor(T0.getTime() / 1000));
  it("accepts a correctly signed event", async () => {
    const sig = await signSvix(secret, "msg_1", ts, body);
    expect(await verifySvix({ secret, id: "msg_1", timestamp: ts, signature: `v1,${sig}`, body, nowMs: T0.getTime() })).toBe(true);
  });
  it("rejects a changed body, a missing signature and a stale timestamp", async () => {
    const sig = await signSvix(secret, "msg_1", ts, body);
    expect(await verifySvix({ secret, id: "msg_1", timestamp: ts, signature: `v1,${sig}`, body: body + " ", nowMs: T0.getTime() })).toBe(false);
    expect(await verifySvix({ secret, id: "msg_1", timestamp: ts, signature: null, body, nowMs: T0.getTime() })).toBe(false);
    expect(await verifySvix({ secret, id: "msg_1", timestamp: ts, signature: `v1,${sig}`, body, nowMs: T0.getTime() + 600_000 })).toBe(false);
  });
});

describe("acknowledgement states no position, price, term or commitment", () => {
  it("contains only the receipt statement", () => {
    const text = acknowledgementReply().replace(/<[^>]+>/g, " ");
    expect(text).toContain("has been received and is with the APEX PSI team");
    expect(text).not.toMatch(/\$|price|per day|within|will (contact|reply|respond)|agree|offer/i);
  });
  it("new templates avoid the negative-slogan family", () => {
    for (const html of [acknowledgementReply(), generalReply(), packReply("")]) {
      expect(html.replace(/<[^>]+>/g, " ")).not.toMatch(/\bno (sales )?call|\bno human|\bno negotiation|\bno login|\bno signup/i);
    }
  });
});
