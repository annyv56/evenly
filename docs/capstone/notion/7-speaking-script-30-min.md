# Evenly: 30-minute speaking script

**Total: about 36 minutes**, including about 6½ minutes of live demo and 2½ minutes of admin panel. If you need to come in nearer 30, cut the parts marked *(can cut)*.

**How to use this:** read it twice, out loud. Then talk it in your own words; don't read it on stage. The times on the left are where you should roughly be. Slide numbers match `Ananya_Verma_Evenly_Capstone_Guardrails.pptx` (21 slides; guardrails is slide 20). The slides show your numbers from 17 Dec, the day you submitted. The admin panel is live, so it shows today's numbers. The script uses that to show how far it has come.

**The two boxes to watch for:**

> 🟢 **LIVE DEMO**: switch from the slides to the browser (phone view).

> 🟣 **ADMIN PANEL**: switch to the admin tab.

---

## Part 1 · Why this problem (0:00 – 3:00)

### Slide 1 · Title (0:00)

Hi everyone, I'm Ananya.

For my capstone I built Evenly. It's a small web app for a very ordinary problem. You pay for your friends, at dinner or on a trip, and then you have to ask them for the money back. Sometimes once. Sometimes three or four times.

Evenly is live. Real groups have been using it, and what I'll take you through today is the whole journey: who I spoke to, what I found, how I decided what to build and what not to build, what the numbers say so far, and the rules I set for myself so the product doesn't hurt the friendships it's meant to help.

### Slide 2 · The moment (0:40)

I want to start with two people I spoke to, because they're the reason this project looks the way it does.

Akshat went on a client trip to Mumbai with two colleagues. He paid for most of the taxis and the lunches and put it all on Splitwise. Two of them paid. One just didn't. He had to remind him again and again, and he told me, and I'm quoting him: "That made me feel embarrassed and awkward, but I had to do it."

And Benazir. She organises outings for a group of seven to ten friends and family. There's one person, slightly outside the close circle, who hasn't paid for a year. They reminded him two or three times, and then they just stopped. In her words: "We felt uncomfortable doing that again and again."

So she'd rather lose the money than ask a fourth time. That feeling, that asking again is worse than losing the money, is what this whole project is about.

### How I framed it (1:40)

When I started, I honestly thought this would be a maths problem. Splitting bills, uneven shares, who owes whom. That's what most apps in this space focus on.

So before building anything, I gave myself one rule: don't ask people whether they'd use my app. Ask them what actually happened the last time they split something. Because what people say they'd do and what they actually did are usually two very different things.

---

## Part 2 · Research (3:00 – 14:30)

### Slide 3 · How I researched (3:00)

I spoke to nineteen people in total. Nine of those were proper, longer conversations, and I took detailed notes. The other ten were shorter, casual chats. I kept going with those because I wanted to see whether the same patterns kept coming up, and they did.

I tried to hear both sides of the money. People who usually pay, like Benazir and Tanisha, who organise most of their group's outings. And people who usually owe, like Tanmay, who almost never pays upfront and just pays when a request comes in.

I also tried to cover different kinds of groups: a family-and-friends circle, a weekend friend group, a road trip to Mussoorie, a work trip, a privacy-conscious small group.

And the method for every conversation was the same. Take me through the last outing. Who paid? How did everyone know what they owed? When did the money actually come back? And how did you feel at each step?

That last question turned out to be the most important one.

### Slide 4 · Where the money goes (5:30)

The first thing that came out was a map of where shared money actually gets spent.

The most common is the regular outing. A movie, snacks, dinner, about once a month. Usually the organiser pays and splits it later. That's Benazir's group.

Then there are weekend plans. Yathin described going to three places in one day, and a different person pays at each one: about two thousand, then sixteen hundred, then seventeen hundred. And mostly, nobody splits it at all. The idea is "next time someone else will pay". Yathin doesn't like that, because over time one person always ends up spending more.

Then trips. Mahima's road trip from Delhi to Mussoorie, where they split diesel, tolls, the stay, food and activities. And Neelam's trip group, where different people pay for hotels, transport and food, and one person adds everything up days later.

Then work travel, like Akshat's trip.

And finally the small stuff. A hundred, a hundred and fifty rupees. Yathin said it feels bad to ask for such a small amount. But if it happens again and again, it quietly becomes five or six hundred.

