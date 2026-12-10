import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { z } from 'zod';
import type { User } from '../generated/prisma/client.ts';
import { CurrentUser } from '../auth/auth.guard.ts';
import { ZodPipe } from '../common/zod.pipe.ts';
import { PaymentsService } from './payments.service.ts';

const batchSchema = z.object({ creditorMemberId: z.string().uuid() });

@Controller()
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post('expense-shares/:shareId/payment-report')
  report(@CurrentUser() user: User, @Param('shareId', ParseUUIDPipe) shareId: string) {
    return this.payments.report(shareId, user);
  }

  @Post('groups/:groupId/payment-reports')
  reportToCreditor(@CurrentUser() user: User, @Param('groupId', ParseUUIDPipe) groupId: string, @Body(new ZodPipe(batchSchema)) body: z.infer<typeof batchSchema>) {
    return this.payments.reportToCreditor(groupId, user, body.creditorMemberId);
  }

  @Get('expense-shares/:shareId/payment-status')
  status(@CurrentUser() user: User, @Param('shareId', ParseUUIDPipe) shareId: string) {
    return this.payments.status(shareId, user);
  }

  @Get('payment-reports/awaiting-my-confirmation')
  awaiting(@CurrentUser() user: User) {
    return this.payments.awaitingMyConfirmation(user);
  }

  @Post('payment-reports/:reportId/confirm')
  @HttpCode(200)
  confirm(@CurrentUser() user: User, @Param('reportId', ParseUUIDPipe) id: string) {
    return this.payments.confirm(id, user);
  }

  @Post('payment-reports/:reportId/reject')
  @HttpCode(200)
  reject(@CurrentUser() user: User, @Param('reportId', ParseUUIDPipe) id: string) {
    return this.payments.reject(id, user);
  }
}
