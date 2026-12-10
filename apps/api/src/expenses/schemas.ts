import { parseAmount } from '@evenly/core';
import { z } from 'zod';

/** Money arrives as a decimal string ("1250.50") and is converted to integer paise. Numbers are refused to avoid float input. */
export const amountSchema = z.string({ error: 'Enter an amount' }).transform((v, ctx) => {
  try {
    return parseAmount(v);
  } catch (e) {
    ctx.addIssue({ code: 'custom', message: (e as Error).message });
    return z.NEVER;
  }
});

const uuid = z.string().uuid();

export const expenseInputSchema = z
  .object({
    title: z.string().trim().min(1, 'What was this expense for?').max(80, 'Keep the title under 80 characters'),
    description: z.string().trim().max(500, 'Keep the description under 500 characters').optional(),
    amount: amountSchema,
    currency: z.literal('INR').default('INR'),
    expenseDate: z.coerce.date({ error: 'Choose the date of the expense' }),
    splitType: z.enum(['EQUAL', 'CUSTOM']),
    participants: z.array(uuid).optional(),
    shares: z.array(z.object({ memberId: uuid, amount: amountSchema })).optional(),
    payers: z.array(z.object({ memberId: uuid, amount: amountSchema })).min(1, 'Select who paid'),
    category: z.string().trim().max(30).optional(),
    receiptReference: z.string().trim().max(256).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.amount <= 0) ctx.addIssue({ code: 'custom', path: ['amount'], message: 'Amount must be greater than zero' });
    if (v.splitType === 'EQUAL' && !v.participants?.length) ctx.addIssue({ code: 'custom', path: ['participants'], message: 'Select at least one participant' });
    if (v.splitType === 'CUSTOM' && !v.shares?.length) ctx.addIssue({ code: 'custom', path: ['shares'], message: 'Enter each person\'s share' });
  });

export type ExpenseInput = z.infer<typeof expenseInputSchema>;
