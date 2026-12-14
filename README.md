# Evenly

Split shared expenses with friends, settle through UPI, and let the app send the reminders, so nobody has to chase anyone for money.

Evenly records who paid, works out exactly who owes whom, opens the payer's UPI app with the right amount, and asks the person who was paid to confirm. **Evenly never holds or moves money.**

| Guest invite (no amounts) | Private balance | Pay with UPI | Creditor confirms | Receipt scan review |
|---|---|---|---|---|
| ![](docs/screenshots/1-guest-invite-preview.png) | ![](docs/screenshots/2-guest-private-balance.png) | ![](docs/screenshots/3-pay-with-upi.png) | ![](docs/screenshots/5-creditor-confirms.png) | ![](docs/screenshots/7-receipt-scan-review.png) |

## What's in this repository

```
packages/core   Pure TypeScript domain logic: money (integer paise), splits, multi-payer allocation,
                UPI links, Indian mobile numbers, reminder checkpoints. Shared by API and web.
apps/api        NestJS + Prisma + PostgreSQL. REST API under /api/v1, plus a separate worker
                process for reminders and notification delivery.
apps/web        Next.js (App Router) + Tailwind. Mobile-first UI; proxies /api to the API.
docs/           Implementation plan, architecture, deployment notes, screenshots.
prototype/      The original clickable UI prototype with mock data (kept for reference).
```

## Run it locally

Prerequisites: Node.js 22+, PostgreSQL 16+.

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create the databases:

   ```bash
   createdb evenly_dev && createdb evenly_test
   ```

3. Configure the API. The defaults work for local development. Set `DATABASE_URL`, and generate an `APP_SECRET` (for example with `openssl rand -hex 32`).

   ```bash
   cp apps/api/.env.example apps/api/.env
   ```

4. Build everything and apply the migrations:

   ```bash
   npm run build
   ```

   ```bash
   npm run db:migrate -w @evenly/api
   ```

5. Start the three processes, each in its own terminal:

   ```bash
   npm run dev:api
   ```

   ```bash
   npm run dev:worker
   ```

   ```bash
   npm run dev:web
   ```

Open http://localhost:3000 (a phone-sized window works best).

In development, no SMS is sent:
- With `EXPOSE_DEV_OTP=true`, the login screen shows the one-time code.
- The API log also prints the code.
- Notifications (reminders, payment updates) are written to the worker log instead of being sent.

Receipt scanning is off by default. To try it, set the following in `apps/api/.env`:

```
AI_PROVIDER=gemini
AI_API_KEY=<your key>
```

Get a free key in Google AI Studio. `AI_PROVIDER=anthropic` with a Claude Console key also works. Never commit a key.

## Checks

```bash
npm run lint
```

```bash
npm run typecheck
```

```bash
npm test
```

```bash
npm run e2e -w @evenly/web
```

- `npm test` runs the core unit tests and the API integration tests against the real `evenly_test` database. Set `TEST_DATABASE_URL` if yours differs.
- `npm run e2e -w @evenly/web` runs the Playwright test of the whole journey on a Pixel 7 viewport. It needs a migrated `evenly_dev` database and `EXPOSE_DEV_OTP=true`. It starts the API and web servers if they are not already running; run `npm run build` first.

| Suite | What it covers |
|---|---|
| `packages/core` (29 tests) | Paise parsing, no float drift, equal/custom splits, multi-payer allocation (incl. 500 randomised cases), UPI link encoding, reminder day maths across time zones |
| `apps/api` (61 tests) | OTP limits and expiry, sessions, invitation privacy and wrong-number refusal, expense create/edit/cancel and idempotency, payment report → confirm/reject state machine, concurrency, reminders on days 3/5/7 with idempotency, outbox retries, receipt extraction against a stubbed AI endpoint |
| `apps/web/e2e` (1 journey) | Sign up → create group → invite → guest verifies → expense → UPI link → report → creditor confirms → settled |

## How the important rules are enforced

- **Money is exact.** Amounts are integer paise in code and `NUMERIC(12,2)` in Postgres, and they travel as strings in JSON. The API rejects numeric JSON amounts, and lint bans `parseFloat`. Each expense stores one row per (debtor, creditor) pair, so with several payers it is still clear who owes whom.
- **Reported is not settled.** "I have paid" creates a payment report. A share is only marked settled when the creditor confirms; that writes an immutable settlement row and reduces what is outstanding under a row lock. Opening the UPI link changes nothing.
- **Part payments.** Someone can report paying less than they owe. Paying one person across several expenses covers the oldest expenses first, with one report per expense so each debtor-to-creditor record stays separate. Only the confirmed amount is deducted; the rest stays owed and reminders continue for it.
- **Guests verify first.** An invitation link shows no amounts. The guest must verify the invited mobile number with an OTP, and a different number is refused. Invitation tokens are stored only as hashes.
- **Reminders run on the server.** A worker sends reminders on days 3, 5 and 7 at 10:00 IST. Each (share, day) pair is recorded under a unique constraint, so a retry or a second worker never sends twice. Delivery goes through an outbox with retries.
- **Phone notifications are free and opt-in.** Every in-app notification is also sent through the browser's Web Push service to devices whose owner turned notifications on (Profile → Phone notifications). It goes through the same outbox and retries as other deliveries. The server only sends to real browser push services, never to an arbitrary URL. Logging out removes that device. On iPhone it works once Evenly is added to the home screen (iOS 16.4 or later).
- **The scoreboard can't be inflated by the app's own data.** The admin dashboard (`/admin`, separate password) counts only accounts and groups not marked as own/test, only shared expenses, days by when an expense was entered (not its typed date), and only payer-confirmed money as settled. Expenses deleted after their first day stay in as unpaid. Numbers are masked and no individual balances are shown.
- **AI suggests; people decide.** A receipt scan only prefills the title, amount, date and note, and each prefilled field is marked "please check". The AI never picks payers, participants or the split, and nothing is saved until the person taps Save.

More detail is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). To put the app online for free (Supabase + Render + Vercel), follow [docs/HOSTING.md](docs/HOSTING.md). General production notes are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Known limitations

- **No SMS yet: demo mode.** Without an SMS provider, deploy with `OTP_PROVIDER=screen`, `NOTIFICATION_PROVIDER=inapp` and `DEMO_MODE=true`. The sign-in code is then shown on screen, and reminders appear in the in-app inbox and as phone notifications for people who turned them on. This means **sign-in does not prove someone owns the number**: anyone who types a member's number (or has a guest's invite link and number) can sign in as them. Fine for a demo with test data; switch to real SMS codes before real users. `OTP_PROVIDER=firebase` uses Firebase Phone Auth and is capped at 10 texts a day by default (see [HOSTING.md](docs/HOSTING.md#real-sms-sign-in-firebase)); for more, plug in a DLT-registered SMS provider (see [DEPLOYMENT.md](docs/DEPLOYMENT.md)).
- **Reminders are sent per share.** Someone who owes several people in one group can receive more than one reminder on the same day.
- **Only the group creator** can add or remove members.
- **The in-memory request throttle is per instance.** OTP and receipt-scan limits are stored in Postgres and hold across instances.
- **Indian mobile numbers (+91) and INR only.**
