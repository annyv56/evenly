# Fixes for "Evenly- Capstone" (your merged Notion document)

Work top to bottom. Each fix says what to delete, or what to paste in place of what.

## 1. Delete the sections that appear twice

When the two files were merged, most of the research ended up in the document twice (pages 6–12 repeat pages 1–5). Keep the **first** copy of each and delete these second copies:

- **"Market & user research"** heading and **"Major Research questions"** with its 7 questions (same as "Questions we asked")
- The second **"The money map"** table (the one with a "Car rental on a day trip" row)
- The second **"How groups settle today"** table (the one with an "Evidence" column)
- **"3 sharp insights"** (same as "3 key insights")
- **"Counter-evidence to keep"** (same as "What argues against us")
- The second **"Persona 1: Rohan"** and second **"Persona 2: Kabir"**

**Keep "Conversation summaries with key quotes".** It isn't repeated anywhere; it's your raw research notes. Move it to the end of the research part, just before "Metrics and Dashboard log", and rename it **"Raw research notes"**.

## 2. "Who we spoke to": replace the paragraph

Your current text has typos ("coversation", "much new themes") and says the other 10 were added "later in my notes".

> 19 people across friend groups, family circles, trip groups and colleagues. The 9 conversations below are documented in full. The other 10 were shorter, casual conversations; they raised the same points as these 9 and didn't add new themes.

## 3. Raw research notes: rename the last five headings

They still say "(notes)". Replace each heading:

| Current heading | Replace with |
|---|---|
| P05 · The frequent organiser (notes) | P05 · Tanisha: frequent organiser, 8–10 friends |
| P06 · Rarely pays upfront (notes) | P06 · Tanmay: rarely pays upfront |
| P07 · Fairness-conscious (notes) | P07 · Ankit: fairness-conscious |
| P08 · Multi-payer trip group (notes) | P08 · Neelam: trip group of 5–6 friends |
| P09 · Privacy-conscious (notes) | P09 · Jaish: privacy-conscious, small friend group |

## 4. Small text fixes

- **Persona 1, "Built from":** change **"Neel"** to **"Neelam"**.
- **"From the conversations some Evidences:"** change to **"From the conversations"**.
- **Akshat vs Akshit:** your document says Akshat, so I've used Akshat in the deck and script too. If it's actually Akshit, change it everywhere.

## 5. Add the part-payment finding

Paste this right after insight 3 (before "What argues against us"):

> **A smaller finding: people sometimes have only part of the money**
> Akshat felt his colleague was partly waiting for his salary to come in before paying. When someone can't pay the whole amount, it's easy to pay nothing and then forget about it.
> *So what:* let the friend change the amount and pay part of it now. The app tracks what's left and keeps reminding only for that, so nobody has to work out the maths.

## 6. Metrics and Dashboard log: replace the table

The pasted CSV counts your two test groups ("Users onboarded 6", "Excluded: 0 accounts, 0 groups"). Your deck says 5, so a reviewer will notice the mismatch. Replace the whole table with this, and keep the screenshots below it:

> Numbers from Evenly's admin dashboard on 17 Dec 2026, with the two test groups ("Test" and "test 2") left out. The screenshots below were taken before those groups were marked as test, so they show slightly higher numbers.
>
> | Metric | Value | How it is measured |
> |---|---|---|
> | Users onboarded | 5 | Real people who joined a real group and are part of at least one shared expense, as a payer or as someone who owes. Each person counts once. |
> | Repeat groups | 1 (The Trippers) of 3 real groups with a shared expense | Real groups with shared expenses entered on at least 2 different days (India time). |
> | Settlement rate | Too early | Share of money owed (by value) that the person owed confirmed receiving within 7 days. It only counts expenses at least 7 days old, and the oldest is from 11 Dec. |
> | Invited friends who joined | 4 of 6 | Friends invited to real groups who joined |
> | Groups where a second person joined | 3 of 5 | Real groups where someone besides the creator joined |
> | Phone notifications on | 0 of 5 | Onboarded people who allowed phone notifications |
> | "I have paid" marked not received | 0% | Guardrail: disputes between friends |
> | People who left a group | 0 | Guardrail: friction |
> | Private reminders sent | 3 | At most 3 per amount owed (days 3, 5, 7) |
>
> **By group:** "<3" is fully settled. The Trippers came back on a second day and have ₹966 still open. In Doomsday, ₹3,200 is waiting because the friend never joined.

## 7. Still missing from the Supporting Artifacts list

The submission asks for these, and your document doesn't have them yet:

- **North Star and OKR table:** paste the "North Star Metric" and "OKRs" sections from `2-okrs-metrics-raw-notes.md` (the actual numbers are now filled in).
- **Features and prioritisation (RICE):** paste `4-features-and-prioritisation.md`.
- **UX flow + prototype link + annotated screens:** the prototype link is https://evenly-azure.vercel.app. For the flow and annotated screens, the earlier Supporting Artifacts PDF has both (sections 4 and 5); a screenshot of those pages works.
- **Acquisition log:** the Outreach CSV table with the one-line summary above it.
