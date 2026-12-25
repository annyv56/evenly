# Evenly: speaking script (about 15 minutes)

Read it a couple of times, then talk it rather than read it. The times are rough guides; the live demo sits in the middle (slide 12).

## Slide 1 ·   (0:00)

Hi, I'm Ananya. For my capstone I built Evenly. It's a small web app for a very ordinary problem: you pay for your friends, and then you have to ask them for the money. Sometimes more than once.

Evenly is live, real groups are using it, and in the next fifteen minutes I'll take you through what I found when I spoke to people, what I built and why, and what the numbers say so far.

## Slide 2 ·   (0:30)

Let me start with two people I spoke to.

Akshat paid for taxis and lunch on a work trip, and one colleague just didn't pay him back. He had to keep reminding him, and he said it made him feel embarrassed and awkward. But he had to do it.

Benazir has a friend who hasn't paid for a year. They reminded him two or three times, and then they just let it go, because asking again felt worse than losing the money.

That feeling is what this whole project is about.

## Slide 3 ·   (1:10)

I spoke to nineteen people. Nine of those were proper, longer conversations, and the other ten were quick chats that kept bringing up the same things.

I tried to hear both sides: people who usually pay, and people who usually owe. Friend groups, a family circle, trip groups, colleagues.

And instead of asking "would you use an app like this", I asked each person to walk me through the last time they split something. From the bill, to the money actually coming back.

## Slide 4 ·   (1:50)

This is where the money actually goes.

Movies and dinners, about once a month, and usually the organiser pays. Weekend plans, where a different person pays at each place and often nobody splits at all, so over time one person just pays more.

Trips, where four people pay for different things and someone adds it all up later. Work travel. And the small stuff: a hundred, a hundred and fifty rupees. Too small to ask about. But Yathin pointed out it quietly adds up to five or six hundred.

## Slide 5 ·   (2:30)

The first and biggest insight surprised me a bit. Nobody struggles with the maths. Every single person who paid already had Splitwise or a UPI split.

What hurts is asking again. Benazir stopped after two or three reminders. Mahima said by the third time it gets irritating. Akshat felt embarrassed.

And from the other side, Yathin said if a friend presses a reminder at 2 AM, he'd think: this guy is not sleeping and expecting me to pay. So a reminder from a friend doesn't really fix it. It just moves the awkwardness to the other person.

## Slide 6 ·   (3:15)

Two more things came up again and again.

One: the money that goes unpaid isn't with close friends. They pay the same day. It's the occasional member, the colleague, the friend's friend. And these people don't want another app. They want to pay from the UPI app they already use.

Two: arguments start when several people pay, or when not everyone had everything. Drinks, veg and non-veg, the activity only two people did. Yathin called the after-trip money talk "a very bad discussion".

## Slide 7 ·   (3:55)

So I ended up with two people to design for.

Rohan pays. He's fine asking once. He hates asking a third time.

Kabir owes. He'll happily pay if it's one tap, but he hates feeling chased and he won't install anything new.

And I want to be honest here: two people told me today's tools are already enough for them. Close groups that settle in a day don't need Evenly. That's not who I'm building for.

## Slide 8 ·   (4:35)

Putting that together, here's the problem.

People who pay upfront for outings, trips and work travel want their money back without having to ask twice. Today, even with apps that do the maths, they still have to keep reminding whoever hasn't paid. And after two or three tries they either give up, or they start to resent it.

So Evenly does the reminding for them, privately, and makes paying back a two-tap thing.

## Slide 9 ·   (5:05)

There's plenty out there already. Splitwise does the maths really well. Google Pay, PhonePe and Paytm all have split features now, and paying is right there.

But look at the first row. In every one of them, it's still the payer who has to ask. And everyone in the group can see who owes.

That's the gap. And to be fair to them, they win on being already installed and trusted. I'll come back to that risk at the end.

## Slide 10 ·   (5:45)

I listed fifteen ideas and scored fourteen of them with RICE, mostly on how much each one would move the settlement rate.

Paying with UPI in two taps and the payer confirming came out on top, then the private reminders and the invite link. Part payments scored lower, but they took half a day, so they went in too. Things like itemised receipts and WhatsApp reminders went to v2.

The fifteenth I cut without even scoring it: a leaderboard of who pays fastest. That just shames people. I also left out a write-off button, and there's no wallet. Evenly never touches the money.

## Slide 11 ·   (6:30)

Here's the loop I built.

The payer logs the bill once, by typing it or scanning the receipt. Each friend gets a link, verifies with a one-time code, and sees only their own share. If they forget, Evenly reminds them privately on day three, five and seven, and then it stops. They pay from any UPI app.

One small thing from research here. Akshat felt his colleague was partly waiting for his salary to come in. When you only have part of the money, you usually pay nothing and then forget about it. So before paying, you can change the amount and pay just some of it now. Evenly works out what's left and keeps reminding only for that. Nobody has to do the maths. And only the person who was paid can mark it as received. That confirmation is the only thing that counts as settled.

Three rules I didn't bend: Evenly never holds money, nobody else sees who owes, and the AI only reads receipts. It never decides who pays or how to split.

