# Step 2: Frame the problem

## Problem statement

> Draft in the brief's format. Check every claim against your research and replace the bracketed evidence.

**Friends in India who split outings over UPI** need shared money settled within days without anyone having to chase, **but currently** the person who paid has to do the maths, ask each friend, and keep track of who has paid, and most avoid asking. **This causes** small amounts to stay unpaid for weeks, the same person to keep paying and chasing, and quiet resentment inside the group [FILL: evidence, e.g. "X of Y people had money unsettled for more than a week"]. **We will solve this by** recording who paid and who owes in one place, sending private, gentle reminders on the app's behalf, opening UPI with the exact amount, and asking the person who was paid to confirm, so nobody has to ask and every payment is visible to the two people involved.

## Why existing tools fall short

| What groups use today | What breaks (from research) | What Evenly does differently |
|---|---|---|
| Mental tally / WhatsApp message with the total | [FILL: what you heard] | One record of who paid and who owes, kept by the app |
| UPI collect requests | [FILL] | No request from the payer; the app reminds privately, on days 3, 5 and 7 only |
| Splitwise or similar apps | [FILL: why they stopped] | The friend who owes joins from a link with one code, sees only their own balance, and pays in two taps with UPI |
| Asking in person | [FILL] | Nobody has to ask; reminders come from Evenly, never from the payer |

## Target user segment

**Primary:** friend groups of 3–8 people, aged roughly 18–30, in Indian cities, who go out together at least twice a month and already pay each other over UPI (college friends, flatmates' social plans, office lunch groups, trip groups).
[FILL: confirm or adjust from who you actually spoke to and who used the app]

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