*(can cut)* What I took from this map is that the trickiest money isn't the big trip. It's the money that's either spread across several payers, or too small to feel okay asking about.

### Slide 5 · Insight 1: the maths is solved, the asking isn't (7:30)

This was my first and biggest insight, and it changed the direction of the project.

Nobody I spoke to struggles with the maths. Every single person who usually pays already had a tool for it: Splitwise, Google Pay split, PhonePe split. Mahima said Splitwise is "just very less amount of clicks". The calculation is solved.

What hurts is asking again.

Benazir stopped after two or three reminders. Mahima said, "Initially I was comfortable in the first, second go. Third go, fourth, it felt irritating." And she went further. She said, "Yes, it affected relationship. I think money affects the relationship." Akshat felt embarrassed. Tanisha, who organises outings for eight to ten friends, told me chasing people is more exhausting than doing the calculations.

And then I heard the other side of it, from Yathin. Apps like Splitwise and Google Pay have a reminder button. The payer can press it. And Yathin said that's actually a bad feature. If a friend presses it at 2 AM, he'd think, and this is how he said it: "this guy is not sleeping and expecting me to pay."

That was a really important moment for me. Because it means a reminder button doesn't fix the problem. It just moves the awkwardness from the person asking to the person being asked. The payer still has to decide to press it, and the friend knows exactly who pressed it and when.

So the question became: how do you get someone reminded without anyone having to do the reminding?

### Slide 6 · Insights 2 and 3 (10:00)

Two more patterns came up again and again.

The second insight: the money that stays unpaid is almost never with close friends. Benazir's close group pays within two or three days. When she owes, she pays the same day. The money that gets stuck is with the occasional member, the colleague, the friend's friend. Exactly Benazir's one-year case and Akshat's colleague.

And these people don't want another app. Tanmay told me he doesn't want to install anything just to pay a friend. Yathin prefers PhonePe over Splitwise because Splitwise is "an additional app", while in PhonePe "you can literally see the pay button, like you do the regular payment, that is far more easier."

So whatever I built, the person who owes had to be able to pay without installing anything, from the UPI app they already use.

The third insight was about fairness. Arguments start when several people pay, or when not everyone had everything. Yathin doesn't drink, and sixty to seventy percent of his friends do, so splitting the bill equally feels unfair to him. Ankit has the same problem with food preferences. Mahima's group split an activity only between the two people who did it.

And when several people pay on a trip, Yathin said, "Post holiday, it is a very bad discussion to have." So the product needed to handle custom splits and several payers, but without turning every dinner into a spreadsheet.

*(can cut)* There was also a smaller finding that didn't come from many people, but stuck with me. Akshat guessed that his colleague was partly waiting for his salary. And when you only have part of the money, what usually happens is you pay nothing, and then you forget. I'll come back to this, because it became a feature.

### Slide 7 · Two people to design for (12:30)

So I ended up with two personas.

Rohan is the organiser. He pays upfront, he logs the bill, he's fine asking once. He hates asking a third time, and he cares more about the friendship than the money.

Kabir is the friend who owes. He's not a bad guy. He'll happily pay if it's one tap. But he hates feeling chased, he doesn't want the whole group to see that he owes, and he won't install anything new.

And I want to be honest about the evidence that goes against me. Two people, Benazir and Yathin, told me their current tools are already enough. When I asked Yathin if anything was missing, he said, "That's nothing. I don't think it's anything."

I didn't hide that. I used it. It told me who Evenly is not for: tight groups who settle within a day. They're fine. Evenly is for groups with occasional members, trips with several payers, and colleagues. That's where money actually went unpaid in my research.

### Slide 8 · The problem (14:00)

So putting it all together, here's the problem I chose to solve.

People who pay upfront for outings, trips and work travel want their money back without having to ask twice. Today, even with apps that do the maths, they still have to keep reminding whoever hasn't paid. And after two or three tries, they either give up or start to resent it.

---

## Part 3 · What I built and why (14:30 – 23:30)

### Slide 9 · What's already out there (14:30)

Before building, I looked hard at what already exists, because there's a lot.

Splitwise is excellent at the maths. Google Pay, PhonePe and Paytm all have split features now, and their big advantage is that the pay button is right there, and everyone already has them installed. And of course, many groups just use WhatsApp and cash.

