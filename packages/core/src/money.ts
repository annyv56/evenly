/**
 * Money is handled as integer minor units (paise for INR) everywhere in code.
 * Postgres stores NUMERIC(12,2); conversion goes through strings, never floats.
 */
export type Paise = number;

/** NUMERIC(12,2) upper bound: 9,999,999,999.99 */
export const MAX_PAISE: Paise = 999_999_999_999;

export class MoneyError extends Error {}

export function assertPaise(value: Paise, label = 'amount'): Paise {
  if (!Number.isSafeInteger(value)) throw new MoneyError(`${label} must be a whole number of paise`);
  if (value < 0) throw new MoneyError(`${label} cannot be negative`);
  if (value > MAX_PAISE) throw new MoneyError(`${label} is too large`);
  return value;
}

const DECIMAL_RE = /^(\d{1,10})(?:\.(\d{1,2}))?$/;

/** "1,250.5" | "1250.50" | 1250.5 (only via String) -> 125050. Throws on anything ambiguous. */
export function parseAmount(input: string): Paise {
  const cleaned = input.replace(/[,\s₹]/g, '');
  const m = DECIMAL_RE.exec(cleaned);
  if (!m) throw new MoneyError('Enter a valid amount with at most 2 decimal places');
  const rupees = m[1]!;
  const fraction = (m[2] ?? '').padEnd(2, '0');
  return assertPaise(Number(rupees) * 100 + Number(fraction));
}

/** 125050 -> "1250.50" (the canonical NUMERIC(12,2) representation). */
export function toDecimalString(paise: Paise): string {
  assertPaise(paise);
  const rupees = Math.trunc(paise / 100);
  const fraction = paise % 100;
  return `${rupees}.${fraction.toString().padStart(2, '0')}`;
}

/**
 * Parses a NUMERIC value coming back from the database (string or Decimal-like with toFixed/toString).
 * Accepts negative values only when allowNegative is set (used for net balances).
 */
export function fromDecimal(value: string | { toFixed(d: number): string }, allowNegative = false): Paise {
  const str = typeof value === 'string' ? value : value.toFixed(2);
  const negative = str.startsWith('-');
  if (negative && !allowNegative) throw new MoneyError('Unexpected negative amount');
  const abs = parseAmount(negative ? str.slice(1) : str);
  return negative ? -abs : abs;
}

export function sum(values: readonly Paise[]): Paise {
  let total = 0;
  for (const v of values) total += v;
  if (!Number.isSafeInteger(total)) throw new MoneyError('Sum overflow');
  return total;
}

/** Display helper: 125050 -> "₹1,250.50", 50000 -> "₹500". */
export function formatINR(paise: Paise): string {
  const abs = Math.abs(paise);
  const whole = abs % 100 === 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(abs / 100); // display only, the value is already exact paise
  return paise < 0 ? `-${formatted}` : formatted;
}
