import type { Money } from '../types';

/**
 * Splits an amount equally. Any leftover minor units (e.g. ₹100 / 3)
 * are distributed one by one so the shares always add up exactly.
 */
export function splitEqually(amount: Money, memberIds: string[]): Record<string, Money> {
  const shares: Record<string, Money> = {};
  if (memberIds.length === 0 || amount <= 0) return shares;
  const base = Math.floor(amount / memberIds.length);
  let remainder = amount - base * memberIds.length;
  for (const id of memberIds) {
    shares[id] = base + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder--;
  }
  return shares;
}