But when I lined them up, one row was the same everywhere: in every one of them, it's still the payer who has to ask. And in every one of them, the whole group can see who owes.

That's the gap Evenly goes after. Not better maths. Taking the asking off the payer, and keeping who-owes-what private.

And to be fair to the competition: they win on being already installed and trusted. That's my biggest risk, and I'll come back to it at the end.

### Slide 10 · How I decided what to build (16:30)

From the research I listed fifteen possible features, and every single one was tied to something a real person said. Private reminders came from Benazir, Mahima, Akshat and Tanisha. The invite link with no app came from Tanmay and Yathin. Custom splits from Mahima and Ankit. And so on.

Then I scored fourteen of them using RICE: reach, impact, confidence and effort. The important thing is what I scored impact against. Not "is this a nice feature", but: how much will this move the settlement rate, the share of money that actually gets paid back and confirmed within seven days.

Paying with UPI in two taps came out on top, with a score of 192. It reaches everyone who owes, it removes the biggest friction, and it took half a day. Next was the payer confirming the money arrived, at 144, because that's the only thing that counts as settled. Then private reminders and the invite link, both at 84.

Some features scored low, and I built them anyway, and I want to explain why, because RICE is a guide, not a rule.

Part payments scored only 18, because few people need it. But it took half a day, and it removes one very specific reason money gets stuck: someone who can only pay half ends up paying nothing.

The AI receipt scan scored 10. But it's the one thing that makes logging faster for the organiser, and logging is the start of everything.

What went to version two: WhatsApp reminders, because they cost money per message and take the longest to build. And itemised splits, where you mark who had what on the bill. They matter, but equal and exact amounts already cover most bills.

And then there's what I cut on purpose, which I think says more about the product than what I built.

The fifteenth idea, a leaderboard of who pays back fastest, I cut without even scoring. It shames people, which is the exact opposite of what Evenly is for. Tanisha and Jaish both told me they don't want any public list of who hasn't paid.

I also cut a "write off" button that would count as settled, because it would make my numbers look better without anyone paying. I cut late fees, because that turns friends into lenders. And there's no wallet. Evenly never holds money.

### Slide 11 · The loop I built (20:00)

So here's the loop.

The payer logs the bill once, either by typing it or by scanning the receipt. They choose who shared it: equally, exact amounts, or with several payers.

Each friend gets a link. They verify their number with a one-time code. No app to install, no password. And they see only their own share. Not what anyone else owes.

If they forget, Evenly reminds them privately on day three, day five and day seven, at ten in the morning, and then it stops. It never escalates. No 2 AM pings, and it never comes from the friend.

They pay from any UPI app, with the amount already filled in.

And this is where the part-payment idea from Akshat's colleague comes in. Before paying, you can change the amount and pay only part of it now. Evenly works out what's left and keeps reminding only for the rest. Nobody has to do the maths.

Then only the person who was paid can mark it as received. Saying "I have paid" pauses the reminders, but it doesn't count as settled. The payer's confirmation is the only thing that does.

### Slide 12 · The screens (21:30)

A few design decisions I want to call out, because each one came from a trade-off.

Why a web app and not a mobile app? Because the person who owes, Kabir, won't install anything for one dinner. A link and a code, and he's in. The payer can still add it to their home screen.

Why a code before you see amounts? Because invite links get forwarded in WhatsApp groups. Without the code, anyone holding the link could see what you owe.

Why does the AI only read receipts? Because who took part and how to split is a social decision, not a technical one. So the AI fills in a draft. It never decides who pays, it never saves on its own, and every value gets checked by a person before saving.

Now let me show you how it actually works.

---

## Part 4 · Live demo (23:30 – 30:00)

> 🟢 **LIVE DEMO · about 6½ minutes**
> Switch from the slides to the browser. Both windows should already be signed in, in phone view.
> **Window A** = you, the payer. **Window B** = the friend (already in the demo group). Keep one unopened invite link copied for step 3.

**Step 1 · The payer adds an expense (Window A)** *(about 1 min)*

Open the demo group. Tap **Add expense**. Type "Dinner", ₹1,200. Choose **equal** split between you and the friend.

> Say: "So I'm the payer. I log it once, here. I pick who shared it. Equal is the default because most groups split equally, but I can switch to exact amounts, or add more than one payer if that happened on a trip. Evenly works out every share."

