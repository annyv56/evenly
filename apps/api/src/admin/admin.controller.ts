import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { Public } from '../auth/auth.guard.ts';
import { Errors } from '../common/errors.ts';
import { ZodPipe } from '../common/zod.pipe.ts';
import { PrismaService } from '../prisma/prisma.service.ts';
import { ADMIN_COOKIE, AdminAuthService, AdminGuard } from './admin-auth.ts';
import { MetricsService } from './metrics.service.ts';
import { toCsv } from './csv.ts';
import { SmsAllowanceService } from '../auth/sms-allowance.ts';

const loginSchema = z.object({ password: z.string().min(1).max(200) });
const excludeSchema = z.object({ excluded: z.boolean() });
const allowMoreSchema = z.object({ count: z.number().int().min(1).max(100) });

/** Admin dashboard API. Not tied to a user account: @Public skips user sign-in, AdminGuard checks the admin cookie. */
@Controller('admin')
@Public()
export class AdminController {
  constructor(
    private readonly auth: AdminAuthService,
    private readonly metrics: MetricsService,
    private readonly prisma: PrismaService,
    private readonly sms: SmsAllowanceService,
  ) {}

  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  login(@Body(new ZodPipe(loginSchema)) body: z.infer<typeof loginSchema>, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.auth.login(body.password, req.ip, res);
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response) {
    this.auth.logout(res);
  }

  @Get('session')
  session(@Req() req: Request) {
    if (!this.auth.enabled) throw Errors.notFound('Page');
    return { signedIn: this.auth.isValidSession(req.cookies?.[ADMIN_COOKIE]) };
  }

  @Get('scoreboard')
  @UseGuards(AdminGuard)
  scoreboard() {
    return this.metrics.scoreboard();
  }

  @Get('groups')
  @UseGuards(AdminGuard)
  groups() {
    return this.metrics.groups();
  }

  /** Sign-in texts used today and today's allowance. */
  @Get('sms')
  @UseGuards(AdminGuard)
  smsStatus() {
    return this.sms.status();
  }

  /** Allow more sign-in texts for today only; tomorrow starts back at the standing limit. */
  @Post('sms/allow-more')
  @HttpCode(200)
  @UseGuards(AdminGuard)
  allowMore(@Body(new ZodPipe(allowMoreSchema)) body: z.infer<typeof allowMoreSchema>) {
    return this.sms.allowMoreToday(body.count);
  }

  @Post('sms/reset')
  @HttpCode(200)
  @UseGuards(AdminGuard)
  resetSms() {
    return this.sms.resetToday();
  }

  @Get('users')
  @UseGuards(AdminGuard)
  users(@Query('q') q?: string) {
    return this.metrics.users(q);
  }

  @Patch('users/:id')
  @UseGuards(AdminGuard)
  async excludeUser(@Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(excludeSchema)) body: z.infer<typeof excludeSchema>) {
    const r = await this.prisma.user.updateMany({ where: { id }, data: { metricsExcluded: body.excluded } });
    if (!r.count) throw Errors.notFound('Account');
    await this.auth.logExclusion({ type: 'user', id, excluded: body.excluded });
    return { id, excluded: body.excluded };
  }

  @Patch('groups/:id')
  @UseGuards(AdminGuard)
  async excludeGroup(@Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(excludeSchema)) body: z.infer<typeof excludeSchema>) {
    const r = await this.prisma.group.updateMany({ where: { id }, data: { metricsExcluded: body.excluded } });
    if (!r.count) throw Errors.notFound('Group');
    await this.auth.logExclusion({ type: 'group', id, excluded: body.excluded });
    return { id, excluded: body.excluded };
  }

  /** Acquisition log as CSV, for importing into Google Sheets. */
  @Get('export/groups.csv')
  @UseGuards(AdminGuard)
  async groupsCsv(@Res() res: Response) {
    const { items, asOf } = await this.metrics.groups();
    const csv = toCsv(
      ['Group', 'Created', 'Excluded (test)', 'Created by', 'Members', 'Invited', 'Joined', 'Onboarded', 'Active members', 'More than 1 active', 'Shared expenses', 'Days with expenses', 'Repeat (2+ days)', 'Owed on expenses 7+ days old (₹)', 'Settled within 7 days (₹)', 'Settlement rate (%)', 'Any settled within 7 days', 'Still outstanding (₹)'],
      items.map((g) => [g.name, g.createdAt.slice(0, 10), g.excluded ? 'yes' : 'no', g.creator ?? '', g.members, g.invited, g.joined, g.onboarded, g.activeMembers, g.moreThanOneActive ? 'yes' : 'no', g.expenses, g.expenseDays, g.repeat ? 'yes' : 'no', g.owedOver7Days.amount, g.settledWithin7Days.amount, g.settlementRate ?? '', g.settledWithin7DaysAny ? 'yes' : 'no', g.stillOutstanding.amount]),
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="evenly-groups-${asOf.slice(0, 10)}.csv"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send('﻿' + csv);
  }

  @Get('export/scoreboard.csv')
  @UseGuards(AdminGuard)
  async scoreboardCsv(@Res() res: Response) {
    const s = await this.metrics.scoreboard();
    const sb = s.scoreboard;
    const rows: (string | number | null)[][] = [
      ['Users onboarded', sb.usersOnboarded.value, s.definitions.usersOnboarded],
      ['Repeat groups', sb.repeatGroups.value, s.definitions.repeatGroups],
      ['Settlement rate (%)', sb.settlementRate.percent, s.definitions.settlementRate],
      ['Owed on expenses 7+ days old (₹)', sb.settlementRate.owed.amount, ''],
      ['Settled within 7 days (₹)', sb.settlementRate.settledWithin7Days.amount, ''],
      ...s.leadingIndicators.map((i) => [`Leading: ${i.label} (${i.unit})`, i.value, i.detail]),
      ...s.guardrails.map((g) => [`Guardrail: ${g.label} (${g.unit})`, g.value, g.detail]),
      ['As of', s.asOf, `Excluded: ${s.excluded.users} accounts, ${s.excluded.groups} groups`],
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="evenly-scoreboard-${s.asOf.slice(0, 10)}.csv"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send('﻿' + toCsv(['Metric', 'Value', 'How it is measured'], rows));
  }
}
