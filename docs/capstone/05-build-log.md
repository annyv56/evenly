# Step 5: Build it with vibe coding

**Live app:** [FILL: your Vercel address] (works on mobile browsers; installable to the home screen)
**Admin dashboard:** [FILL: your Vercel address]/admin
**Code:** [FILL: your GitHub repository link]

## Tools

| Layer | Tool | Why |
|---|---|---|
| Building | Claude Code (AI coding agent) | Wrote the code, tests and docs from the PRD; I directed scope, reviewed and tested |
| Web app | Next.js + Tailwind, mobile-first | Works in any phone browser; no app store |
| API | NestJS + Prisma | Money rules on the server, not the phone |
| Database | PostgreSQL on Supabase (free) | Reliable, with transactions for money |
| Hosting | Render (API, free) + Vercel (web, free) | Free tiers, deploy on every push |
| Sign-in texts | Firebase Phone Auth | Real SMS codes; free daily allowance |
| Notifications | Web Push | Free phone notifications without an app |
| AI | Google Gemini | Reads receipts into a draft |

## Build log

| Date | What I built | Problem hit (or designed against) | How I handled it |
|---|---|---|---|
| 10 Dec | Clickable UI prototype with mock data | n/a | |
| 10 Dec | Core money logic (amounts in paise, splits, multi-payer allocation), sign-in with one-time codes, groups, invitations, expenses, settlement | Designed against: ₹100 split 3 ways must add up exactly | Work in whole paise; the first share takes the extra paisa (33.34 + 33.33 + 33.33) |
| 10 Dec | Reminder scheduler (days 3/5/7) and notification outbox | Designed against: a restart must not send a reminder twice | Each reminder is recorded once per share and day; repeated runs do nothing |
| 10 Dec | Mobile web app on the real API | | |
| 10 Dec | AI receipt scan with review before saving | Designed against: AI inventing values | Strict schema; unreadable receipts say so instead of guessing; nothing saves without review |
| 10 Dec | Demo mode | No SMS provider yet (Indian SMS needs DLT registration, which takes days) | Codes shown on screen for testing; real SMS added later |
| 11 Dec | Free hosting on Render + Vercel + Supabase | Database connection failed from Render | Used Supabase's Session pooler address and allowed encrypted connections without a certificate file |
| 11 Dec | | Invite links opened a 404 page | The site address setting was still a placeholder; fixed it, and made the app ignore trailing slashes |
| 11 Dec | Part payments | While testing I noticed there was no way to pay only part of what you owe | Pay any amount up to what's owed; when paying one person for several expenses, the oldest are covered first |
| 13 Dec | Free phone notifications | iPhones only allow them for home-screen apps | App explains "Add to Home Screen" on iPhone |
| 14 Dec | Admin dashboard with the capstone scoreboard | Numbers could be inflated by test accounts or backdating | Admin marks test accounts/groups; days counted by entry date; only payer-confirmed money counts |
| 14 Dec | Real SMS sign-in codes (Firebase) | Errors: "operation not allowed", then "billing not enabled" | Turned on Phone sign-in and India in Firebase; Blaze plan needed; error messages now show Firebase's code |
| 14 Dec | Daily cap of 10 texts, extra texts allowed from admin | Codes shown on screen were counted as texts | Count only codes actually texted; texts from earlier tests recorded manually |
| 14 Dec | Funnel, group health, acquisition log and feedback notes in admin | | |
| [FILL] | [FILL: anything after this] | | |

## Screenshots of the working product

From `docs/screenshots/` in the repository:
- Invite preview (no amounts) · Private balance · Pay with UPI · Reported, awaiting confirmation · Payer confirms · Add expense · Receipt scan review · Group page
- Phone notification prompt and settings
- Admin: Scoreboard · Funnel · Groups · Outreach · Sign-in texts

[FILL: add 2–3 screenshots from the live app on your own phone]

## Where AI is used, and why

**In building:** an AI coding agent wrote most of the code, tests and documentation, from my PRD and decisions. I chose the scope and rules, tested on phones with friends, and decided what to change. [FILL: one sentence on what you learned about building this way]

**In the product: receipt scanning, and only that.**
- *Why:* typing an itemised bill is the slowest part of logging an expense, and logging is what keeps a group coming back.
- *What it does:* reads the total, date, merchant and items from a photo into a **draft**.
- *What it never does:* decide who was there, how to split, or save anything. A person reviews and edits every draft. If the receipt can't be read, it says so instead of guessing.
- *Limits:* a daily cap per person; only successful scans count.

**Not used for:** reminders, balances, deciding who owes what, or anything about money movement. Those are fixed rules, so they're predictable and explainable to friends.
