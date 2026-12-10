import type { Expense, Group, Money, Settlement } from '../types';
import { splitEqually } from './split';

export interface Debt {
  fromId: string;
  toId: string;
  amount: Money;
}

/**
 * Direct, pair-by-pair debts inside one group. We deliberately do not
 * "simplify" debts across people: what you see is exactly what happened.
 */
export function groupDebts(expenses: Expense[], settlements: Settlement[]): Debt[] {
  const owed = new Map<string, Money>(); // key "a|b" => a owes b
  const add = (a: string, b: string, amt: Money) => {
    if (a === b || amt === 0) return;
    const key = `${a}|${b}`;
    owed.set(key, (owed.get(key) ?? 0) + amt);
  };

  for (const e of expenses) {
    const shares = splitEqually(e.amount, e.participantIds);
    for (const [pid, share] of Object.entries(shares)) add(pid, e.paidBy, share);
  }
  // A confirmed payment from A to B cancels out A's debt to B.
  for (const s of settlements) {
    if (s.status === 'confirmed') add(s.toId, s.fromId, s.amount);
  }

  const debts: Debt[] = [];
  const seen = new Set<string>();
  for (const key of owed.keys()) {
    const [a, b] = key.split('|') as [string, string];
    const pair = [a, b].sort().join('|');
    if (seen.has(pair)) continue;
    seen.add(pair);
    const net = (owed.get(`${a}|${b}`) ?? 0) - (owed.get(`${b}|${a}`) ?? 0);
    if (net > 0) debts.push({ fromId: a, toId: b, amount: net });
    if (net < 0) debts.push({ fromId: b, toId: a, amount: -net });
  }
  return debts;
}

/** Positive = they owe you. Negative = you owe them. */
export interface PersonBalance {
  personId: string;
  net: Money;
  byGroup: { groupId: string; net: Money }[];
}

export function balancesForUser(
  userId: string,
  groups: Group[],
  expenses: Expense[],
  settlements: Settlement[],
): PersonBalance[] {
  const map = new Map<string, PersonBalance>();
  for (const g of groups) {
    const debts = groupDebts(
      expenses.filter((e) => e.groupId === g.id),
      settlements.filter((s) => s.groupId === g.id),
    );
    for (const d of debts) {
      if (d.fromId !== userId && d.toId !== userId) continue;
      const other = d.fromId === userId ? d.toId : d.fromId;
      const signed = d.toId === userId ? d.amount : -d.amount;
      const entry = map.get(other) ?? { personId: other, net: 0, byGroup: [] };
      entry.net += signed;
      entry.byGroup.push({ groupId: g.id, net: signed });
      map.set(other, entry);
    }
  }
  return [...map.values()].filter((b) => b.net !== 0).sort((a, b) => Math.abs(b.net) - Math.abs(a.net));
}

/** Your net position within a single group. Positive = you get back. */
export function userNetInGroup(userId: string, expenses: Expense[], settlements: Settlement[]): Money {
  return groupDebts(expenses, settlements).reduce((sum, d) => {
    if (d.toId === userId) return sum + d.amount;
    if (d.fromId === userId) return sum - d.amount;
    return sum;
  }, 0);
}

export function totals(balances: PersonBalance[]) {
  let youOwe = 0;
  let owedToYou = 0;
  for (const b of balances) {
    if (b.net > 0) owedToYou += b.net;
    else youOwe += -b.net;
  }
  return { youOwe, owedToYou };
}
