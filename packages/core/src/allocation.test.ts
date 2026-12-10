import { describe, expect, it } from 'vitest';
import { allocate } from './allocation.js';
import { equalSplit } from './split.js';
import { sum } from './money.js';

const owedBy = (rows: ReturnType<typeof allocate>, id: string) => sum(rows.filter((r) => r.debtorId === id).map((r) => r.amount));
const creditOf = (rows: ReturnType<typeof allocate>, id: string) => sum(rows.filter((r) => r.creditorId === id).map((r) => r.amount));

describe('allocate', () => {
  it('single payer: everyone else owes the payer their share', () => {
    const rows = allocate([{ memberId: 'rahul', amount: 120000 }], equalSplit(120000, ['rahul', 'neha', 'aman']));
    expect(rows).toEqual([
      { debtorId: 'rahul', creditorId: 'rahul', amount: 40000 },
      { debtorId: 'neha', creditorId: 'rahul', amount: 40000 },
      { debtorId: 'aman', creditorId: 'rahul', amount: 40000 },
    ]);
  });

  it('payer who did not participate is owed everything', () => {
    const rows = allocate([{ memberId: 'p', amount: 1000 }], equalSplit(1000, ['a', 'b']));
    expect(rows.every((r) => r.creditorId === 'p' && r.debtorId !== 'p')).toBe(true);
  });

  it('multiple payers: preserves exact marginals and real creditors', () => {
    const payments = [
      { memberId: 'rahul', amount: 100000 },
      { memberId: 'neha', amount: 50000 },
    ];
    const shares = equalSplit(150000, ['rahul', 'neha', 'aman', 'priya']); // 375 each
    const rows = allocate(payments, shares);
    for (const s of shares) expect(owedBy(rows, s.memberId)).toBe(s.amount);
    for (const p of payments) expect(creditOf(rows, p.memberId)).toBe(p.amount);
    // Neha paid more than her share, so nobody should owe Rahul on her behalf.
    expect(rows.find((r) => r.debtorId === 'neha' && r.creditorId === 'rahul')).toBeUndefined();
  });

  it('payer who paid less than their share owes the remainder to another payer', () => {
    const rows = allocate(
      [
        { memberId: 'a', amount: 800 },
        { memberId: 'b', amount: 200 },
      ],
      equalSplit(1000, ['a', 'b']),
    );
    expect(rows).toContainEqual({ debtorId: 'b', creditorId: 'a', amount: 300 });
  });

  it('is deterministic and exact under many random cases', () => {
    let seed = 42;
    const rand = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2 ** 31), seed % n);
    for (let i = 0; i < 500; i++) {
      const members = Array.from({ length: 2 + rand(7) }, (_, k) => `m${k}`);
      const total = 1 + rand(10_000_00);
      const participants = members.filter(() => rand(3) > 0);
      if (participants.length === 0) continue;
      const shares = equalSplit(total, participants);
      const payerCount = 1 + rand(Math.min(3, members.length));
      const payers = members.slice(0, payerCount);
      const paid = equalSplit(total, payers).filter((p) => p.amount > 0);
      const rows = allocate(paid, shares);
      expect(allocate(paid, shares)).toEqual(rows);
      for (const s of shares) expect(owedBy(rows, s.memberId)).toBe(s.amount);
      for (const p of paid) expect(creditOf(rows, p.memberId)).toBe(p.amount);
      expect(rows.every((r) => r.amount > 0)).toBe(true);
    }
  });

  it('rejects mismatched totals', () => {
    expect(() => allocate([{ memberId: 'a', amount: 999 }], equalSplit(1000, ['a', 'b']))).toThrow();
  });
});
