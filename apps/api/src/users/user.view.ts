import { maskMobile } from '@evenly/core';
import type { User } from '../generated/prisma/client.ts';

export function userView(u: User) {
  return {
    id: u.id,
    name: u.name,
    mobile: u.mobileNumber,
    mobileMasked: maskMobile(u.mobileNumber),
    email: u.email,
    upiId: u.upiId,
    accountType: u.accountType,
    profileComplete: !!u.name,
  };
}