**Step 2 · Receipt scan (Window A)** *(about 1 min)*

Tap **Scan a receipt** and choose a bill photo. Show the fields filled in and the note telling you to check them.

> Say: "If I don't want to type it, I can scan the bill. The AI reads the name, amount and date and fills in a draft. You can see it tells me to check every value. It never decides who shared it, and nothing saves until I tap save."

> ⚠️ **If scanning fails:** say "scanning is down at the moment, so I'll just type it" and move on. Don't try twice.

**Step 3 · What the friend sees first (fresh private window)** *(about 1 min)*

Paste the unopened invite link.

> Say: "This is what my friend gets. It shows who invited them and which group, but no amounts. Nothing about money until they verify their number with a one-time code. Invite links get forwarded, so this matters."

**Step 4 · The friend's own share (Window B)** *(about 45 sec)*

Switch to the friend's window and open the group.

> Say: "Once they've verified, this is all they see. Their own share. Not what anyone else owes. No public list of who's paid and who hasn't."

**Step 5 · Paying, including part payment (Window B)** *(about 1½ min)*

Tap **Pay with UPI**. Show the amount. Change it to a smaller amount, to show part payment. Then tap **I have paid**.

> Say: "One tap opens their UPI app, with my UPI ID and the amount filled in. On a laptop it can't open, but on a phone this goes straight to Google Pay or PhonePe or whatever they use.
> And this is the part payment. If they only have some of the money today, maybe salary hasn't come in yet, they can change the amount and pay that. Evenly keeps track of what's left, and only reminds them about the rest.
> When they tap 'I have paid', the reminders pause. But it doesn't count as settled yet."

**Step 6 · The payer confirms (Window A)** *(about 45 sec)*

Switch back to your window. Show the "I have paid" report and tap to confirm received.

> Say: "And now, back as the payer, I see that they say they've paid. I check my UPI app, and only I can mark it as received. That confirmation is the only thing that counts as settled. If the money never arrived, I can say that too."

**Step 7 · Reminders (Window B or settings)** *(about 30 sec)*

Show the notifications setting.

> Say: "And if someone forgets, they get a private reminder from Evenly on day three, five and seven, at ten in the morning, and then it stops. It comes from the app, not from me. I never have to ask."

> **Back to the slides** → Slide 13.

---

## Part 5 · How I measure it (30:00 – 35:00)

### Slide 13 · North Star (30:00)

So how do I know if any of this is working?

My North Star is rupees settled within seven days, per week. And it only counts when the person who was paid confirms it.

I chose it for three reasons. One, it's the actual value for both sides: the payer got their money without asking, and the friend has cleared it. Two, it can't be gamed. Saying "I have paid" doesn't count. Deleting an expense doesn't help, because if it's deleted more than a day later, it stays in as unpaid. And there's no write-off button. Three, it only goes up if three things go up together: more people onboarded, groups coming back, and more of the money actually getting paid.

And I didn't want to guess these numbers. So I built an admin dashboard into the product that calculates them from real use. Let me show you.

> 🟣 **ADMIN PANEL · about 2½ minutes**
> Switch to the admin tab (already signed in).

**Scoreboard tab** *(about 1 min)*

