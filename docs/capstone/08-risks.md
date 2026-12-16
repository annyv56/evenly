# Step 8: Risks, trade-offs & constraints

## Risk table

| Risk | Likelihood | Impact | Mitigation (built or planned) |
|---|---|---|---|
| **The app makes a friendship worse:** a reminder feels like being called out | Medium | High | Reminders are private, worded neutrally, only on days 3/5/7, then stop; no group-wide messages; no rankings |
| **Same person still pays and chases** (only the payer uses Evenly) | High | High | Friend joins from a link with one code, sees only their share and pays in two taps; "one person logging" flagged in admin for follow-up |
| **Money details handled carelessly** (balances seen by the wrong person) | Low | High | Invitee must verify the invited number before seeing anything; balances private per person; no amounts in links or logs; admin sees masked numbers and no personal balances |
| **Disputes: "I paid" vs "I didn't get it"** | Medium | Medium | Only the payer confirms; "not received" resumes reminders without catching up; "not received" rate tracked as a guardrail |
| **Charging costs trust** | Medium | High | Core loop free forever; never charge the person who owes; no ads, no selling data, no late fees |
| **Wrong amounts from AI receipt scan** | Medium | Medium | Draft only; person reviews every field; AI never decides participants or splits; unreadable receipts say so |
| **SMS costs or abuse of sign-in texts** | Low | Medium | 10 texts a day cap, India only, per-number and per-IP limits; admin can allow more for one day |
| **UPI link doesn't open correctly on some phones** | Medium | Medium | "Copy UPI ID" fallback; payment is only settled when the payer confirms |
| **Free hosting sleeps or limits** | Medium | Low | Optional keep-awake monitor; move to a paid tier once there are many real users |
| **Metrics inflated** (test accounts, backdating, deleting debts) | Low | High | Admin exclusions; days counted by entry date; late deletions stay unpaid; only confirmed money counts |

## Trade-offs: what we chose not to optimise for

- **Not a payments app.** Evenly never holds or moves money. Less control over whether payment really happened, but no licence, no float, no risk with friends' money, and it follows the brief.
- **Fewer reminders, lower pressure.** More reminders might raise the settlement rate short-term, but would make the friend who owes feel chased. We stop after three.
- **Privacy over visibility.** A group-wide "who owes what" view would create social pressure that might move money faster. We chose not to: it's shaming.
- **Web app, not a native app.** No app store installs, so friends join instantly from a link; the cost is weaker notifications on iPhone (home-screen install needed).
- **Manual confirmation over automation.** The payer has to tap "received". It adds a step, but it's what makes the settlement rate honest.
- **Small, free sign-in cap.** 10 texts a day limits growth on a busy day, in exchange for no surprise bills during testing.

## The uncomfortable one

> This has to be yours: write it in your own words. Candidates, pick the one you genuinely doubt most:
> - **Stopping reminders after day 7.** Is that respectful, or does it just leave the payer back where they started?
> - **Requiring the payer to confirm.** If payers don't bother tapping "received", the settlement rate under-counts real payments.
> - **Charging the organiser.** The person already doing the most work is the one asked to pay.
> - **Private balances only.** Would a gentle group view help settle faster without shaming?

[FILL: The decision I'm least sure about is … because … What would change my mind: …]

## Written guardrails: how Evenly gets money settled without anyone feeling chased or judged

1. **The app asks, never the friend.** Reminders come from Evenly, privately, never from the payer.
2. **Three reminders, then stop.** Days 3, 5 and 7, nothing more. No escalation, no daily nagging, no notifications to others.
3. **Only the two people involved see a debt.** No group lists, rankings, or "most overdue".
4. **Neutral language.** "Pending", "whenever you're ready". Never "overdue", "debt", red warnings or countdowns.
5. **Reporting is never punished.** A mix-up resumes reminders at the next checkpoint without catching up.
6. **Nothing settles without the payer.** No auto-settle, no write-off that counts as paid.
7. **Paying a part is fine.** Part payments are welcomed, not flagged.
8. **The friend who owes never pays Evenly.** Any charge is for the organiser's convenience.
9. **We watch for harm.** "Not received" rate, people leaving groups, and late deletions are tracked as guardrails and reviewed weekly.
