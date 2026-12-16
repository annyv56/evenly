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

## Competitor analysis

Checked against public help pages and news in December 2026; app features change, so recheck anything you quote on a slide.

| | Splitwise | Google Pay split | PhonePe Split Expense | Paytm Split Bills | WhatsApp + notes / cash | **Evenly** |
|---|---|---|---|---|---|---|
| What it is | Dedicated split app | Split inside a UPI app's group chat | Split inside a UPI app | Split inside a UPI app (launched Aug 2025) | No tool: messages, memory | Web app for settling group spends |
| Split types | Equal, exact, %, shares; several payers | Equal or custom amounts; one payer | Equal or custom; one payer | Equal, exact, shares, %; one payer | Whatever someone works out | Equal, exact, several payers; paise-exact |
| What the friend who owes needs | The Splitwise app or account, then a UPI app to pay (*"an additional app"*, P04) | Google Pay | PhonePe | Paytm (to pay in-app) | Nothing | **Any UPI app.** Opens a link, verifies with one code; no install, no password |
| Paying back | Record a payment; money moves in another app | Pay button right there | Pay button right there (*"far more easier"*, P04) | Pay in-app; cash or other UPI can be recorded | Separate UPI transfer | Opens UPI with payee and exact amount; "I have paid" |
| Reminders | Sent by the payer | Manual "Send reminder", pressed by the payer (*"this guy is not sleeping and expecting me to pay"*, P04) | Notification when the split is created | Tracks who has paid | The payer asks in the group, in public | **Automatic, private, days 3, 5 and 7, then stop.** The payer never asks |
| Who sees who owes | Group members | Group members | Group members | Group members | Whole WhatsApp group | **Only the two people involved** |
| Proof it was paid | Either side can record | Payment is in-app | Payment is in-app | Payment in-app or recorded | Word of mouth | The person who was paid confirms |
| Receipts | Itemise/scan (Pro for some features; sources conflict) | No | No | No | Photo of the bill | AI scan to a draft, always reviewed |
| Price | Free with a daily expense limit (reported 3–5/day); Pro paid | Free | Free | Free, unlimited entries | Free | Free core; paid scans to be tested |

**Where Evenly fits:** UPI apps already make *paying* easy and free, and Splitwise makes *maths* easy. Nobody takes away the part people hate: *asking again* (insight 1). Evenly's bet is scheduled private reminders, a link any UPI app can pay from, and payer-confirmed settlement.
**Where competitors win (say this before the jury does):** they're already installed and trusted; the friend pays without leaving the app; Google Pay and PhonePe could add scheduled reminders. Evenly's answer: it works across all UPI apps in one group, and it's built around the person being reminded never feeling chased.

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
