import { assertPaise, formatINR, MoneyError, sum, type Paise } from './money.js';

export interface ShareInput {
  memberId: string;
  amount: Paise;
}

/**
 * Equal split with deterministic rounding: leftover paise go one each to the
 * first members in the given order. ₹100 / 3 -> 33.34, 33.33, 33.33.
 */
export function equalSplit(total: Paise, memberIds: readonly string[]): ShareInput[] {
  assertPaise(total, 'total');
  if (total === 0) throw new MoneyError('Amount must be greater than zero');
  if (memberIds.length === 0) throw new MoneyError('Select at least one participant');
  if (new Set(memberIds).size !== memberIds.length) throw new MoneyError('Duplicate participant');
  const base = Math.floor(total / memberIds.length);
  let remainder = total - base * memberIds.length;
  return memberIds.map((memberId) => {
    const extra = remainder > 0 ? 1 : 0;
    remainder -= extra;
    return { memberId, amount: base + extra };
  });
}

/** Validates a custom fixed-amount split. Zero shares are dropped (that member did not participate). */
export function customSplit(total: Paise, shares: readonly ShareInput[]): ShareInput[] {
  assertPaise(total, 'total');
  if (total === 0) throw new MoneyError('Amount must be greater than zero');
  const ids = shares.map((s) => s.memberId);
  if (new Set(ids).size !== ids.length) throw new MoneyError('Duplicate participant');
  shares.forEach((s) => assertPaise(s.amount, 'share'));
  const nonZero = shares.filter((s) => s.amount > 0);
  if (nonZero.length === 0) throw new MoneyError('Select at least one participant');
  const allocated = sum(nonZero.map((s) => s.amount));
  if (allocated !== total) {
    throw new MoneyError(`Shares add up to ${formatINR(allocated)} but the total is ${formatINR(total)}`);
  }
  return nonZero.map((s) => ({ ...s }));
}
