# Evenly architecture

## Components

```
 Phone browser
      │  HTTPS, httpOnly session cookie (first-party)
      ▼
 Next.js web (apps/web) ── rewrites /api/* ──▶ NestJS API (apps/api) ──▶ PostgreSQL
                                                   │                        ▲
                                                   │ Gemini / Claude API    │ claims due work
                                                   ▼ (receipt scan only)    │ (SKIP LOCKED)
                                                                      Worker (apps/api/src/worker.ts)
                                                                        • reminder scheduler (days 3/5/7)
                                                                        • notification outbox delivery
```

- **`packages/core`** holds the rules that must be identical everywhere: money parsing and formatting, equal and custom splits, multi-payer allocation, UPI deep links, mobile-number normalisation, and reminder checkpoints. The web form previews a split with the same functions the API uses to save it.
- **API.** NestJS 11 and Prisma 7 (driver adapter `pg`). A global auth guard covers every route except a few marked public, and request bodies are validated with zod. Errors have one shape, `{code, message}`, and the message is safe to show to users.
- **Worker.** A separate process running the same codebase. It can be scaled independently; several copies may run safely, because all coordination happens in Postgres.
- **Web.** Next.js App Router with client components. The server only proxies `/api`, so cookies stay same-site. It sets `Referrer-Policy: no-referrer`, so invitation tokens in URLs are not leaked to other sites.

## Data model (main tables)

| Table | Purpose |
|---|---|
| `users` | One row per verified mobile number. A user starts as `GUEST` and becomes `REGISTERED` once they add a name. |
| `otp_challenges` | HMAC of each code, with expiry, attempt count and purpose. Rate limits are counted from this table. |
| `sessions` | SHA-256 of an opaque session token, rotated on refresh. |
| `groups`, `group_members` | Members are keyed by mobile number until they claim the membership by verifying that number. |
| `invitations` | Hashed token, intended member, expiry, revocation. |
| `expenses`, `expense_payments` | Header row plus who paid how much. Has a version for edits and an idempotency key per creator. |
| `expense_shares` | **One row per (debtor, creditor)** with `amount` and `outstanding_amount`. A payer's own share is a self-row that is never outstanding (a CHECK constraint enforces this). |
| `payment_reports` | `REPORTED` → `CONFIRMED` / `REJECTED`. A partial unique index allows only one open report per share. |
| `settlements` | Immutable record of a confirmed payment. A trigger blocks UPDATE and DELETE. |
| `reminder_events` | Unique on (share, day): the reminder idempotency key. |
| `notifications`, `notification_deliveries` | In-app inbox, plus an outbox with attempts, backoff and a lease. |
| `audit_logs` | Append-only (trigger-protected) trail of money and membership actions, and of AI usage. |

## Money

- Inside the code, amounts are integers in paise (`number`, always below 2^53). In the database they are `NUMERIC(12,2)`. In JSON they are decimal strings such as `"750.25"`.
- `parseAmount` accepts at most two decimals and rejects exponents, negatives and amounts over the maximum.
- **Equal split:** the leftover paise go to the first participants in the order they were chosen, so the parts always add up to the total.
- **Multi-payer allocation:**
  1. Each payer's paid amount first covers their own share.
  2. The remaining debts are matched to the remaining credits, in input order.
  3. Each resulting (debtor, creditor, amount) becomes one `expense_shares` row.

  Every row total equals both the debtor's share and the creditor's excess, which is checked by property tests.
- Balances are computed from `outstanding_amount` per pair. Debts are never netted across different people, so every amount can be traced to an expense and a person.

## Payment lifecycle

```
PENDING ──report──▶ REPORTED ──confirm (creditor only)──▶ CONFIRMED  → settlement row, outstanding -= amount
                        │
                        └──reject (creditor only)──▶ REJECTED → share back to PENDING, reminders resume from now
```

Confirming locks the share rows with `SELECT … FOR UPDATE`, re-checks the state, and writes the settlement and audit row in the same transaction. Double taps and concurrent confirmations are therefore safe. Tapping the UPI link is not recorded as a payment.

## Reminders

- **Schedule.** Each unpaid share has checkpoints on days 3, 5 and 7, at 10:00 `Asia/Kolkata`. Days are counted from when the share was created, or from when reminders were last re-armed, for example after a rejected report.
- **Each worker tick:**
  1. Find outstanding shares whose latest checkpoint is due and not yet handled. Only the latest due checkpoint is sent; missed earlier ones are not backfilled.
  2. Insert into `reminder_events` with `ON CONFLICT DO NOTHING`. Only the inserting worker continues.
  3. Re-check the share under a row lock. If it is still unpaid and no report is open, queue a private notification, deduped by key.
- **Delivery.** The delivery loop claims outbox rows with `FOR UPDATE SKIP LOCKED` and a lease, and sends them through the configured sender. It retries with exponential backoff (at most 1 hour between tries). After 5 attempts the delivery is marked `FAILED`.
- **Testing.** All business timestamps come from an injectable clock, so tests move time forward deterministically.

## Authentication and privacy

- **OTP codes.** Six digits, stored as `HMAC(APP_SECRET, …)`, valid for 5 minutes, with at most 5 verify attempts. The attempt counter is updated atomically.
- **OTP send limits:** 30 s between resends, 3 per 10 min and 10 per day per number, and 20 per hour per IP.
- **Sessions:** an httpOnly, `SameSite=Lax` cookie, `Secure` in production. Only a hash of the token is stored.
- **Group access.** Anyone who isn't a member gets a 404, so they can't tell whether a group exists.
- **What members see.** A member sees expense totals. Individual share amounts appear only to the people involved in that expense, and payment statuses appear only on the viewer's own debtor or creditor rows. Phone numbers are masked except to the group creator and to the person themselves.
- **Invitation preview:** shows only the group name, the inviter, the invitee's first name and a masked number hint.

## AI receipt extraction

1. `POST /groups/:id/receipts/extract`, multipart field `file`. Members only.
2. The file type is identified from its bytes: JPEG, PNG, WebP or PDF, at most 5 MB. The browser first re-encodes photos to at most 2000 px, which also strips EXIF data.
3. The extractor calls Gemini (`@google/genai`, with a JSON response schema and a fallback model when busy) or the Claude API (`@anthropic-ai/sdk`, with a Zod structured output format), whichever `AI_PROVIDER` selects. In both cases:
   - Money comes back as strings.
   - The prompt says to return `null` rather than guess.
   - The receipt's text is treated as data, never as instructions.
   - The response is validated again against the same Zod schema before use.
4. `normalizeExtraction` validates every value with `@evenly/core`. Bad values become `null` with a plain-language warning. It also flags item totals that don't match, future dates and non-INR bills.
5. The response is a **draft** containing the title, amount, date, note, items and warnings. It never includes payers, participants or a split. Nothing is written except an audit row with usage metadata, which also feeds the per-user daily limit.
6. The web form prefills the fields and marks each one "From your receipt. Please check." The usual Save button and server validation apply.

The provider sits behind the `ReceiptExtractor` interface. Tests point the real SDK at a local HTTP stub of the Messages API.
