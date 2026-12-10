import { normalizeIndianMobile } from '@evenly/core';
import { z } from 'zod';

export const mobileSchema = z
  .string({ error: 'Enter your mobile number' })
  .transform((v, ctx) => {
    const n = normalizeIndianMobile(v);
    if (!n) {
      ctx.addIssue({ code: 'custom', message: 'Enter a valid 10-digit Indian mobile number' });
      return z.NEVER;
    }
    return n;
  });

export const codeSchema = z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code');

export const sendOtpSchema = z.object({ mobile: mobileSchema });
export const verifyOtpSchema = z.object({ mobile: mobileSchema, code: codeSchema });
