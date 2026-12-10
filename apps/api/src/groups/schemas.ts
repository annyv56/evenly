import { z } from 'zod';
import { mobileSchema } from '../auth/schemas.ts';

export const groupNameSchema = z.string().trim().min(1, 'Give your group a name').max(60, 'Keep the name under 60 characters');
export const memberInputSchema = z.object({
  name: z.string().trim().min(1, "Enter your friend's name").max(60, 'Keep names under 60 characters'),
  mobile: mobileSchema,
});

export const createGroupSchema = z.object({
  name: groupNameSchema,
  members: z.array(memberInputSchema).max(49, 'A group can have up to 50 members').default([]),
});
export const updateGroupSchema = z.object({ name: groupNameSchema });
