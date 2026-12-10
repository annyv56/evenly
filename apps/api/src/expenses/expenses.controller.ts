import { Body, Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import type { User } from '../generated/prisma/client.ts';
import { CurrentUser } from '../auth/auth.guard.ts';
import { Errors } from '../common/errors.ts';
import { ZodPipe } from '../common/zod.pipe.ts';
import { PrismaService } from '../prisma/prisma.service.ts';
import { MembershipService } from '../groups/membership.service.ts';
import { BalancesService } from './balances.service.ts';
import { ExpensesService } from './expenses.service.ts';
import { expenseInputSchema, type ExpenseInput } from './schemas.ts';

const listQuery = z.object({ cursor: z.string().uuid().optional(), limit: z.coerce.number().int().min(1).max(50).default(20) });

@Controller()
export class ExpensesController {
  constructor(
    private readonly expenses: ExpensesService,
    private readonly balances: BalancesService,
    private readonly membership: MembershipService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('groups/:groupId/expenses')
  create(
    @CurrentUser() user: User,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Body(new ZodPipe(expenseInputSchema)) body: ExpenseInput,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    if (idempotencyKey && !/^[A-Za-z0-9_-]{8,80}$/.test(idempotencyKey)) throw Errors.badRequest('INVALID_IDEMPOTENCY_KEY', 'Invalid request key.');
    return this.expenses.create(groupId, user, body, idempotencyKey);
  }

  @Get('groups/:groupId/expenses')
  list(@CurrentUser() user: User, @Param('groupId', ParseUUIDPipe) groupId: string, @Query(new ZodPipe(listQuery)) q: z.infer<typeof listQuery>) {
    return this.expenses.list(groupId, user, q);
  }

  @Get('groups/:groupId/my-expenses')
  mine(@CurrentUser() user: User, @Param('groupId', ParseUUIDPipe) groupId: string, @Query(new ZodPipe(listQuery)) q: z.infer<typeof listQuery>) {
    return this.expenses.list(groupId, user, { ...q, mine: true });
  }

  @Get('groups/:groupId/my-balance')
  async myBalance(@CurrentUser() user: User, @Param('groupId', ParseUUIDPipe) groupId: string) {
    const me = await this.membership.requireActive(groupId, user.id);
    const group = await this.prisma.group.findUniqueOrThrow({ where: { id: groupId }, select: { name: true } });
    return this.balances.myGroupBalance(groupId, me.id, group.name);
  }

  @Get('expenses/:expenseId')
  detail(@CurrentUser() user: User, @Param('expenseId', ParseUUIDPipe) id: string) {
    return this.expenses.detail(id, user);
  }

  @Patch('expenses/:expenseId')
  update(@CurrentUser() user: User, @Param('expenseId', ParseUUIDPipe) id: string, @Body(new ZodPipe(expenseInputSchema)) body: ExpenseInput) {
    return this.expenses.update(id, user, body);
  }

  @Post('expenses/:expenseId/cancel')
  @HttpCode(200)
  cancel(@CurrentUser() user: User, @Param('expenseId', ParseUUIDPipe) id: string) {
    return this.expenses.cancel(id, user);
  }

  @Get('expenses/:expenseId/shares')
  shares(@CurrentUser() user: User, @Param('expenseId', ParseUUIDPipe) id: string) {
    return this.expenses.myShares(id, user);
  }
}
