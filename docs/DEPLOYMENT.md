# Deploying Evenly

Evenly runs as three processes plus Postgres:

| Process | Command | Scale |
|---|---|---|
| API | `npm run start -w @evenly/api` (port `PORT`, default 4000) | 2+ instances behind a load balancer |
| Worker | `npm run worker -w @evenly/api` | 1–2 instances; running several is safe |
| Web | `npm run start -w @evenly/web` (port 3000) | 2+ instances |
| PostgreSQL 16 | managed (e.g. RDS, Cloud SQL, Neon) | automated backups and point-in-time recovery |

Only the web app needs to be public. Set `API_INTERNAL_URL` on the web app to the API's private address; the browser always talks to the web origin.

## Before the first production deploy

1. **Sign-in codes and notifications.** At startup the config refuses `OTP_PROVIDER=dev`, `NOTIFICATION_PROVIDER=dev` and `EXPOSE_DEV_OTP` when `NODE_ENV=production`. Pick one:

   **Demo deployment, no SMS (free).** Set `OTP_PROVIDER=screen`, `NOTIFICATION_PROVIDER=inapp` and `DEMO_MODE=true`. Codes are shown on screen, and reminders and updates go only to the in-app inbox. All other rules still apply: OTP expiry and limits, invitations tied to a number, creditor-only confirmation. But phone ownership is not verified, so use test data only.

   **Real SMS codes, small scale (free tier): Firebase Phone Auth.** Set `OTP_PROVIDER=firebase`, `FIREBASE_PROJECT_ID`, `FIREBASE_API_KEY` (optionally `FIREBASE_APP_ID`, `FIREBASE_AUTH_DOMAIN`) and `NOTIFICATION_PROVIDER=inapp`; `DEMO_MODE` is not needed. The browser asks Firebase to text the code and checks it; the API then verifies Firebase's signed ID token (issuer, audience, signature, `phone` sign-in, signed in within the last 10 minutes) and that its number matches the number being signed in. Evenly's own limits still apply, plus `FIREBASE_DAILY_SMS_LIMIT` (default 10 per India-time day) so the free quota is never exceeded. Setup steps are in [HOSTING.md](HOSTING.md#real-sms-sign-in-firebase). Reminders still go to the in-app inbox and phone notifications, not SMS.

   **Real users: an SMS/WhatsApp provider.**
   - Implement the `OtpProvider` interface (`apps/api/src/auth/otp.provider.ts`) and the `NotificationSender` interface (`apps/api/src/notifications/sender.ts`) for your provider, for example MSG91, Gupshup or Twilio.
   - Add each one as a new enum value in `config.ts`.
   - Indian SMS requires DLT registration of the sender ID and every message template, including the OTP and reminder copy in `reminders/reminder-copy.ts`. This takes days, so start early.
   - Throw `TemporaryDeliveryError` for retryable failures, so the outbox retries them.
2. **Secrets.** Generate `APP_SECRET` with at least 32 random bytes. Rotating it only invalidates OTP codes that are still pending; sessions and invitation links keep working. Keep it, `DATABASE_URL` and `AI_API_KEY` in your platform's secret manager, never in the repo or images.
3. **AI (optional).** Set `AI_PROVIDER=gemini` (default model `gemini-3.5-flash`, with `gemini-3.5-flash-lite` as fallback when busy) or `AI_PROVIDER=anthropic` (default `claude-opus-5-5`), plus `AI_API_KEY`. `AI_DAILY_LIMIT_PER_USER` defaults to 30. Leave `AI_BASE_URL` unset. When AI is off, the scan button is hidden and everything else works.

## Hosting-specific settings

| Variable | Purpose |
|---|---|
| `DATABASE_CA_CERT` | PEM certificate of the database's CA (for example Supabase's). The server certificate is verified against it. Without it, `sslmode=require` uses Node's default trust store, which does not include Supabase's CA. |
| `DATABASE_SSL_NO_VERIFY` | Used only when `DATABASE_CA_CERT` is empty: the connection stays encrypted but the server certificate is not checked. Set by `render.yaml` for the demo; supply the CA certificate to verify. |
| `DATABASE_POOL_SIZE` | Connections per process (default 10). Keep it low on small hosted poolers. |
| `TRUST_PROXY_HOPS` | Reverse proxies in front of the API (default 1; use 2 for Vercel rewrite → Render), so rate limits see the visitor's IP. |
| `OTP_IP_LIMIT_PER_HOUR` | OTP requests per IP per hour (default 20). Per-number limits always apply. |
| `ADMIN_PASSWORD` | Turns on the admin dashboard at `/admin` (scoreboard, per-group acquisition log, CSV export, marking own/test accounts). At least 12 characters. Unset: the dashboard is off and its pages return 404. Changing it signs admins out. |
| `PUSH_ENABLED` | Phone notifications through Web Push (default `true`). Free; needs no account or extra keys. |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Optional. Push signing keys. If unset, they are derived from `APP_SECRET`, so changing `APP_SECRET` means people must turn notifications on again. Generate fixed ones with `npx web-push generate-vapid-keys`. |
| `VAPID_SUBJECT` | Optional contact for push services (`https://…` or `mailto:…`). Defaults to `FRONTEND_BASE_URL`. |
| `RUN_WORKER_IN_API` | Runs the reminder and notification loop inside the API process, for hosts without background workers. |

