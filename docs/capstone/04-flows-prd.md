# Step 4: User flows, PRD & wireframes

## Journey maps

### 1. A shared expense being logged
| Stage | Person who paid does | Evenly does | How they feel | Risk |
|---|---|---|---|---|
| After the bill | Opens the group, taps **Add expense** | Offers **Scan receipt** or manual entry | Wants it done in seconds | Drops it if it's slow |
| Enter | Scans or types amount, picks who was there, who paid | AI reads the receipt; person reviews and edits; nothing is saved without review | In control | Wrong amount if not reviewed |
| Split | Equal, exact amounts, or several payers | Works out each share to the paisa; shows who owes whom | Relieved: no maths | |
| Save | Saves | Each person involved gets an in-app (and phone) notification with only their own share | Done; no message to send | Friend not yet joined → reminders wait until they join |

### 2. A friend seeing what they owe
| Stage | Friend does | Evenly does | Feels | Risk |
|---|---|---|---|---|
| Gets link | Opens the invite link | Shows who invited them and the group, **no amounts** | Curious, not ambushed | Ignores the link |
| Verifies | Enters their number and the one-time code | Checks the number matches the invited one | Safe: nobody else can see this | Forwarded link is useless to others |
| Sees balance | Sees only their own share and who it's to | No other members' debts are shown | Fair, private | |
| Pays | Taps **Pay with UPI** | UPI app opens with payee and exact amount | Effortless | UPI app quirks → copy UPI ID fallback |
| Reports | Taps **I have paid** (or a part amount) | Pauses reminders; asks the payer to confirm | Done | |

### 3. An amount still unsettled after a week
| Day | What happens | Friend's experience | Payer's experience |
|---|---|---|---|
| 3 | Gentle private reminder | "A gentle reminder about 'Dinner'" | Didn't have to ask |
| 5 | "Still pending" reminder | Can pay from the notification | Sees it's still owed |
| 7 | Final reminder, then reminders stop | No more nudges | Balance stays visible; next step is a human one, if they want |
| If reported but payer says not received | Reminders resume at the next checkpoint, without catching up | Not punished for a mix-up | Stays in control |

### 4. The same group's next outing
| Stage | What happens | Why it brings them back |
|---|---|---|
| Next plan | Payer opens the same group, adds the new expense | The group and members already exist: 10 seconds |
| Balances | New shares add to anything still open; each person still sees only their own total | One running number per friend |
| Settle | "Pay everything to [name]" settles several expenses in one go | Less effort the more they use it |
| Habit | Group's expenses on 2+ days count as a repeat group | |

## PRD: Evenly v1

**Problem.** Friends split outings, one person pays, and the money often isn't paid back for weeks because asking is awkward and paying back takes effort at the wrong moment. [FILL: one line of evidence from Step 1]

**Users.** The person who usually pays (initiates, logs, confirms) and the friends who owe (join from a link, pay, report). Groups of 3–8 friends in India who already use UPI.

**Solution.** A mobile web app where the payer logs a shared expense once; Evenly works out who owes whom, privately reminds the friends who owe on days 3/5/7, opens UPI with the exact amount, and asks the payer to confirm receipt. Evenly never holds or moves money.

**v1 scope.**
- Sign in with a one-time code to your mobile number (Firebase SMS, capped at 10 a day).
- Groups; invite by link; invitee verifies the invited number before seeing anything.
- Expenses: equal, exact and multi-payer splits; paise-exact rounding; edit/cancel with audit trail.
- AI receipt scan: draft only, reviewed before saving; AI never chooses participants or splits.
- Balances: private per person; who-owes-whom keeps the real payer for every share.
- Pay with UPI (intent link + copy UPI ID); "I have paid", including part payments and "pay everything to one person".
- Payer confirms or says "not received"; only confirmed payments count as settled.
- Reminders on days 3, 5, 7 only; in-app inbox and free phone notifications.
- Admin dashboard: scoreboard, funnel, group health, acquisition log, feedback notes.

**Success metrics.** Users onboarded, repeat groups (expenses on 2+ days), settlement rate within 7 days (by value, confirmed by the payer), as defined in Step 2. Guardrails in Step 6.

**Out of scope.** Holding or moving money, wallets, lending, interest, late fees; rent and landlord payments; business billing; personal budgeting; trip booking; public debt lists or rankings; marking money settled without payment.

## Wireframes: the 3 screens that decide whether money gets settled

Use the real screens (in the repo under `docs/screenshots/`):

1. **Your balance + Pay with UPI** (`2-guest-private-balance.png`, `3-pay-with-upi.png`): the friend who owes sees only their share and one big button. If this takes more than two taps, the settlement rate drops.
2. **Payer confirms** (`5-creditor-confirms.png`): "Neha says she paid ₹400. Did you receive it?" Only this turns a payment into a settlement.
3. **Invite preview** (`1-guest-invite-preview.png`): the first thing a friend sees. No amounts, who invited them, one step to verify. If they don't get past this, nobody is onboarded.

## Design rationale: keeping it light for the friend who owes

- **No sign-up:** a link and a one-time code; no password, no profile, no app to install.
- **Only their own number:** they never see other people's debts, so it never feels like a public list.
- **One action per screen:** balance → Pay with UPI → I have paid.
- **The app reminds, not the friend:** the payer never has to send an awkward message.
- **Reminders stop after day 7:** being reminded never turns into being chased.
- **Part payments allowed:** paying something now beats waiting until they can pay everything.
- **Neutral words:** "pending", "whenever you're ready"; never "overdue", "debt", or red warnings.
