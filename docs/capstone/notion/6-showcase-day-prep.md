# Showcase day: Evenly

Stage talk, about 15 minutes, then Q&A. Q&A and delivery are 25% of the marks, the biggest single part, so the Q&A section is the one to practise out loud.

## 1. Before you leave (30 minutes)

**The app**
- [ ] Render → evenly-api → Environment: `OTP_PROVIDER` is `firebase`, not `screen`.
- [ ] Sign-in texts: the limit is 10 a day for **everyone**, and test numbers count too. If judges might try the app, raise `FIREBASE_DAILY_SMS_LIMIT` to 30 for today.
- [ ] Try a receipt scan once. If it says "unavailable", check the Render logs for the `ReceiptExtractor` line. If you can't fix it in 10 minutes, leave scanning out of the demo (see the fallback below).
- [ ] Sign in on two browser windows **now**, so you don't need a code on stage:
  - Window A (normal): you, as the payer, with a demo group ready.
  - Window B (a second browser profile): a friend's test account that is already a member of the demo group.
  - Keep one unopened invite link copied, to paste into a fresh private window for step 3.
- [ ] Set both windows to phone view (DevTools → device toolbar, iPhone 14). Zoom so the back row can read it.
- [ ] Turn on Do Not Disturb on your laptop and phone.

**Files**
- [ ] The deck: the pptx with your speaker notes, the PDF as a backup, and both on a pen drive too.
- [ ] Screenshots of the demo screens, in case the internet drops. Slide 12 already has the main screens, so you can talk over that slide.
- [ ] Phone hotspot ready, in case the venue Wi-Fi is slow.

**10 minutes before you go on**
- [ ] Open https://evenly-azure.vercel.app once. Render's free plan sleeps, and the first load can take up to a minute. Open it again just before you start.
- [ ] Open the admin dashboard in a third tab, already signed in.

## 2. The 15 minutes at a glance

Talk from the speaker notes. This table is only to keep time. If you're behind at the demo, cut the research section, never the demo.

| By | Slides | The one thing to land |
|---|---|---|
| 1:00 | 1–2 | Akshat and Benazir: asking again is worse than losing the money |
| 4:00 | 3–7 | 19 people. The maths is solved; the asking isn't. Rohan pays, Kabir owes. Close groups don't need us |
| 5:30 | 8–9 | Every tool still makes the payer ask, and everyone sees who owes |
| 7:00 | 10–11 | RICE: UPI pay and payer confirmation on top. Part payments, from Akshat's colleague waiting for his salary. The leaderboard was cut because it shames people |
| 10:30 | 12 + demo | Log → invite (no amounts) → own share → pay part → confirm → reminders |
| 13:00 | 13–17 | North Star = ₹ settled in 7 days, payer-confirmed. The real numbers. 0 of 5 turned on notifications, so that's the next experiment |
| 15:00 | 18–20 | Payer-led growth; organisers pay, friends never do; the risk is GPay adding reminders. "The maths was never the hard part. The asking is." |

## 3. The live demo, with a fallback for each step

| Step | Do | Say | If it breaks |
|---|---|---|---|
| 1 | Window A: open the demo group, add a dinner of ₹1,200, split equally | "I log it once. Evenly works out every share." | — |
| 2 | Scan a receipt and show the fields filled in for review | "The AI only reads the bill. I check it, and I decide who shares it." | Say "scanning is down right now" and type the amount. Don't try twice |
| 3 | Fresh private window: paste the unopened invite link | "My friend sees who invited them, but no amounts until they verify." | — |
| 4 | Window B (the friend, already signed in): open the group | "Only their own share. Nobody else's." | — |
| 5 | Tap Pay with UPI, change the amount to pay part, then "I have paid" | "If you only have part of it, pay that. Evenly keeps track of the rest." | On a laptop, UPI won't open. Say "on a phone this opens your UPI app with the amount filled in" |
| 6 | Window A: confirm received | "Only I can mark it received. That's what counts as settled." | — |
| 7 | Admin tab, 5 seconds | "And this is where I track the numbers." | — |

**If the internet dies:** go back to slide 12 and walk through the screens on it. Don't apologise more than once.

## 4. Numbers to know without looking

From the admin export on 25 Dec. They include your two small test groups; if asked, say so, and that those hold very little of the money.

- 19 people spoken to; 9 in depth.
- 8 users onboarded. 9 groups; at least 2 started by friends, not you.
- 10 friends invited, 7 joined. 5 of 9 groups got a second person within 48 hours.
- 1 repeat group: The Trippers.
- **Settlement rate: 17.9%.** ₹1,288 of ₹7,204 owed on expenses 7+ days old was confirmed within 7 days.
- 7 of 10 friends tapped "I have paid" within 3 days. People are willing; the money gets stuck where friends never joined, or the payer hasn't confirmed yet.
- 9 reminders sent; 3 amounts still unpaid after all 3. Evenly never chases further.
- 0 disputes (of 5 reviewed), 0 people left a group, 0 late deletions.
- 0 of 8 turned on notifications.
- Reminders go out at 10 AM India time, on days 3, 5 and 7, and then stop.

## 5. Q&A: likely questions and short answers

Answer in one or two sentences, then stop. If they want more, they'll ask. When you don't know, say "I don't know yet, and here's how I'd find out."

### Research (20%)

