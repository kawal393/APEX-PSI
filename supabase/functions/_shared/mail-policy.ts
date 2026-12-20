// Pure rules for the autonomous mailer. No Deno-only API, so the test suite covers it.

export interface MailResult {
  ok: boolean;
  id: string | null;
  error: string | null;
}

/** A send counts as sent only when Resend answers 2xx AND returns a message id. */
export function resultFromResend(status: number, body: string): MailResult {
  let id: string | null = null;
  try {
    const parsed = JSON.parse(body);
    if (parsed && typeof parsed.id === "string" && parsed.id.length > 0) id = parsed.id;
  } catch { /* non-JSON body */ }
  if (status >= 200 && status < 300 && id) return { ok: true, id, error: null };
  return { ok: false, id: null, error: `Resend [${status}]: ${body.slice(0, 500)}` };
}

export const MAX_ATTEMPTS = 5;

// Wait after failed attempt n before attempt n+1: 15 min, 1 h, 4 h, 12 h.
const RETRY_GAPS_MS = [15, 60, 240, 720].map((m) => m * 60_000);

/**
 * When a row with `attempts` failed attempts may be tried again.
 * Returns null when the attempts are exhausted and it must never be retried.
 */
export function retryDueAt(attempts: number, lastAttemptAt: Date | null): Date | null {
  if (attempts >= MAX_ATTEMPTS) return null;
  if (attempts <= 0 || !lastAttemptAt) return new Date(0);
  return new Date(lastAttemptAt.getTime() + RETRY_GAPS_MS[attempts - 1]);
}

export function isRetryDue(attempts: number, lastAttemptAt: Date | null, now: Date): boolean {
  const due = retryDueAt(attempts, lastAttemptAt);
  return due !== null && due.getTime() <= now.getTime();
}

/** True when this failed attempt was the last one allowed. */
export function isExhausted(attemptNumber: number): boolean {
  return attemptNumber >= MAX_ATTEMPTS;
}
