# Step 3: Product scope & feature decisions

## Feature list (15), each tied to an insight

Replace "Insight #" with the numbered insights from Step 1 (or the quote that drove it).

| # | Feature | Insight it answers | Status |
|---|---|---|---|
| 1 | **Private reminders on days 3, 5 and 7, then stop**, sent by Evenly, never by the payer | Insight 1: the pain is asking again (P01, P02, P03, P05); a friend-triggered reminder feels personal (P04). P09 would prefer one reminder: test fewer | Built |
| 2 | **Pay with UPI in two taps:** opens the UPI app with the payee and exact amount filled in; copy-UPI-ID fallback | Insight 2: occasional members let it slide (P01, P03); people who owe prefer the payment app's own pay button (P04) | Built |
| 3 | **Payer confirms receipt:** "I have paid" waits for the person who was paid to confirm | Trust: nobody checks bills today (P03); post-trip disputes over who paid what (P04) | Built |
| 4 | **Invite by link, verified with a one-time code:** the friend joins without creating an account or password | Insight 2: people who owe won't install another app (P06) or use *"an additional app"* (P04) | Built |
| 5 | **Private balances:** each person sees only what they owe or are owed; no group leaderboard | Payers protect the relationship (P01); no public list of who owes (P05, P09) | Built |
| 6 | **Equal, exact and multi-payer splits** with paise-exact rounding | Insight 3: splits by who took part (P02, P07); several payers on a trip (P04, P08); equal stays the default (P01) | Built |
| 7 | **Part payments:** pay some now, the rest stays owed and reminders continue | Second-hand: salary arriving late (Akshit) [FILL: confirm] | Built |
| 8 | **Receipt scan with AI**, reviewed by a person before saving | Insight 3: bills added later, all together (P03, P08); small ones forgotten (P05) | Built |
| 9 | **"Pay everything to one person"** in one report | Insight 3: several bills and payers on one trip (P04, P08) | Built |
| 10 | **Phone notifications** (free, no app install) | Insight 1: P03 asked for automatic reminders; requests buried among notifications (P06) | Built |
| 11 | **Real SMS sign-in** with a daily cap (Firebase) | Trust: only the real owner of a number can see their balance | Built |
| 12 | **Itemised split from a receipt** ("who had what") | Insight 3: activities, drinks, veg/non-veg split by who had them (P02, P04, P07) | v2 |
| 13 | **Trip pass / scan packs** (paid) | [FILL: willingness-to-pay test] | v2 (test first) |
| 14 | **WhatsApp reminders** | Groups already coordinate on WhatsApp (P01, P07) | v2 |
| 15 | **Group leaderboard of who pays back fastest** | Would shame people; P05 and P09 don't want public lists | Cut |

Also cut: in-app wallet or payments (the brief forbids holding money), interest or late fees, a "write off" button that marks money settled without payment.

## Prioritisation (RICE)

Reach = people affected per month in the test groups; Impact 0.25–3 on the scoreboard; Confidence %; Effort in build-days.
**Reach and Confidence are estimates; adjust them to your research.** Effort is what it actually took.

| Feature | Reach | Impact | Confidence | Effort (days) | RICE | Scoreboard metric it moves |
|---|---|---|---|---|---|---|
| Pay with UPI in two taps | 40 | 3 | 80% | 0.5 | 192 | Settlement rate |
| Payer confirms receipt | 40 | 2 | 90% | 0.5 | 144 | Settlement rate (it's what counts) |
| Private reminders 3/5/7 | 40 | 3 | 70% | 1 | 84 | Settlement rate |
| Invite link + one-time code | 40 | 3 | 70% | 1 | 84 | Users onboarded |
| Private balances | 40 | 1 | 80% | 0.5 | 64 | Trust / guardrail |
| Equal, exact, multi-payer splits | 40 | 2 | 80% | 1 | 64 | Repeat transactions |
| Part payments | 15 | 1 | 60% | 0.5 | 18 | Settlement rate |
| Phone notifications | 30 | 1 | 50% | 1 | 15 | Settlement rate |
| Receipt scan with AI | 20 | 1 | 50% | 1 | 10 | Repeat transactions |
| Itemised split from receipt | 15 | 1 | 40% | 2 | 3 | Repeat transactions |
| WhatsApp reminders | 40 | 1 | 40% | 3 | 5 | Settlement rate (cost per message) |

## v1 / v2 / cut

**v1 (built, live):** groups and invite links, one-time-code verification, equal/exact/multi-payer splits, private balances, UPI payment, "I have paid" + payer confirmation, part payments, reminders on days 3/5/7, in-app and phone notifications, AI receipt scan with review, admin scoreboard.
*Why:* this is the smallest set where a whole group can go from bill to confirmed payment without anyone asking anyone. Remove any one and the loop breaks.

**v2:** itemised receipt splits, trip pass / scan packs, WhatsApp reminders, recurring shared expenses, statements/export for users.
*Why later:* they make the loop nicer or pay for it, but the scoreboard first depends on the loop working at all.

**Cut:** wallets and in-app payments (brief forbids holding money), leaderboards and public debt lists (shame), interest or late fees (lending, and hurts trust), write-offs that count as settled (would inflate the settlement rate).

## The cold start

**Useful to the first person alone:** the person who paid can create the group, add friends by name and number, and log the expense straight away; Evenly works out every share immediately, even before anyone has joined. Reminders start only once a friend has joined and verified their number.

**What makes the second person join:** the invite link. It shows who invited them and to which group, but **no amounts** until they verify their number with a one-time code. Once verified they see only their own balance, and a single button to pay it. No password, no profile to fill in first.

## The awkward ask: where we drew the line

- **Evenly asks, not the payer.** The app sends private reminders to the person who owes: a gentle one on day 3, "still pending" on day 5, and a final one on day 7. Then it **stops**. No escalation, no daily nagging.
- **Only the two people involved see it.** No group-wide "X owes Y" messages, no rankings, no notifications to other members.
- **Reporting is not settling.** "I have paid" pauses reminders; only the person who was paid can confirm. If they say it didn't arrive, reminders resume at the next checkpoint without catching up.
- **Why here:** three reminders over a week is enough for "I forgot" (Benazir's and Akshit's payers stopped or felt awkward after 2–3 asks) without becoming chasing. After day 7 the balance stays visible, but it's between friends again.

Reminder wording (as built):
- Day 3: *"Your share of ₹X to [name] is still pending. You can review the details and settle whenever you're ready."*
- Day 5: *"Your share of ₹X to [name] is still pending. You can complete your payment whenever convenient."*
- Day 7: *"This is the final reminder for your share of ₹X to [name]. Your balance will stay visible in Evenly until it's settled."*
