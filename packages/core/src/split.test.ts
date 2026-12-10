import { describe, expect, it } from 'vitest';
import { customSplit, equalSplit } from './split.js';
import { sum } from './money.js';

describe('equalSplit', () => {
  it('splits evenly', () => {
    expect(equalSplit(150000, ['a', 'b', 'c']).map((s) => s.amount)).toEqual([50000, 50000, 50000]);
  });

  it('PRD example: ₹100 / 3 = 33.34, 33.33, 33.33', () => {
    expect(equalSplit(10000, ['a', 'b', 'c']).map((s) => s.amount)).toEqual([3334, 3333, 3333]);
  });

  it('always sums to the total', () => {
    for (let total = 1; total < 2000; total += 7) {
      for (let n = 1; n <= 9; n++) {
        const ids = Array.from({ length: n }, (_, i) => `m${i}`);
        expect(sum(equalSplit(total, ids).map((s) => s.amount))).toBe(total);
      }
    }
  });

  it('rejects zero amounts, no participants and duplicates', () => {
    expect(() => equalSplit(0, ['a'])).toThrow();
    expect(() => equalSplit(100, [])).toThrow();
    expect(() => equalSplit(100, ['a', 'a'])).toThrow();
  });
});

describe('customSplit', () => {
  it('accepts shares that add up exactly and drops zero shares', () => {
    const res = customSplit(1000, [
      { memberId: 'a', amount: 700 },
      { memberId: 'b', amount: 300 },
      { memberId: 'c', amount: 0 },
    ]);
    expect(res.map((s) => s.memberId)).toEqual(['a', 'b']);
  });

  it('rejects totals that do not match', () => {
    expect(() => customSplit(1000, [{ memberId: 'a', amount: 999 }])).toThrow(/₹9\.99/);
    expect(() => customSplit(1000, [{ memberId: 'a', amount: 1001 }])).toThrow();
  });
});
