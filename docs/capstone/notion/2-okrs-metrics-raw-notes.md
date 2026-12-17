# OKRs, metric dashboards & raw research notes

## North Star Metric

**₹ settled within 7 days, per week**: money owed on shared expenses that the person who was paid confirmed receiving within 7 days, counting real groups only.

Why this metric:
- It's the value for both sides: the payer gets their money without asking, and the friend who owes has cleared it.
- It can't be inflated: "I have paid" alone doesn't count, deleting an expense doesn't help, and nothing can be written off.
- It only grows if the three scoreboard numbers grow.

| Input metric | How it moves the North Star |
|---|---|
| Users onboarded | More people with money to settle |
| Repeat transactions (groups with expenses on 2+ days) | More expenses per group |
| Settlement rate (by value, confirmed within 7 days) | More of what's owed actually gets settled |

## OKRs

| Objective | Key result | Target | Actual |
|---|---|---|---|
| **O1. Friends pay back without anyone asking** | Settlement rate (by value, payer-confirmed within 7 days) | 60% | Too early: no expense is 7 days old yet |
| | Median time from expense to confirmed payment | ≤ 3 days | Too few confirmed payments to measure |
| | "I have paid" reports the payer marked as not received | ≤ 5% | 0% (on track) |
| **O2. Groups make Evenly how they split** | Real users onboarded | 20 | 5 |
| | Real groups with expenses on 2+ days | 5 | 1 |
| | Groups where a second person joined | 60% | 60%, 3 of 5 (on track) |
| **O3. Learn what people value enough to pay for** | Organisers offered the paid receipt-scan pack | 5 | Not started |
| | Organisers who actually paid | 1 | Not started |
| | Feedback conversations (3 groups, 2+ people each) | 6 | 1 |

**Qualitative signals tracked alongside:**
- In feedback, the answer to "Who did the following up this time?" The goal is "nobody, the app did".
- Whether a reminder felt pushy (raised by Yathin and P09 in research).
- Reasons someone didn't use Evenly when they could have.

## Metric dashboard

All numbers come straight from the live database through Evenly's admin dashboard, as of 17 Dec 2026. The two test groups ("Test" and "test 2") are left out. The screenshots were taken before they were marked as test, so they show slightly higher numbers (6 users onboarded instead of 5).

**How each number is measured**
- **Users onboarded:** real people who joined a real group through the app and are part of at least one shared expense. Each person counts once.
- **Repeat transactions:** real groups with shared expenses entered on 2 or more different days (India time). Backdating an expense can't create a second day.
- **Settlement rate:** of the money owed on shared expenses at least 7 days old, the share by value that the person owed confirmed receiving within 7 days.

### Scoreboard

| Metric | Number |
|---|---|
| Users onboarded | 5 |
| Repeat transactions | 1 group (The Trippers), of 3 real groups with a shared expense |
| Settlement rate | Too early: it counts expenses at least 7 days old, and the oldest is from 11 Dec |

📷 [[FILL: screenshot of Admin → Scoreboard]]

### Funnel: where people drop off

Shows each step from a group being created to the money being settled, and from a friend being invited to paying.

📷 [[FILL: screenshot of Admin → Funnel]]

Biggest drop: getting a second person to join (3 of 5 real groups did). In Doomsday the payer logged ₹3,200 alone and the friend never joined.

### Groups and their health

Each group is marked as not started, healthy, one person doing everything, or dormant (no activity for 14 days).

📷 [[FILL: screenshot of Admin → Groups]]

### Outreach and feedback log

Every group approached, its status, and feedback from its members.

📷 [[FILL: screenshot of Admin → Outreach]]

## Raw research notes

### P01 · Benazir: friends and family group (7–10 people), monthly outings
- **Outing:** a movie with tickets booked in advance, snacks, then dinner or lunch, at least once a month.
- **Split:** she and her husband pay, then split evenly with Google Pay split. Equal on purpose: "so that they won't be, you know, very conscious about eating limited… let's split it evenly… just to make people comfortable."
- **What happened to the money:** a WhatsApp message with the amount, then a UPI split; people pay within 2–3 days. "It's always smooth. It's been smooth for us."
- **The exception:** someone outside the close circle never paid. "It's been a year. We have reminded him like 2 to 3 times, but you know, we just leave it like that, not to make him uncomfortable. We felt uncomfortable doing that again and again."
- **When she owes:** "We pay it on that day itself… before the end of the day."
- **Tools / what's missing:** only Google Pay split. "I don't think there will be anything more necessary."

