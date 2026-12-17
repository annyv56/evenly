# Features & prioritisation

## How I chose what to build

I listed 15 features, each tied to something I heard in research. I then scored them with RICE, judging each one mainly on how much it would move the scoreboard, and most of all the settlement rate: money actually paid back and confirmed within 7 days.

- **Reach:** people likely to use it in a month across the test groups (my estimate)
- **Impact:** how much it moves the scoreboard, from 0.25 (minimal) to 3 (massive)
- **Confidence:** how sure I am, based on how many interviews pointed to it
- **Effort:** build days it took (or would take)
- **RICE score** = Reach × Impact × Confidence ÷ Effort

## The 15 features and where each came from

| # | Feature | What I heard in research |
|---|---|---|
| 1 | Private reminders on days 3, 5 and 7, then stop | Asking again is the hard part (Benazir, Mahima, Akshat, Tanisha). A reminder a friend presses feels pushy (Yathin) |
| 2 | Pay with UPI in two taps, payee and amount filled in | People who owe want the pay button they already have (Yathin) and no extra steps (Tanmay) |
| 3 | Payer confirms the money arrived | Nobody checks bills today (Akshat); "who paid what" turns into arguments (Yathin) |
| 4 | Invite link with a one-time code, no app or password | Won't install another app (Tanmay); Splitwise is "an additional app" (Yathin) |
| 5 | Private balances: you see only your own share | Payers protect the relationship (Benazir); no public list of who owes (Tanisha, Jaish) |
| 6 | Equal, exact and multi-payer splits | Splits by who took part (Mahima, Ankit); several payers on a trip (Yathin, Neelam); equal stays the default (Benazir) |
| 7 | Real SMS sign-in | Only the owner of a number should ever see that person's balance |
| 8 | Pay everything to one person in one go | Several bills and payers on one trip (Yathin, Neelam) |
| 9 | Part payments: change the amount before paying | Akshat's colleague was partly waiting for his salary; paying some now beats paying nothing |
| 10 | Phone notifications | Requests get buried (Tanmay); Akshat wanted an app that "keeps reminding the other person" |
| 11 | AI receipt scan, always reviewed before saving | Bills uploaded "all together" later (Akshat, Neelam); small ones forgotten (Tanisha) |
| 12 | WhatsApp reminders | Groups already coordinate on WhatsApp (Benazir, Ankit) |
| 13 | Itemised split from a receipt ("who had what") | Drinks and veg/non-veg split apart (Yathin, Ankit) |
| 14 | Scan packs / trip pass (paid) | A way to charge organisers, not the friend who owes |
| 15 | Leaderboard of who pays back fastest | Would shame people; Tanisha and Jaish don't want public lists |

## RICE scores

| Feature | Reach | Impact | Confidence | Effort (days) | RICE | Moves |
|---|---|---|---|---|---|---|
| Pay with UPI in two taps | 40 | 3 | 80% | 0.5 | **192** | Settlement rate |
| Payer confirms receipt | 40 | 2 | 90% | 0.5 | **144** | Settlement rate (it's what counts) |
| Private reminders 3/5/7 | 40 | 3 | 70% | 1 | **84** | Settlement rate |
| Invite link + one-time code | 40 | 3 | 70% | 1 | **84** | Users onboarded |
| Private balances | 40 | 1 | 80% | 0.5 | **64** | Trust (guardrail) |
| Equal, exact, multi-payer splits | 40 | 2 | 80% | 1 | **64** | Repeat transactions |
| Real SMS sign-in | 40 | 1 | 80% | 1 | **32** | Users onboarded, trust |
| Pay everything to one person | 20 | 1 | 60% | 0.5 | **24** | Settlement rate |
| Part payments | 15 | 1 | 60% | 0.5 | **18** | Settlement rate |
| Phone notifications | 30 | 1 | 50% | 1 | **15** | Settlement rate |
| AI receipt scan | 20 | 1 | 50% | 1 | **10** | Repeat transactions |
| WhatsApp reminders | 40 | 1 | 40% | 3 | **5** | Settlement rate |
| Itemised receipt split | 15 | 1 | 40% | 2 | **3** | Repeat transactions |
| Scan packs / trip pass | 10 | 0.5 | 30% | 2 | **0.8** | Revenue (not the scoreboard) |
| Leaderboard | — | — | — | — | Not scored | Cut before scoring |

## What I built, what waits, and what I cut

**v1, built and live (features 1–11):** the smallest set where a whole group can go from the bill to a confirmed payment without anyone asking anyone. The top six are the loop itself; take any one away and it breaks. The rest were cheap (half a day to a day each) and each removes one specific reason money gets stuck:
- **Part payments** scored low on reach, but someone who can only pay half shouldn't end up paying nothing. The friend edits the amount before paying, and Evenly keeps track of what's left.
- **AI receipt scan** scored low, but it's the one thing that makes logging faster, and the one person who tried it liked how easy it was. The AI only reads the receipt; it never decides who took part or how to split.

**v2, later (features 12–14):** WhatsApp reminders cost money per message and take the longest to build. Itemised splits matter for drinks and veg/non-veg, but equal or exact amounts already cover most bills. The paid packs come only after a willingness-to-pay test, because two people in research said they wouldn't pay for anything more.

**Cut on purpose:**
- **Leaderboard of who pays fastest:** it shames people, which is the opposite of what Evenly is for.
- **A "write off" button that counts as settled:** it would make the settlement rate look better without anyone paying.
- **A wallet or in-app payments:** Evenly never holds money. UPI goes straight between friends.
- **Late fees or interest:** that turns friends into lenders.
