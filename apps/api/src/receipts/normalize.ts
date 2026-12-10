import { fromDecimal, parseAmount, sum, toDecimalString, type Paise } from '@evenly/core';
import type { ReceiptExtraction } from './receipt.schema.ts';

export interface ReceiptDraft {
  /** Suggested values for the expense form. Every field may be null; nothing here is saved. */
  title: string | null;
  amount: string | null;
  expenseDate: string | null;
  note: string | null;
  merchant: string | null;
  currency: string | null;
  subtotal: string | null;
  tax: string | null;
  items: { description: string; quantity: string | null; amount: string | null }[];
  /** Plain-language things the person should double-check. */
  warnings: string[];
}

/** Lenient money reader for model output: accepts "1,234.50" or "₹ 99", never returns a float. */
function readMoney(raw: string | null): Paise | null {
  if (raw == null) return null;
  const cleaned = raw.replace(/[₹,\s]|Rs\.?|INR/gi, '');
  if (!cleaned) return null;
  try {
    return parseAmount(cleaned);
  } catch {
    return null;
  }
}

function readDate(raw: string | null, today: string): { value: string | null; warning?: string } {
  if (!raw) return { value: null };
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (!m) return { value: null, warning: "The bill date couldn't be read, so today's date is used." };
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) {
    return { value: null, warning: "The bill date couldn't be read, so today's date is used." };
  }
  if (raw > today) return { value: null, warning: 'The bill date looks like it is in the future, so it was left out.' };
  return { value: raw };
}

const clip = (s: string | null, n: number) => (s == null ? null : s.trim().replace(/\s+/g, ' ').slice(0, n) || null);

/**
 * Turns raw model output into a reviewable draft. Values that fail validation become null with a
 * warning; nothing is invented. Participants and the split are never part of the draft.
 */
export function normalizeExtraction(x: ReceiptExtraction, today: string): ReceiptDraft {
  const warnings: string[] = [];
  const currency = clip(x.currency, 3)?.toUpperCase() ?? null;
  const foreign = currency != null && currency !== 'INR';
  if (foreign) warnings.push(`This bill appears to be in ${currency}. Evenly works in rupees, so enter the rupee amount yourself.`);

  const money = (raw: string | null, what: string) => {
    const p = readMoney(raw);
    if (raw != null && p == null) warnings.push(`The ${what} couldn't be read reliably.`);
    return p;
  };
  const total = money(x.total, 'total');
  const subtotal = money(x.subtotal, 'subtotal');
  const tax = money(x.tax, 'tax amount');

  const items = x.items.slice(0, 50).map((i) => {
    const p = readMoney(i.amount);
    return { description: clip(i.description, 80) ?? 'Item', quantity: clip(i.quantity, 10), amount: p == null ? null : toDecimalString(p) };
  });
  const itemPaise = items.map((i) => (i.amount == null ? null : fromDecimal(i.amount)));

  if (total == null && !foreign) warnings.push("We couldn't find the total. Please enter the amount.");
  if (total != null && itemPaise.length > 0 && itemPaise.every((p) => p != null)) {
    const itemsSum = sum(itemPaise as Paise[]);
    const expected = subtotal ?? (tax != null ? total - tax : total);
    if (itemsSum !== expected && itemsSum !== total) warnings.push("The line items don't add up to the total. Check the amount against the bill.");
  }
  const date = readDate(clip(x.date, 10), today);
  if (date.warning) warnings.push(date.warning);
  if (x.unreadable_notes) warnings.push(`Partly unreadable: ${clip(x.unreadable_notes, 160)}`);

  const merchant = clip(x.merchant, 80);
  const noteLines = items.length ? items.map((i) => `${i.quantity ? `${i.quantity} × ` : ''}${i.description}${i.amount ? ` – ₹${i.amount}` : ''}`) : [];
  return {
    title: merchant,
    amount: foreign || total == null ? null : toDecimalString(total),
    expenseDate: date.value,
    note: noteLines.length ? noteLines.join('\n').slice(0, 500) : null,
    merchant,
    currency,
    subtotal: subtotal == null ? null : toDecimalString(subtotal),
    tax: tax == null ? null : toDecimalString(tax),
    items,
    warnings,
  };
}