> Say: "This is the scoreboard, and it's live. So it's moved on from my slides, which are a snapshot from the day I submitted, the seventeenth. Three numbers, and every one says exactly how it's measured, right underneath. Today it shows [read the users and repeat groups off the screen]. And the settlement rate finally has a number, [read it], because the expenses are now more than a week old.
> *(On 25 Dec it read: 8 people onboarded, 1 repeat group, settlement rate 17.9%. Read whatever it shows today; don't quote these if it has changed.)*
> Below that are the leading indicators, which tell me early whether the settlement rate will move. And then the guardrails, which tell me if the product is causing harm. I'll come back to those at the end."

**Funnel tab** *(about 45 sec)*

> Say: "This is the funnel. On the left, groups: created, a second person joined, an expense logged, and so on. On the right, invited friends: from getting the link to paying. It flags the biggest drop-off automatically, so I know where to focus."

**Groups tab** *(about 45 sec)*

> Say: "And this is every group with a health label: not started, healthy, one person logging everything, or dormant. 'One person logging' is my early warning. It means the payer is using it, but the friends haven't come in. My test groups are here too. I can tick them, and they're left out of every number. On my slides, they're already left out."

> **Back to the slides** → Slide 14.

### Slide 14 · The scoreboard on the day I submitted (32:30)

So this was the scoreboard on the seventeenth, the day I submitted, with my two test groups left out.

Five real people onboarded. And one group, The Trippers, had already come back and logged expenses on a second day.

The settlement rate didn't have a number yet, and that's by design. It only counts expenses that are at least seven days old, and my oldest one was from the eleventh of December.

But group by group, I could already see what was happening. The "<3" group was fully settled. The Trippers had about nine hundred and sixty rupees still open. And Doomsday had three thousand two hundred waiting, because the friend never joined.

On the guardrails, nothing was going wrong between friends: no disputes, nobody left a group, nothing deleted late.

And as you just saw on the live dashboard, it's moved since then. By the twenty-fifth it was eight people, and the settlement rate came in at seventeen point nine percent. What's interesting is underneath that: seven out of ten friends tapped "I have paid" within three days. So people are willing to pay. The money gets stuck where a friend never joined, or where the payer hasn't confirmed yet. That tells me the next fix isn't more reminders to friends. It's getting the second person in, and nudging the payer to confirm.

### Slide 15 · Where groups drop off (33:30)

This is the group funnel from the seventeenth.

Five real groups created. Three got a second person in. Two had more than one active member, and only one had come back on another day.

So there are two places I'm losing groups. First, getting the second person in. In Doomsday, the person who paid logged three thousand two hundred rupees on their own, and the friend never opened the app. No reminder can fix that, because the friend isn't there to remind.

Second, coming back. That one is partly just time. On the seventeenth, most of these groups were less than a week old, and groups only come back at their next outing.

### Slide 16 · OKRs (34:15)

These were my OKRs at submission, and I'll be straight with you: I was well short on most of them.

Five users against a target of twenty. One repeat group against five. I hadn't run the pricing test yet, and I'd had only one proper feedback conversation.

What was on track: no disputes at all, and three of the five groups got a second person in, which is exactly the sixty percent I was aiming for. The settlement rate was simply too early to measure. Since then it's come in at seventeen point nine, against a target of sixty, so that's the one I'm furthest from.

*(can cut)* If I set these again, I'd keep the targets but give them a longer window. I set them before I understood how slow it is to get a whole group in, not just one person.

---

## Part 6 · What I learned and where it goes (35:00 – 40:00)

### Slide 17 · What real use taught me (35:00)

A few things real use taught me that research couldn't.

One person in a group tried the receipt scan and told me they liked how easy it was. Two of the five real groups were started by someone other than me, which is the first sign of the growth loop working on its own.

But the one that worried me: not one of the five people onboarded had turned on phone notifications. So my reminders only reach people when they open the app, which kind of defeats the point.

So my next experiment is simple. Ask for notifications right after someone joins, and tell them why: "you'll get a quiet reminder from Evenly, instead of a message from your friend." I'll measure how many turn it on and whether the settlement rate moves. Success is at least half turning them on. And the guardrail is that nobody leaves a group because of it.

### Slide 18 · Go-to-market (36:30)

For go-to-market, I start with the person who usually pays. They feel the problem the most, and they bring everyone else in with one link. Trip groups and colleague groups first, because that's where money actually went unpaid in my research.

The pitch is one line: "Put the bill in Evenly. It reminds them so you don't have to, and they pay you on UPI in two taps."

And the growth loop is built into the product. A payer logs a bill. Friends get a link and pay without being asked. Next outing, one of those friends is the one paying, and they already know where to put it. So they start their own group.

It's early, but it's started: six friends were invited into real groups, four joined, and two of the five groups were started by someone other than me.

### Slide 19 · Making money (37:30)

On money. Logging, reminders and confirming will always stay free. And the friend who owes never pays anything. Charging the person who's already reluctant to pay would be the worst possible design.

If anyone pays, it's the organiser, for convenience. Something like a pack of receipt scans, or a trip pass for one group with unlimited scans.

But honestly, the evidence is thin. One person liked the scan, but two people in my research said they wouldn't pay for anything more. So my next step isn't to build payments. It's to offer the scan pack to five organisers of active groups, with a real price and a real UPI link, and count who actually pays. What people do, not what they say.

---

## Part 7 · Guardrails, risks and close (40:00 – 44:00)

### Slide 20 · Guardrails (40:00)

Before I close, I want to talk about guardrails, because this product sits between friends and money, and it can easily do harm if I'm careless.

I have two kinds. Rules the product never breaks, and numbers that tell me if it's going wrong anyway.

The rules first.

Evenly never holds money. UPI goes straight from one friend to another.

Nobody sees anyone else's balance. No public lists, no rankings, no leaderboard.

A friend sees no amounts at all until they verify their number, so a forwarded link gives nothing away.

Reminders are capped. Three, at ten in the morning, on days three, five and seven. Then they stop. They never escalate, and there are no late fees.

Only the person who was paid can confirm a payment. Nobody can fake a settlement, and nothing can be written off to make the numbers look better.

The AI only reads receipts. It never decides who took part or how to split, it never saves on its own, and it's never allowed to make up a value it can't read.

And no personal balances in links or logs, and sign-in codes are rate-limited, so nobody can spam someone's phone.

Then the numbers I watch, which you saw on the scoreboard. "I have paid" reports that the payer marked as not received: zero. People who left a group: zero. Expenses deleted more than a day later, which can mean a dispute: zero. And reminders: three sent by the seventeenth. After the third reminder for any amount, the rule is clear. Evenly doesn't chase any further. That's where the product steps back, and it's up to the friends.

If any of the first three start going up, it means Evenly is causing friction between friends. That matters more to me than the settlement rate going up.

### Slide 21 · Risks and next 30 days (42:00)

Three risks I'm watching.

The biggest one is that Google Pay or PhonePe add scheduled, private reminders. Nothing stops them. My bet is focusing on the person being reminded and working across any UPI app in one group, but I'm honest that it's a real risk.

The second is friends not joining from a link, like Doomsday.

The third is notifications staying off, so reminders don't reach anyone.

For the next thirty days: run the notification experiment, do proper feedback with three groups, two people from each, so I hear both sides of the same money, and run the pricing test.

### Close (43:00)

If there's one thing this project taught me, it's that the maths was never the hard part.

The asking is.

Thank you. I'm happy to take questions.

---

# 30 questions the panel might ask

Keep each answer to two or three sentences, then stop. If they want more, they'll ask.

## Research

**1. "Nine detailed interviews. Is that enough to build on?"**
For finding the problem, yes. The same patterns kept coming up in the other ten conversations too. It's not enough to size a market, and I don't claim it is.

**2. "How do you know you didn't lead people towards your idea?"**
I never asked if they'd use an app. I asked them to walk me through the last time they split something, from the bill to the money coming back, and how they felt at each step.

**3. "Two people said they don't need anything new. Doesn't that kill the idea?"**
For close groups, yes, and I say that in the deck. The unpaid money sat with occasional members, colleagues and trips. That's the segment.

**4. "Did you talk to both sides of the same debt?"**
Not yet. It's my next step: three groups, two people each, to check that both sides remember the money the same way.

**5. "How did you use AI in the research?"**
The conversations were real and the quotes are word for word. I used AI to organise and cluster my notes. The insights and decisions were mine.

**6. "Isn't part payment based on just one person's guess?"**
Yes, it's the weakest evidence in the deck, and I say so. I built it because it took half a day and removes one specific way money gets stuck. If nobody uses it, it's cheap to remove.

## Problem and solution

**7. "Why not just use Splitwise or Google Pay?"**
They solve the maths, and they're good at it. But the payer still has to ask, and everyone in the group can see who owes. Evenly takes the asking off the payer and keeps balances private.

**8. "Isn't an automatic reminder just as awkward as a friend's?"**
It's less personal. It comes from the app at ten in the morning, three times at most, and then it stops. Jaish said one discreet reminder is better than several. I'd test one reminder against three.

**9. "Why three reminders on days 3, 5 and 7?"**
Benazir and Mahima both said things turn sour around the third time someone asks. So three is the ceiling, spaced out, and then the app stops. It's a hypothesis, and the one-versus-three test is how I'd check it.

**10. "What if the payer marks everything as received without checking?"**
Then it's their own money they're misreporting. The important rule is that the friend can't mark themselves as settled. And if a payment never arrived, the payer can say so. That's tracked as a guardrail.

**11. "Why didn't you build in-app payments?"**
Holding money needs licences and trust I don't have, and UPI already works brilliantly. Evenly opens your UPI app with the amount filled in and never touches the money.

**12. "Why a web app instead of a mobile app?"**
The friend who owes won't install an app for one dinner. A link and a code, and they're in. That decision came straight from Tanmay and Yathin.

## Prioritisation

**13. "Walk me through how you prioritised."**
Fifteen features, each tied to a research finding. I scored fourteen with RICE, with impact judged against the settlement rate. UPI pay and payer confirmation came out on top. The leaderboard was cut before scoring.

**14. "Your RICE numbers are your own estimates. How reliable are they?"**
They're estimates, and the confidence score is how I was honest about that. Confidence was based on how many interviews pointed to each feature. RICE helped me compare features, not predict the future.

**15. "You built features with low RICE scores. Why?"**
Part payments and the receipt scan scored low, but each took half a day to a day. And each removes one specific reason money gets stuck or logging gets skipped. RICE is a guide, not a rule.

**16. "What did you cut that you were tempted to keep?"**
Itemised splits, marking who had what on the bill. Yathin and Ankit both care about it. But equal and exact amounts already cover most bills, and it would have taken two days, so it went to version two.

**17. "If you had one more week, what would you build?"**
Probably nothing new. I'd ask for notifications right after someone joins, and nudge the payer to confirm. The data says money gets stuck there, not in missing features.

## Metrics

**18. "Why rupees settled within seven days as your North Star?"**
It's the actual value: money back without asking. It only counts when the payer confirms it, so it can't be faked by tapping "I have paid" or deleting expenses.

**19. "Your settlement rate says 'too early'. Isn't that dodging the question?"**
It counts only expenses at least seven days old, so on the seventeenth there was nothing to count yet. By the twenty-fifth it was 17.9%, far from my 60% target. But seven of ten friends said "I have paid" within three days, so the gap is friends who never joined and payments the payer hasn't confirmed, not unwilling friends.

**20. "Your sample is tiny. What can you really conclude?"**
Nothing statistically. But it shows me where groups drop off, and that's what I need at this stage: where to focus next, not proof.

**21. "Are your test groups in these numbers?"**
Not on the slides; they're left out. The live dashboard leaves them out once I tick them as test groups. They hold very little of the money anyway.

**22. "Why did you miss most of your OKRs?"**
I underestimated how slow it is to get a whole group in, not just one person. I'd keep the targets but give them a longer window. The one I most care about, zero disputes, is on track.

**23. "What's your leading indicator?"**
Whether a second person joins a group within forty-eight hours. If nobody joins, nothing downstream can happen. On the seventeenth it was three of five groups; by the twenty-fifth, five of nine.

## Product and design

**24. "Why do friends verify with a code before seeing amounts?"**
Invite links get forwarded in WhatsApp groups. Without the code, anyone with the link could see what someone owes.

**25. "How accurate is the receipt scan?"**
I don't have an accuracy number yet. It fills in a draft and never saves on its own, and every value is checked by a person. One user tried it and liked how easy it was.

**26. "Zero people turned on notifications. Aren't the reminders useless then?"**
Right now, mostly yes, outside the app. That's exactly why it's my next experiment: ask right after someone joins, and explain the benefit, a quiet reminder instead of a message from a friend.

## Business and strategy

**27. "What stops Google Pay or PhonePe copying this?"**
Nothing, honestly. It's my biggest risk. What I can do is focus on the person being reminded and work across any UPI app in one group. The settlement rate is how I'd prove the approach works.

**28. "Who pays you, if your interviews say people won't?"**
Never the friend who owes. Maybe organisers, for convenience, like scan packs or a trip pass. I'll test it by offering a real price to five organisers and counting who pays.

**29. "What does it cost to run, and what breaks at scale?"**
Almost nothing right now, on free tiers. At scale, the real cost is sign-in texts, which is why there's a daily cap. The AI scan would also cost per use, so it's the natural thing to charge for.

## About you

**30. "What did you learn about being a PM from this?"**
That the first idea is usually the wrong problem. I started thinking about maths, and research told me it was about the asking. And building fast is the easy part. Getting a whole group to actually use something is much harder.
