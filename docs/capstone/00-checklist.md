# Evenly capstone: submission checklist

Every **[FILL: …]** needs your real research, groups or numbers. Nothing in these files is invented: if a sentence would need evidence, it is marked.

## Submission package (final guidelines)

| Submit | Name | Where it comes from | Status |
|---|---|---|---|
| Deck PDF | `YourName_Product_Capstone.pdf` | 21 slides in 09-deck-and-loom.md | Slide text ready; **[FILL]** numbers |
| 15-min video, face visible | `YourName_Product_Capstone.mp4` / Loom link | Script in 09 | To record |
| Prototype link | `Prototype_YourName_Product` | The live Evenly app + a demo invite link | **[FILL]** link |
| Supporting artifacts PDF | `Supporting_Artifacts_YourName.pdf` | `python3 docs/capstone/build/supporting.py "Your Name" "https://your-live-link"` | Draft built; needs 30 interviews, 3 conversation screenshots, live dashboard screenshots |

**Biggest gaps against the rubric:** 30 users in the interview log (9 so far, Research is 20%), real scoreboard numbers and OKR actuals (Metrics 10%), and the WTP result (GTM 10%).
Screenshots for the PDF go in `docs/capstone/evidence/` (not committed): `conversation-1.png`, `conversation-2.png`, `conversation-3.png`, `admin-scoreboard.png`, `admin-funnel.png`, `admin-outreach.png`.

## What to submit, and where it is

| Step | Deliverable | File | Status |
|---|---|---|---|
| 1 | Research questions | 01-research.md | Drafted |
| 1 | Conversation summaries with key quotes | 01-research.md | **[FILL]** from your notes |
| 1 | Money map · How groups settle today | 01-research.md | **[FILL]** table ready |
| 1 | 3 sharp insights · Two personas | 01-research.md | **[FILL]** templates ready |
| 2 | 3-sentence problem statement · Why existing tools fall short | 02-problem.md | Drafted, add evidence |
| 2 | Scoreboard definitions · Target segment | 02-problem.md | Done (definitions are what the app measures) |
| 3 | 10–15 features tied to insights · Prioritisation (RICE) | 03-scope.md | Drafted, link insights |
| 3 | v1 / v2 / cut · Cold start · The awkward ask | 03-scope.md | Done (what was built) |
| 4 | 4 journey maps · PRD · 3 wireframes · Design notes | 04-flows-prd.md | Done |
| 5 | Live link · Build log · Screenshots · Where AI is used | 05-build-log.md | Done, add live link |
| 6 | Scoreboard numbers · How measured · Guardrails | 06-metrics-feedback.md | Definitions done, **[FILL]** numbers |
| 6 | Feedback from 3+ groups · Drop-off hypothesis · Next experiment | 06-metrics-feedback.md | **[FILL]** templates ready |
| 7 | GTM plan · Habit loop · Outreach proof · Acquisition log | 07-gtm.md | Drafted, **[FILL]** your outreach |
| 7 | Monetisation hypothesis · Willingness-to-pay test and results | 07-gtm.md | Test designed, **[FILL]** results |
| 8 | Risk table · Trade-offs · Honest reflection · Guardrails | 08-risks.md | Drafted, reflection is yours |
| 9 | Deck (15–20 slides) · Loom walkthrough | 09-deck-and-loom.md | Slide text + Loom script |

## Two-day plan

**Day 1**
1. Mark your own and test accounts in **Admin → Accounts**, and test groups in **Admin → Groups**, so the numbers are real.
2. Put every group you approached into **Admin → Outreach** (including the ones who said no) and link the ones that signed up.
3. Paste your interview notes into 01-research.md (or send them to Claude to cluster; the brief allows AI for clustering and summarising, but the conversations must be real).
4. Message 3 groups for feedback (questions in 06-metrics-feedback.md). Two people per group.
5. Send the willingness-to-pay offer (07-gtm.md) to the organisers of your active groups.

**Day 2**
1. Copy the numbers from **Admin → Scoreboard / Funnel / Outreach** into 06 and 07. Download the CSVs for the acquisition log.
2. Fill the willingness-to-pay results: what people did, not what they said.
3. Write your honest reflection (08) in your own words.
4. Build the deck from 09 and record the Loom (script in 09).

## Exports from the admin dashboard
- **Scoreboard CSV:** Admin → Scoreboard → CSV
- **Acquisition log CSV and Feedback CSV:** Admin → Outreach
- **Weekly trends CSV:** Admin → Funnel → CSV
- **Per-group log CSV (Google Sheets):** Admin → Groups → CSV for Google Sheets
