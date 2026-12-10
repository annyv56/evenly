# Evenly: Implementation Plan

## 1. What exists today

The repository holds a **UI-only prototype**: Vite, React, TypeScript and Tailwind, with mock data and local state. It has no backend, database, authentication or tests. Its visual language (green accent, rounded cards, soft amber for "you owe", bottom navigation) and its reusable components are worth keeping. Everything else is new work.

## 2. Target architecture

npm-workspaces monorepo:

```
evenly/
  packages/core/   Pure TypeScript domain logic, shared by API and web, with no I/O:
                   money (integer paise), equal/custom splits, multi-payer allocation,
                   reminder checkpoint maths, UPI link builder, phone normalisation.
  apps/api/        NestJS REST API under /api/v1, Prisma + PostgreSQL.
                   Separate worker entrypoint (src/worker.ts) for reminders and notification delivery.
  apps/web/        Next.js (App Router), React, Tailwind. Proxies /api/* to the API so cookies
                   stay first-party.
  docs/            Architecture, decisions, deployment, limitations.
```

### Key decisions

| Concern | Decision | Why |
| --- | --- | --- |
| ORM / migrations | Prisma, with migration SQL hand-extended for CHECK constraints and partial unique indexes | PRD-recommended; Prisma alone cannot express those constraints |
| Money | `NUMERIC(12,2)` in Postgres. In code, integer **paise** (`number`, guarded by `Number.isSafeInteger`), converted to and from decimal strings without floats | No floating-point money anywhere |
| Multi-payer allocation | Every share row is `(debtor, creditor, amount)`. Each payer first covers their own share, then remaining credit is matched to debtors in a deterministic order. Both marginals (who paid, who owes) are exact to the paisa | Preserves individual payer/creditor relationships, which confirmation needs |
| Sessions | Opaque random session tokens in an httpOnly, SameSite=Lax cookie, stored **hashed** in `sessions`, with rotation on `/auth/refresh` | Revocable, simple, no JWT secret rotation problems |
| OTP | `OtpProvider` interface. `DevOtpProvider` logs codes and is refused at boot when `NODE_ENV=production`. An SMS adapter slot is ready for MSG91/Twilio. Codes are hashed, expire, have a max-attempt count and are rate-limited per phone and per IP | Real flow, isolated fake |
| Guest identity | One `users` row per verified phone (`account_type` GUEST or REGISTERED). A guest is a user who verified via an invitation and hasn't completed a profile. Authorisation is identical for both | Prevents duplicate identities and makes guest upgrade trivial |
| Invitations | 32-byte random token, only the SHA-256 hash stored, bound to one `group_member` (intended phone), with expiry, revocation and regeneration. Preview returns no money. Accepting requires an OTP **to the intended number** | A forwarded link is useless to anyone else |
| Queue / scheduler | **One mechanism: PostgreSQL.** Reminder checkpoints sit in `reminder_events` with a unique key on `(expense_share_id, reminder_day)`. Deliveries go through a `notification_deliveries` outbox claimed with `FOR UPDATE SKIP LOCKED`, with retries and backoff. The worker is a separate process with a tick loop. Swapping to SQS/EventBridge later only touches the worker | No extra infrastructure. Exactly-once checkpoint creation comes from the DB constraint |
| Payment state | `PENDING → REPORTED → CONFIRMED` or `REJECTED → PENDING`. Opening UPI changes nothing. A report changes nothing about the balance. Only the creditor's confirmation inserts a `settlement` and decrements `outstanding_amount`, in one transaction with row locks | Correct and auditable |
| Edits | Editing or cancelling an expense is refused (409) while any share has a pending report or a confirmed settlement. Corrections after settlement are an explicit future workflow | No silent reversal of money |
| AI (phase 7) | `ReceiptExtractor` interface with Gemini and Anthropic adapters, both using a JSON-schema structured output and re-validated with zod. Results are returned for user review and **never saved automatically**. The AI never sees participants and never splits | PRD section 15 |

## 3. Phases

Each phase ends with type-check, lint and tests passing, and a commit. **Status: all eight phases are done** (see the commit history and the README for checks).

1. **Foundation**: monorepo, `packages/core` (money, splits, allocation) with unit tests, NestJS app, Prisma schema and migration for all PRD tables, config validation, health check, OTP auth, sessions, `/auth/me`, profile.
2. **Groups and invitations**: create group with members, list and get groups (membership-checked), invitation create/regenerate/revoke, token preview, verify (phone must match, then send OTP), accept (OTP, then claim membership and start a session), automatic claim on login for invited numbers, member removal with history kept.
3. **Expenses**: create (equal, custom, multi-payer), list (paginated), detail (privacy-filtered), edit and cancel with guards, server-side balances (`my-balance`, `my-expenses`, `users/me/transactions`), audit log.
4. **Settlement**: UPI intent link, payment report (single and per-creditor batch, duplicates blocked by a partial unique index), confirm and reject (creditor only, row-locked, idempotent), settlement ledger, private notifications.
5. **Reminders and notifications**: checkpoint scheduler for days 3, 5 and 7 (Asia/Kolkata, 10:00 local), eligibility revalidated just before sending, idempotent event creation, outbox delivery worker with retries, pause on report, stop on confirmation or cancellation, no back-filling of missed checkpoints, injectable clock for tests.
6. **Web app**: landing, OTP login, dashboard, create group and share invitations, group dashboard, add expense (equal, custom, multi-payer), expense detail, invitation preview and verify, personal balance with Pay and I have paid, confirmation inbox, notifications, profile with UPI ID. All screens mobile-first.
7. **AI receipt extraction**: upload, extract, validate, review, then save through the normal expense form.
8. **Testing and delivery**: API integration tests against real Postgres, Playwright end-to-end test of the core journey on a mobile viewport, screenshots, README, `.env.example`, architecture and deployment docs, known limitations.

## 4. Credentials needed from the product owner

| Need | Used for | Without it |
| --- | --- | --- |
| SMS OTP provider (MSG91 / Twilio) and DLT-registered sender ID for India | Real OTP delivery | The dev OTP adapter works locally but is refused in production |
| AI API key (Gemini or Anthropic) | Receipt extraction | The feature returns a clear "not configured" state. Covered by tests with a stubbed HTTP client |
| Managed Postgres and hosting (e.g. Vercel + Render/Fly/ECS) | Deployment | Runs locally and in Docker |
| Web push VAPID keys (optional) | Push notifications | In-app notifications and SMS still work |

## 5. Risks

- **Indian SMS regulation (DLT)** can delay real OTP delivery by days or weeks, so start registration early.
- **UPI intent links** behave differently across apps and iOS. Evenly treats them as a convenience only and always offers "copy UPI ID".
- **Reminder fairness**: one reminder per share can mean several messages on the same day for someone with many expenses. Daily digesting is a candidate follow-up.
- **Wrong intended phone**: if an inviter mistypes a number, the invitee can't join. The inviter can fix the number and regenerate the invitation.
