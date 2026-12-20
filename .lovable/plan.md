# APEX PSI autonomous email system

Goal: every email the platform owes is sent automatically and recorded truthfully, and every email sent to the platform is received, logged and answered from here.

Confirmed choices
- Incoming mail is received at a new sub-address under apex-infrastructure.com. The existing Hostinger mailboxes stay exactly as they are.
- All operator notices, existing and new, go to kawaljeet.singh3008@gmail.com.

## What I found today

- The sending key is stored in the project, but which Resend account it belongs to cannot be read from here. Step 1 settles that.
- Eight of the send paths still send from Resend's test sender (`onboarding@resend.dev`), which only reaches the Resend account owner. This is why packs and follow-ups do not reach real people. Only lead capture and the shared mailer try the branded sender first, then fall back to the test sender.
- Operator notices are addressed to apex.manraj888@gmail.com in five places.
- The follow-up queue runs once an hour. A failed row is marked failed and never tried again; the error is only written to the function log.
- There is no sends log, and nothing in the database records whether a pack was delivered. The "pack_delivered" value only exists inside the notice email.
- Three leads are on file (August to 14 December). Three queue rows, all marked sent in August. Ten contact form messages.
- `send-custom-email` named in the brief does not exist as a function; that email lives inside `score-and-enroll-leads`.
- Nothing is set up for receiving mail.

## Steps

### 1. Sending key
1. Ask you for the new Resend key through the secure secret card, replacing the stored one. The value is never printed or logged.
2. Send one test from `APEX PSI <noreply@apex-infrastructure.com>` to kawaljeet.singh3008@gmail.com, subject "APEX PSI email system — end-to-end test". Report the Resend message id and status. If Resend rejects it, stop and report the exact error.

### 2. One mailer, truthful results
1. Extend the shared mailer so every send returns the Resend message id or the exact error, and writes one row to the sends log.
2. Move all eleven send paths onto it, sending from the branded address. Email wording is left untouched; only the sender address, the operator address and the result handling change.
3. Remove the test-sender fallback for mail to people outside the account, because Resend accepts it without delivering it. A row is marked sent only on a real Resend success, otherwise failed with the error stored.
4. Operator address becomes kawaljeet.singh3008@gmail.com in one place.

### 3. Sends log
New table `email_sends`: recipient, subject, flow, Resend message id, status, error, attempt number, link to the queue row or inbound message, timestamp. Readable only by admins, shown as a new "Email" tab in the existing admin area with the inbound exchange alongside.

### 4. Queue runner every 15 minutes (96 runs a day)
1. Change the existing hourly schedule to every 15 minutes.
2. Each run sends every due row, then retries failed rows with growing gaps (15 min, 1 h, 4 h, 12 h), five attempts at most. Attempts are counted from the sends log, so the queue table itself is unchanged.
3. When a row uses its fifth attempt, the operator gets one alert naming the recipient, the step and the last error.

### 5. Deliver what is owed
A one-time, re-runnable job sends the Article 50 pack to each of the three leads that has no successful pack row in the sends log. Lead capture then records every pack send the same way, so "delivered" means a real success row. The notice email keeps its existing layout.

### 6. Incoming mail and automatic replies
1. Add the receiving sub-address in Resend and point a new `inbound-email` function at it. The function checks the webhook signature, fetches the full message and stores it in a new `inbound_emails` table (from, to, subject, body, received_at, status, class, reply_message_id). Admin-only.
2. The exact DNS records are read from Resend once the sub-address is added and listed for you in full (type, host, value, TTL). Nothing is guessed. They sit on the sub-address only, so Hostinger mail is unaffected.
3. Sorting is done by fixed rules, in this order:
   - Automated or bulk mail (auto-responder headers, list mail, no-reply senders): stored, never answered.
   - Legal, financial, partnership terms, complaints, disputes, media, government: short acknowledgement only, full message forwarded to the operator.
   - Pack or document requests: pack links with a short factual covering note.
   - Everything else: a fixed answer made of published facts (what PSI is, how verification works, the published tiers) with links to the pages.
4. One automatic reply per sender per 24 hours; a thread stops after one reply if the next message is also automated.
5. Replies go from `noreply@apex-infrastructure.com` with Reply-To set to the inbound address, and each is written to the sends log linked to its inbound row.

### 7. Wording rules for the three new templates
Positive statements only, signed APEX PSI, published facts only, statutory footer included. Existing approved emails keep their wording.

### 8. Tests and report
Automated tests for: the sorting rules, the one-reply-per-day limit, the retry schedule and five-attempt cap, and "sent only on real success". Then four live runs reported with ids and timestamps: the key test, a test lead whose pack arrives, a test inbound message of each class, and one retry cycle. Final report lists files and functions changed, the schedule, the DNS records still needed, and the results.

## Points where I depart from the brief, and why

- General questions get a fixed published-facts answer rather than one written by AI per message. An AI reply would let any stranger trigger paid AI by emailing and could be steered into inventing facts, which the brief forbids and the site's existing rule against visitor-triggered AI already rules out.
- The brief allows schema changes only for the inbound tables. The sends log it also asks for needs one more new table (`email_sends`). No existing table is altered.
- Two existing emails contain "no signup". The brief says to keep existing wording, so they stay unless you say otherwise.

## Technical details

- `_shared/mail.ts`: `sendMail` returns `{ ok, id, error }`, takes `flow`, `replyTo`, `related` and inserts into `email_sends` with the service client. `OPERATOR_EMAIL` is the single source for the operator address.
- Send paths updated: capture-lead, lead-drip, process-drip-queue, score-and-enroll-leads, send-contact-email, send-alert-email, sync-subscription, stripe-webhook, founding-registry, webhook-notify (plus the shared mailer).
- Schedule: update job `process-drip-queue-hourly` to `*/15 * * * *`; the function stays internal-only via `isInternalCall`.
- `inbound-email`: public endpoint, Svix signature check with a new `RESEND_WEBHOOK_SECRET` secret, body fetched from Resend's received-email API, idempotent on Resend's email id. Classification lives in `_shared/inbound-classify.ts` as a pure function so it is unit-tested.
- Both new tables: RLS on, admin read through `user_roles`, writes by the service role only.
- Loop protection reads `Auto-Submitted`, `Precedence`, `List-Unsubscribe`, `X-Auto-Response-Suppress` and the sender local part.