## Environment

API (`apps/api/.env.example` lists all of them):

```
NODE_ENV=production
DATABASE_URL=postgresql://…?sslmode=require
APP_SECRET=…
FRONTEND_BASE_URL=https://evenly.example     # used in invitation links
CORS_ORIGINS=https://evenly.example
OTP_PROVIDER=<your provider>        # or: firebase (real SMS, small scale) | screen (demo)
NOTIFICATION_PROVIDER=<your provider>  # or: inapp  (demo)
# DEMO_MODE=true                     # required with OTP_PROVIDER=screen
# ADMIN_SMS_TAB=false                 # hide the Sign-in texts tab in /admin (limit still applies)
# FIREBASE_PROJECT_ID / FIREBASE_API_KEY / FIREBASE_APP_ID / FIREBASE_DAILY_SMS_LIMIT=10   # with firebase
REMINDER_TIMEZONE=Asia/Kolkata
REMINDER_LOCAL_HOUR=10
AI_PROVIDER=gemini|anthropic|none
AI_API_KEY=…
```

Web:

```
API_INTERNAL_URL=http://evenly-api.internal:4000
```

## Release steps

1. Build:

   ```bash
   npm ci && npm run build
   ```

2. Apply database migrations once per release, before starting the new API version:

   ```bash
   npm run db:migrate -w @evenly/api
   ```

   Migrations are additive. Some constraints and triggers are hand-written SQL inside the migration files; don't regenerate those files.

3. Roll the API and worker, then the web app. The health check is `GET /api/v1/health`.

## Operations

- **TLS** terminates at the load balancer. The API sets `trust proxy` so rate limits see client IPs; make sure the proxy sets `X-Forwarded-For`.
- **Logs** never contain OTP codes in production, full phone numbers (they are masked), invitation tokens, balances or receipt contents. Keep it that way when adding providers.
- **Monitoring.** Alert on:
  - `notification_deliveries` with `status='FAILED'`, or a growing `PENDING` backlog;
  - the worker process being up (it logs at start and stop, and on every tick that does work; use your platform's process health check);
  - 5xx rate;
  - `AI_UNAVAILABLE` responses.
- **Backups.** `settlements` and `audit_logs` are append-only and are the financial record; include them in retention policies.
- **Scaling the request throttle.** The per-route throttle is in memory, so each instance counts separately. Use a shared store (Redis) for it when running many API instances. OTP and AI limits are already stored in Postgres.
- **Queue.** Reminders and notifications use Postgres (`SKIP LOCKED`), which is fine at this scale. To move to SQS or similar, replace the outbox claim loop in `notifications/delivery.service.ts`; the idempotency keys stay the same.
