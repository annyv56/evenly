import { toDecimalString, type Paise } from './money.js';

const VPA_RE = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,64}$/;

export function isValidVpa(vpa: string): boolean {
  return VPA_RE.test(vpa.trim());
}

/**
 * Builds a UPI intent link (NPCI deep-link spec). Opening it does NOT mean anyone paid:
 * Evenly never treats a click as payment evidence.
 */
export function buildUpiLink(input: { vpa: string; payeeName: string; amount: Paise; note: string }): string {
  if (!isValidVpa(input.vpa)) throw new Error('Invalid UPI ID');
  const params = new URLSearchParams({
    pa: input.vpa.trim(),
    pn: input.payeeName.slice(0, 50),
    am: toDecimalString(input.amount),
    cu: 'INR',
    tn: input.note.slice(0, 80),
  });
  return `upi://pay?${params.toString().replace(/\+/g, '%20')}`;
}
