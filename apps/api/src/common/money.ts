import { fromDecimal, toDecimalString, type Paise } from '@evenly/core';

/** Prisma Decimal (or string) from the DB -> integer paise. */
export const paise = (d: { toFixed(n: number): string } | string): Paise => fromDecimal(d);
/** Integer paise -> exact NUMERIC string for Prisma writes. */
export const dec = (p: Paise): string => toDecimalString(p);
/** Serialise money for JSON responses: exact decimal string plus paise. */
export const money = (p: Paise) => ({ amount: toDecimalString(Math.abs(p)), paise: p });
