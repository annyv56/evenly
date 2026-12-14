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
/** Either our own 6-digit code, or (with Firebase) Firebase's signed proof that the number was verified. */
export const otpProofSchema = { code: codeSchema.optional(), firebaseIdToken: z.string().min(20).max(4096).optional() };
const oneProof = (v: { code?: string; firebaseIdToken?: string }) => !!v.code !== !!v.firebaseIdToken;
export const verifyOtpSchema = z.object({ mobile: mobileSchema, ...otpProofSchema }).refine(oneProof, { message: 'Enter the 6-digit code' });
