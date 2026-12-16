# Step 6: Metrics & user feedback

> Before copying numbers: mark your own and test accounts (Admin → Accounts) and test groups (Admin → Groups). Every number below then leaves them out automatically.

## North Star Metric

**₹ settled within 7 days per week**: money owed on shared expenses that the person who was paid confirmed receiving within 7 days, counted for real groups only (test accounts excluded).

Why this one:
- It's the value for both personas: the payer gets their money without asking; the friend who owes has cleared it.
- It can't be faked: "I have paid" doesn't count, deleting debts doesn't help, nothing can be written off (Step 2 rules).
- It grows only if the three scoreboard numbers grow: more people onboarded × more repeat groups × higher settlement rate.

| Input metric | Moves the North Star by | Where to see it |
|---|---|---|
| Users onboarded | More people with money to settle | Admin → Scoreboard |
| Repeat transactions (groups with expenses on 2+ days) | More expenses per group | Admin → Scoreboard, Funnel |
| Settlement rate (by value, within 7 days) | More of what's owed actually settled | Admin → Scoreboard |

## OKRs (capstone period: [FILL: dates])

Targets are proposals; set them to what you think is achievable, and report the actual number honestly even if it's lower.

| Objective | Key result | Target | Actual |
|---|---|---|---|
| **O1. Friends pay back without anyone asking** | Settlement rate (by value, payer-confirmed within 7 days) | 60% | [FILL] |
| | Median time from expense to confirmed payment | ≤ 3 days | [FILL] |
| | "I have paid" reports marked not received (guardrail) | ≤ 5% | [FILL] |
| **O2. Groups make Evenly how they split** | Real users onboarded | 20 | [FILL] |
| | Real groups with expenses on 2+ days | 5 | [FILL] |
| | Groups where a second person joined within 48 hours | 60% | [FILL] |
| **O3. Learn what people value enough to pay for** | Organisers offered the paid receipt-scan pack | 5 | [FILL] |
| | Organisers who actually paid | 1 | [FILL] |
| | Feedback conversations (3 groups, 2+ people each) | 6 | [FILL] |

**Qualitative signals tracked alongside:** answers to "who did the following up this time?" (want: "nobody, the app did"), whether a reminder felt pushy (P04, P09), and reasons someone didn't use Evenly when they could have. Logged in Admin → Outreach → feedback.

## Scoreboard (as of [FILL: date and time])

| Metric | Current number | Detail shown in admin |
|---|---|---|
| Users onboarded | [FILL] | [FILL: joined from an invite / created a group] |
| Repeat transactions (groups with expenses on 2+ days) | [FILL] | [FILL: of N groups with a shared expense] |
| Settlement rate (by value, confirmed within 7 days) | [FILL]% | [FILL: ₹ settled of ₹ owed; not yet 7 days old: ₹ … of ₹ …] |

## How each number was measured

Measured automatically from the live database by the admin dashboard; definitions are in Step 2. In short:
- **Users onboarded:** real people who joined a real group through the app and are part of at least one shared expense. Own and test accounts excluded.
- **Repeat transactions:** real groups with shared expenses *entered* on 2+ different days (India time), so backdating can't count.
- **Settlement rate:** money owed on shared expenses at least 7 days old, and the share of it the person owed *confirmed* receiving within 7 days. "I have paid" alone doesn't count; deleting an expense after a day keeps it in as unpaid; nothing can be written off.

## Leading indicators (earlier signals)

| Indicator | Why it predicts the scoreboard | Current |
|---|---|---|
| Invited friends who joined | No join, no onboarded user | [FILL]% |
| Groups where a second person joined within 48 hours | Groups that don't get a second person in 2 days rarely come back | [FILL]% |
| Friends who tapped "I have paid" within 3 days | Early reporting predicts settling within 7 | [FILL]% |
| Onboarded people with phone notifications on | Reminders that don't arrive can't work | [FILL]% |
| Median time from expense to confirmed payment | Faster = habit forming | [FILL] hours |

## Guardrails (is it making things worse between friends?)

| Guardrail | Why it matters | Current |
|---|---|---|
| "I have paid" reports the payer marked as not received | Disputes or mix-ups between friends | [FILL]% |
| People who left a group | The app may be causing friction | [FILL] |
| Expenses deleted more than a day after entry | Can signal arguments over amounts | [FILL] |
| Amounts still unpaid after all 3 reminders | Reminders aren't working; we never escalate further | [FILL] |
| Private reminders sent | Must stay at 3 or fewer per amount owed | [FILL] |
| Groups where only one person is active | The payer is back to doing everything | [FILL] |

## Feedback round (3+ groups, 2+ people each)

Ask about what changed in how the group handles money, not what they think of the app:
1. Think of the last outing you logged in Evenly. What happened to the money afterwards?
2. Compared with before, who did the following up this time? How did that feel?
3. When you got a reminder, what did you do next?
4. Was there a moment you didn't use Evenly when you could have? Why?
5. Next time your group goes out, how will you split it?

Record each answer in **Admin → Outreach → Add feedback** (it also counts the groups with 2+ people), then export the Feedback CSV.

### Group 1: [FILL: group name]
| Person | Role in the outing | What changed (their words) |
|---|---|---|
| [FILL] | Paid / owed | "[FILL]" |
| [FILL] | | "[FILL]" |

### Group 2: [FILL]
| Person | Role | What changed |
|---|---|---|
| [FILL] | | "[FILL]" |
| [FILL] | | "[FILL]" |

### Group 3: [FILL]
| Person | Role | What changed |
|---|---|---|
| [FILL] | | "[FILL]" |
| [FILL] | | "[FILL]" |

**Patterns across groups:** [FILL: 2–3 bullets]

## Drop-off hypothesis

From **Admin → Funnel** (the biggest drop is highlighted):

| Funnel | Step with the biggest drop | Numbers |
|---|---|---|
| Groups | [FILL: e.g. "a second person joined"] | [FILL: X of Y] |
| Invited friends | [FILL: e.g. "opened the link"] | [FILL: X of Y] |

**Hypothesis:** We lose [FILL: who] at [FILL: step] because [FILL: reason, backed by what you observed or heard: quote]. If we [FILL: change], then [FILL: metric] will rise.

## One planned experiment

> Pick the one that matches your biggest drop. Option A is written out; swap if your funnel points elsewhere.

**Option A: if groups stall before a second person joins.**
- *Change:* when nobody has joined 24 hours after a group is created, show the creator a ready-to-send WhatsApp message with the invite link.
- *Test:* the next [FILL: number] new groups, alternating with and without the prompt.
- *Measure:* groups where a second person joined within 48 hours (leading indicator) and users onboarded.
- *Success:* [FILL: e.g. +15 percentage points]. *Guardrail:* no rise in people leaving groups.

**Option B: if friends join but don't pay.** Move the first reminder from day 3 to day 2 for half of new expenses; measure settlement rate and the "not received" guardrail.
