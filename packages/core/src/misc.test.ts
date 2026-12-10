import { describe, expect, it } from 'vitest';
import { normalizeIndianMobile, maskMobile } from './phone.js';
import { buildUpiLink, isValidVpa } from './upi.js';

describe('phone', () => {
  it('normalises common Indian formats', () => {
    for (const s of ['9876543210', '+91 98765 43210', '09876543210', '919876543210', '98765-43210']) {
      expect(normalizeIndianMobile(s), s).toBe('+919876543210');
    }
  });
  it('rejects non-mobiles', () => {
    for (const s of ['12345', '5876543210', '+1 415 555 0100', 'abc']) expect(normalizeIndianMobile(s), s).toBeNull();
  });
  it('masks', () => expect(maskMobile('+919876543210')).toBe('+91 ••••• •3210'));
});

describe('upi', () => {
  it('builds an intent link with exact decimal amount', () => {
    const link = buildUpiLink({ vpa: 'rahul@okicici', payeeName: 'Rahul S', amount: 3334, note: 'Evenly: Dinner' });
    expect(link).toBe('upi://pay?pa=rahul%40okicici&pn=Rahul%20S&am=33.34&cu=INR&tn=Evenly%3A%20Dinner');
  });
  it('validates VPAs', () => {
    expect(isValidVpa('name.surname@ybl')).toBe(true);
    expect(isValidVpa('not a vpa')).toBe(false);
  });
});
