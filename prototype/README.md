# Evenly

**Split fairly. Settle easily. Stay friends.**

A mobile-first UI prototype for tracking shared expenses among friends. It uses mock data and local state only: no backend and no payments.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
```

## Screens

| Route | Screen |
| --- | --- |
| `#/` | Home dashboard: welcome, owe/owed overview, pending settlements, recent groups and expenses |
| `#/groups` | All groups with search, category filter (Friends / Trips / Office / Other), new-group sheet |
| `#/groups/:id` | Group details: members, your balances in the group, expense and payment feed |
| `#/add?group=:id` | Add expense: title, amount, payer, participants, live equal-split preview, note, validation |
| `#/balances` | Balances and settlements: per-person balances, mark as paid / received, confirm incoming payments |
| `#/activity` | Activity across all groups, filterable by expenses / payments |
| `#/profile` | Profile, preferred currency, notification preferences, account settings |

## Structure

```
src/
  types.ts                 Domain types (money stored in minor units)
  data/mock.ts             Mock members, groups, expenses, settlements
  store/AppStore.tsx       useReducer-based store + actions (swap for an API later)
  store/selectors.ts       Derived data hooks: balances, group summaries, pending settlements
  lib/balances.ts          Pairwise debt calculation (no debt simplification on purpose)
  lib/split.ts             Equal split, remainder-safe
  lib/format.ts            Currency/date formatting, helpers
  components/ui/           Reusable primitives: Button, Card, Avatar, Chip, Field, Sheet, Toggle, Toast…
  components/features/     Domain components: GroupCard, ExpenseRow, SettleSheet, NewGroupSheet…
  components/layout/       AppShell (bottom nav on mobile, sidebar on desktop)
  pages/                   One file per screen
```

## Product decisions in this prototype

- **Settlement flow**: the person who owes taps *Mark as paid*, and the payment stays *Awaiting confirmation* until the person receiving it confirms. The receiver can also record *Mark as received* directly.
- **Privacy**: in a group you only see balances that involve you. Other members' balances with each other are hidden, and so are payments between other people.
- **Tone**: "You owe" uses a soft amber instead of red. The app sends no reminders and shows no leaderboards or "worst payer" lists.
- **Loading states** are simulated once per session (`lib/useSimulatedLoading.ts`), so remove that hook when real data fetching lands.
- **Currency** preference changes how amounts are displayed. It does not convert between currencies.