### P02 · Mahima, 26: trip from Delhi to Mussoorie (4–5 friends)
- **Outing:** a road trip; they split diesel, tolls, stay, food and adventure activities.
- **Split:** mostly equal, but by who took part where not everyone joined in: an activity split between the 2 who did it, and meals only among those who ate.
- **How people knew what they owed:** Splitwise. Whoever paid upfront noted it and added it later. "It is just very less amount of clicks."
- **Asking for her money:** "Initially, I was comfortable in the 1st, 2nd go. 3rd go, 4th… it felt irritating."
- **Effect on relationships:** "Yes, it affected relationship. I think money affects the relationship."
- **Cash:** when someone pays in cash, people later don't remember how much; on mountain trips without internet, cash gets used.
- **Tools:** Splitwise; plans to try Paytm's new split. Wants to open the app and enter the amount without extra screens.

### P03 · Akshat: colleagues on a client trip (3 people); college trips (5 people)
- **Outing:** a client meeting in Mumbai with 2 colleagues: taxis and lunch. He mostly paid and added it to a Splitwise group; equal split.
- **Logging later:** a colleague noted expenses in his notes app "and then when we get back in the hotel in the evening… he used to like upload all the bills together." Bills weren't checked: "just from like mutual understanding."
- **What happened to the money:** one colleague "needed multiple reminders." Why: "They simply avoid it". He also guesses salary arriving late.
- **How asking felt:** "That made me feel embarrassed and awkward, but I had to do it."
- **When he owed (college trips):** a friend paid upfront in cash, then requested it on Google Pay split with a note. "I used to pay them as soon as possible."
- **What's missing:** "There should be something like which keeps reminding the other person that they owed money. So that they're also on track."

### P04 · Yathin: weekend friend group
- **How the group handles it:** on a weekend they go to 3 places and a different person pays at each (about ₹2,000, ₹1,600, ₹1,700). Usually nobody splits: "this time I've spent… next time we go out again, like the other person, somebody will take that initiative." Yathin disagrees, because over time "one person will be spending more."
- **When Yathin paid:** a movie for 3 (about ₹2,000), added on PhonePe split: "I told people, so I've added you guys to this split… with some 😄 and stickers." They paid back.
- **Fairness:** Yathin doesn't drink, while 60–70% of the friends do. "I feel like that that isn't fair actually." Once they split the alcohol bill and the food bill separately, and did the same for veg and non-veg. But "you can't literally, you know, scale it between… how many bites you have eaten."
- **Not an initiator:** "I just follow them… once the event or like the get together is done, I'll generally ask that person like what, you just add me in the split and I'll pay you." The person who pays photographs the bill.
- **One person should pay:** "One person should be the bank… at the end of the day so that he can split." With several payers: "Post holiday, it is a very bad discussion to have… Then why am I added in this? That is more chaotic." A friend who rented the car wanted to be left out of the day's other expenses.
- **Late payers:** "at least one or 2 people will be there" who make excuses. "Most of these stories are all in college stories."
- **Manual reminder buttons:** "That's a bad feature actually… let's say 2 AM in the night, and if I click that reminder… how he thinks, like, this guy is not sleeping and expecting me to pay."
- **Small amounts:** "100, 150… it will be bad if I ask this small amount… But if you do that multiple times… 5, 600." So Yathin sticks with "friends who are I'm comfortable talking about finance."
- **Why PhonePe, not Splitwise:** Splitwise is "an additional app"; in PhonePe "you can literally see the pay button like you do the regular payment… that is far more easier."
- **Missing, or would Yathin pay for anything?** "That's nothing… I don't think it's anything."

### P05 · Tanisha: frequent organiser, 8–10 friends
- Organises outings and usually pays restaurant and booking bills upfront.
- Uses Splitwise, but sometimes forgets to add smaller expenses.
- Finds chasing people more exhausting than calculating amounts.
- Wants automatic, private payment nudges; doesn't want a public list of who hasn't paid.

### P06 · Tanmay: rarely pays upfront
- Usually joins outings organised by friends; pays their share when a UPI request arrives.
- Sometimes forgets requests buried among other notifications.
- Doesn't want to install another app just to pay friends; prefers a direct payment link with a clear description of the expense.

### P07 · Ankit: fairness-conscious
- Goes out with friends who have different food and activity preferences.
- Dislikes equal splits when they didn't have everything.
- Uses WhatsApp to clarify who owes what; has had disagreements over shared bills.
- Wants splits by who took part, and custom amounts.

### P08 · Neelam: trip group of 5–6 friends
- Different people pay for hotels, transport, food and activities.
- One person eventually adds everything up; some expenses are entered days later.
- Wants a single shared record that doesn't depend on one organiser.

### P09 · Jaish: privacy-conscious, small friend group
- Doesn't like discussing publicly who owes whom; prefers settling directly over UPI.
- Finds repeated reminders uncomfortable; would rather get one discreet reminder than several group notifications.
