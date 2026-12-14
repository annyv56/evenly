# Hosting Evenly for free (Supabase + Render + Vercel)

This sets up a **demo deployment**:
- Sign-in codes are shown on screen, not sent by SMS.
- Reminders appear in the app's notification inbox.
- Receipt scanning uses Gemini.

Use test data only: demo mode does not prove that someone owns the phone number they sign in with.

```
Phone ──▶ Vercel (web app) ──/api──▶ Render (API + reminder loop) ──▶ Supabase (Postgres)
```

Total time: about 30 minutes. You need four things ready:

1. **Supabase connection string.** In your project, open **Connect** and copy the **Session pooler** string.
   - Replace `[YOUR-PASSWORD]` in it with your database password.
   - Add `?sslmode=require` at the end. If the string already contains a `?`, add `&sslmode=require` instead.
2. **Supabase certificate (optional).** If your dashboard has a **Download certificate** button (usually under the database SSL settings), download it and open the file in a text editor. You'll paste its whole contents, including the `-----BEGIN CERTIFICATE-----` and `-----END CERTIFICATE-----` lines. If you can't find it, skip it: the connection is still encrypted, just without checking Supabase's identity.
3. **A new Gemini API key** from Google AI Studio. Delete the old key that was shared in chat.
4. Your GitHub repository, `annyv56/evenly`, which already has the code.

Never paste these values into chats, issues or code. They go only into the Render and Vercel settings pages.

## 1. Render: API (about 10 minutes)

1. Sign in at render.com with GitHub.
2. Choose **New → Blueprint** and select the `annyv56/evenly` repository. Render reads `render.yaml` from the repo.
3. Render asks for the values marked as secret:

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | the Supabase connection string from step 1 above |
   | `DATABASE_CA_CERT` | the certificate file's full contents, or leave it empty if you don't have it |
   | `AI_API_KEY` | your new Gemini key |
   | `FRONTEND_BASE_URL` | `https://placeholder.vercel.app` for now. You'll fix this in step 3. |
   | `CORS_ORIGINS` | the same placeholder |

   `APP_SECRET` is generated automatically. Everything else is already filled in.
4. Click **Apply**. The first build takes a few minutes.
5. When it shows **Live**, copy the service address, for example `https://evenly-api.onrender.com`. Then open `https://evenly-api.onrender.com/api/v1/health` in your browser. It should show `{"status":"ok"}`.

If the deploy fails, open the service's **Logs** and look for the first red line. "Invalid configuration" lists exactly which setting is wrong.

## 2. Vercel: web app (about 5 minutes)

1. Sign in at vercel.com with GitHub.
2. Choose **Add New → Project** and import `annyv56/evenly`.
3. Set **Root Directory** to `apps/web`. Leave the framework as Next.js; the build commands come from `apps/web/vercel.json`.
4. Under **Environment Variables**, add `API_INTERNAL_URL` with the Render address from step 1, without a trailing slash: `https://evenly-api.onrender.com`.
5. Click **Deploy**. When it finishes, copy your site address, for example `https://evenly-abc.vercel.app`.

## 3. Connect them (about 2 minutes)

On Render, open the `evenly-api` service, then **Environment**. Set both `FRONTEND_BASE_URL` and `CORS_ORIGINS` to your Vercel address, then save. Render redeploys automatically. This makes invitation links point to your site.

## 4. Keep the API awake (optional, about 3 minutes)

Free Render services go to sleep after a period without traffic. The first visit then waits up to about a minute, and reminders only go out while the service is awake.

To avoid this, create a free monitor at an uptime service such as UptimeRobot or cron-job.org:
- **URL:** `https://evenly-api.onrender.com/api/v1/health`
- **Interval:** every 10 minutes

One service awake all month fits within Render's free monthly hours.

## Admin dashboard

On Render, open `evenly-api` → **Environment**, add `ADMIN_PASSWORD` with a long password of your own (at least 12 characters), and save. Then open `https://<your-vercel-address>/admin`.

- **Scoreboard:** the three capstone numbers, how each is measured, leading indicators and guardrails. **CSV** downloads it.
- **Groups:** the acquisition log, one row per group, with **CSV for Google Sheets**. Tick **Test group** for dummy groups.
- **Accounts:** tick your own and test accounts so they don't count.

## Phone notifications (already on)

Nothing to set up: push notifications are free and use keys derived from `APP_SECRET`. Each person turns them on for their own phone in **Profile → Phone notifications** (or from the card on the Alerts page), and can send themselves a test notification there.

- **Android (Chrome, Samsung Internet, Edge, Firefox):** works straight from the browser.
- **iPhone (iOS 16.4 or later):** open the site in Safari, tap Share → **Add to Home Screen**, then open Evenly from the home screen and turn notifications on there. Safari tabs can't receive them.

Reminders and payment updates arrive while the Render service is awake, so the keep-awake monitor in step 4 also keeps notifications on time.

## 5. Try it

1. Open your Vercel address on your phone and sign up; the code appears on screen.
2. Create a group, invite a second number, and open the invite link in another browser.
3. Add an expense, report the payment, and confirm it.

## Updating later

Every push to `main` on GitHub redeploys both Render and Vercel automatically. Database migrations run on each Render start.

## Moving beyond the demo

When you have an SMS provider (with DLT registration in India):
- Change `OTP_PROVIDER` and `NOTIFICATION_PROVIDER` on Render.
- Remove `DEMO_MODE`.

[DEPLOYMENT.md](DEPLOYMENT.md) covers the details.