**"Only 9 detailed interviews. Is that enough?"**
For finding the problem, yes: the same patterns came up in the other 10 quick chats too. It's not enough to size the market, and I don't claim to.

**"Did you lead people towards your idea?"**
I asked them to walk me through the last time they split something, from the bill to the money coming back. I never asked whether they'd use an app.

**"Two people said today's tools are enough. Doesn't that kill the idea?"**
For close groups, yes, and I say so in the deck. The unpaid money sat with occasional members, colleagues and trips, like Benazir's year-old debt and Akshat's colleague. That's who it's for.

**"Did you interview both sides of the same debt?"**
Not yet. It's the next thing I'd do, because it shows whether both sides remember the money the same way.

**"Did AI write your research?"**
No. The conversations were real and the quotes are word for word. AI helped me organise the notes and build the app.

### Solution and prioritisation (15%)

**"Why these features first?"**
RICE, scored on how much each would move the settlement rate. UPI pay and payer confirmation were on top. Part payments scored lower but took half a day, so they went in.

**"Why did part payments make it in?"**
Akshat felt his colleague was partly waiting for his salary. If you only have half, you usually pay nothing and then forget about it. Now you can pay part, and Evenly reminds you only about the rest.

**"Isn't an automatic reminder just as awkward as a friend's?"**
It's less personal. Yathin said a reminder from a friend at 2 AM feels like being chased. Ours comes from the app at 10 AM, at most three times, and then stops. I'd test one reminder against three and watch whether people leave groups.

**"What if the payer just marks everything as received?"**
Then they're only lying to themselves. It's their money. What matters is that the friend can't mark themselves as settled. And if a friend says "I have paid" and the payer hasn't received it, the payer can say so. That's tracked as a guardrail, and it's at zero.

**"Why no wallet or in-app payment?"**
Holding money means licences and trust I don't have. UPI already works, so Evenly opens your UPI app with the amount filled in and never touches the money.

**"Why not a leaderboard of who pays fastest?"**
It shames people in public, and the whole point is to take the awkwardness out.

### Prototype and UX (20%)

**"Why a web app and not a mobile app?"**
The friend who owes won't install anything for one dinner. A link and one code, and they're in. The payer can add it to their home screen.

**"Why do friends need a code before seeing amounts?"**
Invite links get forwarded. Without the code, anyone holding the link could see what you owe.

**"How accurate is the receipt scan?"**
It fills in a draft and never saves on its own. The person checks every value. One user tried it and liked how easy it was. I don't have an accuracy number yet.

**"What would you change in the UX?"**
Ask for notifications right after someone joins, and say why: "you'll get a quiet reminder from the app instead of a message from your friend." 0 of 8 turned them on, so that's my next experiment.

### Metrics (10%)

**"17.9% is far from your 60% target. What does that mean?"**
The friends are paying: 7 of 10 said "I have paid" within 3 days. The gap is the friends who never joined, and payments the payer hasn't confirmed yet. So the fix is getting the second person in and reminding the payer to confirm, not more reminders to friends.

**"Are test groups in these numbers?"**
Yes, my two small test groups. They hold very little of the money, so they barely move the numbers.

**"Why ₹ settled within 7 days as the North Star?"**
It's the value: money back without asking. It only counts when the person who was paid confirms it. Saying "I have paid" isn't enough, and deleting an expense doesn't help.

**"Your numbers are tiny. What do they tell you?"**
They're signals, not proof. But they already show something: 7 of 10 friends said "I have paid" within 3 days, yet only 17.9% of the money was confirmed in 7 days. So people are willing; the money gets stuck where a friend never joined, or the payer hasn't confirmed.

**"You missed most of your OKRs. Why?"**
I set them before I knew how slow it is to get a whole group in, not just one person. I'd keep the targets, but give them a longer window.

**"What's your guardrail?"**
Disputes and people leaving groups. If reminders annoy people, that's where it shows. Both are at zero so far, after 9 reminders.

### GTM and money (10% + 10%)

**"How do you get users?"**
Through the person who usually pays. One payer brings the whole group in with one link, and next time a friend is the one paying.

**"Who pays you?"**
Not the friend who owes, ever. Maybe the organiser, for convenience: a scan pack or a trip pass. The evidence is thin, so the next step is offering it to five organisers and counting who actually pays.

**"What stops Google Pay copying this tomorrow?"**
Nothing, honestly. It's my biggest risk. What I can do is focus on the person being reminded, and work across every UPI app in one group.

**"What does it cost to run?"**
Almost nothing right now: free hosting tiers, and sign-in texts capped at 10 a day. The real cost at scale is sign-in texts, which is why the cap exists.

### About you

**"What was the hardest part?"**
Getting the second person in each group to join. Building was faster than getting a whole group to use it.

**"What would you do differently?"**
Launch to real groups sooner and interview both sides of the same debt.

**"How did you use AI as a PM?"**
To organise my interview notes, to help build the app, and inside the product for reading receipts. The decisions were mine: what to build, what to cut, and the rules about privacy and money.

## 6. If something goes wrong

- **You blank:** look at the slide title, say the one thing in the table above, and move on.
- **A question you can't answer:** "I don't know yet. Here's how I'd find out…"
- **Someone pushes on a weakness:** agree first ("yes, that's a real risk"), then say what you're doing about it. You already say most of these weaknesses yourself in the deck, which is a strength.
