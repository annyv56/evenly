import { describe, expect, it } from 'vitest';
import { formatINR, fromDecimal, parseAmount, sum, toDecimalString } from './money.js';

describe('money', () => {
  it('parses decimal strings without floating point', () => {
    expect(parseAmount('0.1')).toBe(10);
    expect(parseAmount('0.29')).toBe(29); // 0.29 * 100 = 28.999999999999996 in float
    expect(parseAmount('1,250.5')).toBe(125050);
    expect(parseAmount('₹ 100')).toBe(10000);
  });

  it('rejects ambiguous or invalid input', () => {
    for (const bad of ['', 'abc', '1.234', '-5', '1e3', '.5', '12345678901']) {
      expect(() => parseAmount(bad), bad).toThrow();
    }
  });

  it('round-trips with NUMERIC(12,2) strings', () => {
    for (const s of ['0.01', '33.34', '1250.50', '9999999999.99']) {
      expect(toDecimalString(fromDecimal(s))).toBe(s);
    }
    expect(fromDecimal('-12.30', true)).toBe(-1230);
    expect(() => fromDecimal('-12.30')).toThrow();
  });

  it('sums exactly where floats would drift', () => {
    expect(sum(Array(10).fill(parseAmount('0.1')))).toBe(100);
  });

  it('formats INR', () => {
    expect(formatINR(10000000)).toBe('₹1,00,000');
    expect(formatINR(3334)).toBe('₹33.34');
  });
});
