import { Body, Controller, Get, Patch } from '@nestjs/common';
import { isValidVpa } from '@evenly/core';
import { z } from 'zod';
import type { User } from '../generated/prisma/client.ts';
import { CurrentUser } from '../auth/auth.guard.ts';
import { ZodPipe } from '../common/zod.pipe.ts';
import { PrismaService } from '../prisma/prisma.service.ts';
import { BalancesService } from '../expenses/balances.service.ts';
import { ExpensesService } from '../expenses/expenses.service.ts';
import { userView } from './user.view.ts';

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(60, 'Keep your name under 60 characters').optional(),
  email: z.union([z.literal(''), z.string().trim().email('Enter a valid email address')]).optional(),
  upiId: z
    .union([z.literal(''), z.string().trim().refine(isValidVpa, 'Enter a valid UPI ID, like name@bank')])
    .optional(),
});

@Controller('users/me')
export class UsersController {
  constructor(private readonly prisma: PrismaService, private readonly balances: BalancesService, private readonly expenses: ExpensesService) {}

  /** Completing the profile (setting a name) upgrades a guest to a registered account. */
  @Patch()
  async update(@CurrentUser() user: User, @Body(new ZodPipe(updateProfileSchema)) body: z.infer<typeof updateProfileSchema>) {
    const name = body.name ?? user.name;
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.email !== undefined ? { email: body.email || null } : {}),
        ...(body.upiId !== undefined ? { upiId: body.upiId || null } : {}),
        accountType: name ? 'REGISTERED' : user.accountType,
      },
    });
    if (body.name) {
      // Keep the user's display name in sync on memberships they've claimed.
      await this.prisma.groupMember.updateMany({ where: { userId: user.id }, data: { displayName: body.name, membershipType: 'REGISTERED' } });
    }
    return { user: userView(updated) };
  }

  /** Cross-group totals and per-group positions for the dashboard. Only the caller's own money. */
  @Get('summary')
  summary(@CurrentUser() user: User) {
    return this.balances.userSummary(user.id);
  }

  @Get('recent-expenses')
  recent(@CurrentUser() user: User) {
    return this.expenses.recentForUser(user);
  }

  @Get('transactions')
  transactions(@CurrentUser() user: User) {
    return this.balances.userTransactions(user.id);
  }
}
