/**
 * Normalises an Indian mobile number to E.164 (+91XXXXXXXXXX).
 * Returns null for anything that isn't a plausible Indian mobile.
 */
export function normalizeIndianMobile(input: string): string | null {
  const digits = input.replace(/[\s\-().]/g, '');
  const m = /^(?:\+?91|0)?([6-9]\d{9})$/.exec(digits);
  return m ? `+91${m[1]}` : null;
}

/** "+919876543210" -> "+91 ••••• •3210" for display without exposing the full number. */
export function maskMobile(e164: string): string {
  return `${e164.slice(0, 3)} ••••• •${e164.slice(-4)}`;
}
