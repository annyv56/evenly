# Step 2: Frame the problem

## Problem statement

> Draft in the brief's format. Check every claim against your research and replace the bracketed evidence.

**People in India who pay upfront for group outings, trips and work travel** need everyone's share paid back within days without having to ask more than once, **but currently**, even with apps that do the maths, the payer has to keep reminding whoever hasn't paid, usually someone outside the close circle, and after two or three tries they either give up or start to resent it. **This causes** money to go unpaid for months, the same person to keep paying and chasing, and friendships to cool (every payer we spoke to who had to chase money, P01, P02, P03 and P05, described asking again as the hard part, not the maths; one group has let an amount go unpaid for a year rather than ask again; and people who owe say a reminder from a friend feels personal, P04 and P09). **We will solve this by** having Evenly do the reminding: private, gentle reminders on days 3, 5 and 7, a link that opens UPI with the exact amount, and a confirmation from the person who was paid, so nobody has to ask a friend for money twice.

## Why existing tools fall short

| What groups use today | What breaks (from research) | What Evenly does differently |
|---|---|---|
| Google Pay split + WhatsApp message | Works in close groups (paid in 2–3 days), but when someone ignores it, the payer has to ask again and gives up: *"We felt uncomfortable doing that again and again."* (Benazir) | No request from the payer; Evenly reminds privately on days 3, 5 and 7, then stops |
| Splitwise | Does the maths in a few taps, but *"getting payments from the other person"* is still the payer's job (Akshit); extra screens before adding an expense (Mahima, unclear transcript) | The reminding is done by the app; the friend who owes joins from a link with one code and pays in two taps with UPI |
| Notes app, then add it all later | Expenses added hours or days later; nobody checks the bill (Akshit) | Receipt scan turns a photo into a draft; the expense date can be set to when it happened |
| Cash | Nobody remembers how much later (Mahima) | Any payment, cash included, can be reported and confirmed by the person who was paid |

## Target user segment

**Primary:** groups of 3–10 people in India, mostly in their 20s, who already pay each other over UPI **and include people outside the closest circle**: trip groups, colleagues on work travel or team lunches, and friend groups with occasional members.
**Why not every friend group:** in our interviews, a tight group already settles within 2–3 days with Google Pay split (Benazir). Unpaid money sat with occasional members and colleagues, so that's where Evenly adds the most.
[FILL: adjust after the remaining interviews]

**Who we design for first:** the person who usually pays. They feel the problem most and bring the group in. **Who decides whether it works:** the friend who owes. If paying back isn't effortless for them, the settlement rate doesn't move.

**Not for:** rent and landlord payments, business or vendor billing, personal budgeting, lending (out of scope in the brief).

## The scoreboard: definitions used in the product

These are exactly what the admin dashboard computes.

**Shared rules that stop inflation**
- Own accounts, test accounts and dummy groups are marked in the admin dashboard and left out of every number.
- Only **shared expenses** count: not cancelled, and at least one person owes someone else. A payer covering only themselves doesn't count.
- Days are counted by **when an expense was entered** (India time), not the date someone typed, so backdating can't create a second day.
- **Settled** means the person who was owed confirmed receiving it. Reporting "I have paid" is not enough. Evenly never marks anything settled on its own, and there is no "write off" button.

| Metric | Definition |
|---|---|
| **Users onboarded** | Real people who joined a real group through the app and are part of at least one shared expense in it, as a payer or as someone who owes. Each person counts once. |
| **Repeat transactions** | Real groups with shared expenses entered on at least 2 different days (India time). |
| **Settlement rate** | Of the money owed on shared expenses at least 7 days old, the share (by value) the person owed confirmed receiving within 7 days of the expense being entered. Expenses deleted more than a day after entry stay in as unpaid, so deleting debts can't raise the rate. Expenses younger than 7 days are shown separately, not in the rate. |

## Behaviour change

- **For the friend who owes:** pay back within a few days of the outing, from the reminder, instead of "later". The reminder opens their own balance and UPI with the exact amount.
- **For the person who paid:** stop chasing. Log the expense once, then let the app remind; confirm when the money arrives.
- **For the group:** log the next outing in the same group, so Evenly becomes "how we split", not a one-off.

The settlement rate moves only if the first behaviour changes; repeat transactions move only if the third does.
