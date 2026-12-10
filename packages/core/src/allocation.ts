import { assertPaise, formatINR, MoneyError, sum, type Paise } from './money.js';
import type { ShareInput } from './split.js';

export interface PaymentInput {
  memberId: string;
  amount: Paise;
}

/** One row of expense_shares: `debtorId` owes `creditorId` `amount` for this expense. */
export interface Allocation {
  debtorId: string;
  creditorId: string;
  amount: Paise;
}

/**
 * Turns "who paid" and "who consumed" into explicit debtor -> creditor rows,
 * so every outstanding rupee keeps its real creditor (needed for confirmation).
 *
 * Deterministic algorithm:
 *  1. Each payer first covers their own share (self rows: nothing is owed).
 *  2. Remaining debts are matched to remaining credits in input order.
 * Both sides balance exactly to the paisa: every member's rows sum to their share,
 * and every payer's rows sum to what they paid.
 */
export function allocate(payments: readonly PaymentInput[], shares: readonly ShareInput[]): Allocation[] {
  const payerIds = payments.map((p) => p.memberId);
  if (payments.length === 0) throw new MoneyError('Select who paid');
  if (new Set(payerIds).size !== payerIds.length) throw new MoneyError('Duplicate payer');
  payments.forEach((p) => {
    assertPaise(p.amount, 'paid amount');
    if (p.amount === 0) throw new MoneyError('Each payer must have paid more than zero');
  });
  const paid = sum(payments.map((p) => p.amount));
  const owed = sum(shares.map((s) => s.amount));
  if (paid !== owed) throw new MoneyError(`Amounts paid add up to ${formatINR(paid)} but the expense total is ${formatINR(owed)}`);

  const credit = new Map(payments.map((p) => [p.memberId, p.amount]));
  const debt = new Map(shares.map((s) => [s.memberId, s.amount]));
  const rows: Allocation[] = [];
  const push = (debtorId: string, creditorId: string, amount: Paise) => {
    if (amount <= 0) return;
    const existing = rows.find((r) => r.debtorId === debtorId && r.creditorId === creditorId);
    if (existing) existing.amount += amount;
    else rows.push({ debtorId, creditorId, amount });
  };

  // 1. Self-cover.
  for (const p of payments) {
    const own = debt.get(p.memberId) ?? 0;
    const covered = Math.min(own, credit.get(p.memberId)!);
    push(p.memberId, p.memberId, covered);
    debt.set(p.memberId, own - covered);
    credit.set(p.memberId, credit.get(p.memberId)! - covered);
  }

  // 2. Match remaining debts to remaining credits, in input order.
  for (const s of shares) {
    let remaining = debt.get(s.memberId) ?? 0;
    for (const p of payments) {
      if (remaining === 0) break;
      const available = credit.get(p.memberId)!;
      if (available === 0) continue;
      const take = Math.min(available, remaining);
      push(s.memberId, p.memberId, take);
      credit.set(p.memberId, available - take);
      remaining -= take;
    }
    debt.set(s.memberId, remaining);
  }

  return rows;
}