## Slide 12 ·   (7:20)

These are the real screens. The invite shows who invited you, but no amounts until you verify your number. Then just your own share and one button.

Let me show you how this works live.

[LIVE DEMO, about 3.5 minutes. Switch to the browser in phone view.]
1. As the payer: open a group, add a dinner. Scan a receipt, check the amount, split it equally. "I log it once, and Evenly works out every share."
2. Open the invite link in a second window: "My friend sees who invited them but no amounts. They verify their number with a code, and now they only see their own share."
3. Tap Pay with UPI and show that you can edit the amount to pay part of it. Then "I have paid". "UPI opens with the amount filled in. If you can only pay some of it today, change it. Evenly keeps track of the rest. Reporting pauses the reminders."
4. Back as the payer: confirm received. "Only I can mark it received. That's what counts as settled."
5. Show the notifications settings: "If they forget, Evenly reminds them privately on days 3, 5 and 7, and then stops. I never have to ask."
6. Open /admin for a few seconds: "And this is where I track the numbers, which I'll show you next."

## Slide 13 ·   (10:50)

So how do I know if it's working?

My North Star is the rupees settled within seven days, each week. And it only counts when the person who got paid confirms it. Saying "I have paid" isn't enough, and deleting an expense doesn't help.

It only goes up if three things go up together: more people join, groups come back, and more of the money actually gets paid.

## Slide 14 ·   (11:20)

Here's where it stands today. These numbers come straight from my admin dashboard, and they include my two small test groups, which hold very little of the money.

Eight people onboarded. And one group, The Trippers, has come back and logged expenses on a second day.

The settlement rate finally has a number: seventeen point nine percent. Of about seven thousand two hundred rupees owed on expenses that are at least a week old, around twelve hundred and ninety was confirmed paid within seven days.

That's low, but look at what sits underneath it. Seven out of ten friends said "I have paid" within three days. So people are willing to pay. The money gets stuck in two places: friends who never joined the group, and payments the payer still hasn't confirmed.

On the guardrails, nothing is going wrong between friends: no disputes, nobody left a group, nothing deleted late. Nine reminders went out, and three amounts are still unpaid after all three. Those I don't chase any further.

## Slide 15 ·   (12:05)

This is the group funnel as it stood on the seventeenth.

Five real groups created. Three got a second person in. Two have more than one active member, and only one has come back on another day.

So there are two places I'm losing groups. First, getting the second person in. In Doomsday, the person who paid logged three thousand two hundred rupees on their own, and the friend never opened the app. Second, coming back. Groups only come back at their next outing, so that one takes weeks, not days.

Since this chart, it's grown a bit: nine groups now, five of them got a second person in within forty-eight hours, and seven of ten invited friends have joined.

## Slide 16 ·   (12:45)

These were my OKRs, and I'll be straight with you: I'm well short on most of them.

The settlement rate is seventeen point nine percent against a target of sixty. Eight users against twenty. One repeat group against five. I haven't run the pricing test yet, and I've only had one proper feedback conversation.

What's on track: no disputes at all, and five of nine groups got a second person in within two days, close to the sixty percent I was aiming for.

## Slide 17 ·   (13:15)

A few things real use has taught me.

One person tried the receipt scan and really liked how easy it was. At least two groups were started by someone other than me, which is a nice sign.

But the one that worried me: not one of the eight people onboarded has turned on phone notifications. So my reminders are only reaching people inside the app, which kind of defeats the point. And it shows: three amounts are still unpaid after all three reminders.

So my next experiment is to ask for notifications right after someone joins, and tell them why: you'll get a quiet reminder from the app, instead of a message from your friend. I'll measure how many turn it on and whether more money gets settled in seven days, and I'll watch that nobody leaves a group because of it.

## Slide 18 ·   (14:00)

For go-to-market, I'm starting with the person who usually pays. They feel this the most, and they bring everyone else in with one link. Trips and colleague groups first, because that's where money actually went unpaid in my research.

The growth loop is simple. Someone logs a bill, friends pay without being asked. And next time, one of those friends is the one paying, and they already know where to put it.

It's early, but there's a bit of that already: ten friends were invited, seven joined, and at least two groups were started by someone other than me.

## Slide 19 ·   (14:30)

On money. Logging, reminders and confirming stay free, and the friend who owes never pays anything.

The person who might pay is the organiser, for convenience. Something like a pack of receipt scans, or a trip pass for one group.

Honestly, the evidence is thin right now. One person liked the scan, but two people in my research said they wouldn't pay for anything more. So my next step isn't to build payments. It's to offer the scan pack to five organisers and see who actually pays.

## Slide 20 ·   (15:00)

To close.

The biggest risk is that Google Pay or PhonePe add scheduled reminders. The second is friends not joining from a link, like in Doomsday. And the third is notifications staying off.

For the next thirty days: run the notification experiment, do proper feedback with three groups, two people each, and run the pricing test.

If there's one thing I learned, it's that the maths was never the hard part. The asking is.

Thank you. Happy to take questions.
