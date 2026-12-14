import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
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
import { feedbackSchema, OutreachService, outreachPatchSchema, outreachSchema } from './outreach.service.ts';
import { SmsAllowanceService } from '../auth/sms-allowance.ts';

const loginSchema = z.object({ password: z.string().min(1).max(200) });
const excludeSchema = z.object({ excluded: z.boolean() });
const allowMoreSchema = z.object({ count: z.number().int().min(1).max(100) });
const sentOutsideSchema = z.object({ count: z.number().int().min(0).max(100) });

/** Admin dashboard API. Not tied to a user account: @Public skips user sign-in, AdminGuard checks the admin cookie. */
@Controller('admin')
@Public()
export class AdminController {
  constructor(
    private readonly auth: AdminAuthService,
    private readonly metrics: MetricsService,
    private readonly prisma: PrismaService,
    private readonly sms: SmsAllowanceService,
    private readonly outreach: OutreachService,
  ) {}

  private csv(res: Response, name: string, csv: string) {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${name}-${this.today()}.csv"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send('\uFEFF' + csv);
  }

  private today() {
    return new Date().toISOString().slice(0, 10);
  }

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
    return { signedIn: this.auth.isValidSession(req.cookies?.[ADMIN_COOKIE]), features: { smsTab: this.sms.tabShown } };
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

  /** Drop-off funnel (groups and invited friends), weekly trends and group health. */
  @Get('funnel')
  @UseGuards(AdminGuard)
  funnel() {
    return this.metrics.funnel();
  }

  /** Acquisition log of groups approached, with feedback notes. */
  @Get('outreach')
  @UseGuards(AdminGuard)
  outreachList() {
    return this.outreach.list();
  }

  @Post('outreach')
  @UseGuards(AdminGuard)
  outreachCreate(@Body(new ZodPipe(outreachSchema)) body: z.infer<typeof outreachSchema>) {
    return this.outreach.create(body);
  }

  @Patch('outreach/:id')
  @UseGuards(AdminGuard)
  outreachUpdate(@Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(outreachPatchSchema)) body: z.infer<typeof outreachPatchSchema>) {
    return this.outreach.update(id, body);
  }

  @Delete('outreach/:id')
  @HttpCode(204)
  @UseGuards(AdminGuard)
  outreachRemove(@Param('id', ParseUUIDPipe) id: string) {
    return this.outreach.remove(id);
  }

  @Post('outreach/:id/feedback')
  @UseGuards(AdminGuard)
  feedbackCreate(@Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(feedbackSchema)) body: z.infer<typeof feedbackSchema>) {
    return this.outreach.addFeedback(id, body);
  }

  @Delete('feedback/:id')
  @HttpCode(204)
  @UseGuards(AdminGuard)
  feedbackRemove(@Param('id', ParseUUIDPipe) id: string) {
    return this.outreach.removeFeedback(id);
  }

  @Get('export/outreach.csv')
  @UseGuards(AdminGuard)
  async outreachCsv(@Res() res: Response) {
    const { items } = await this.outreach.list();
    this.csv(res, 'evenly-acquisition-log', toCsv(
      ['Group approached', 'Contact', 'Channel', 'Approached on', 'Status', 'Evenly group', 'Signed up', 'More than 1 active member', 'Settled within 7 days', 'Group health', 'Feedback notes', 'Notes'],
      items.map((i) => [i.label, i.contactName ?? '', i.channel, i.approachedOn, i.status, i.group?.name ?? '', i.signedUp ? 'yes' : 'no', i.moreThanOneActive ? 'yes' : 'no', i.settledWithin7Days ? 'yes' : 'no', i.group?.health ?? '', i.feedback.length, i.notes ?? '']),
    ));
  }

  @Get('export/feedback.csv')
  @UseGuards(AdminGuard)
  async feedbackCsv(@Res() res: Response) {
    const { items } = await this.outreach.list();
    this.csv(res, 'evenly-feedback', toCsv(
      ['Group', 'Evenly group', 'Person', 'Date', 'What they said'],
      items.flatMap((i) => i.feedback.map((f) => [i.label, i.group?.name ?? '', f.person, f.heardOn, f.notes])),
    ));
  }

  @Get('export/weekly.csv')
  @UseGuards(AdminGuard)
  async weeklyCsv(@Res() res: Response) {
    const f = await this.metrics.funnel();
    this.csv(res, 'evenly-weekly', toCsv(
      ['Week starting', 'Groups created', 'Friends joined', 'Active people', 'Shared expenses', 'Owed (₹)', 'Confirmed paid (₹)'],
      f.weekly.map((w) => [w.weekStarting, w.groupsCreated, w.friendsJoined, w.activePeople, w.sharedExpenses, w.owed.amount, w.confirmed.amount]),
    ));
  }

  /** Sign-in texts used today and today's allowance. */
  @Get('sms')
  @UseGuards(AdminGuard)
  smsStatus() {
    this.sms.assertTabShown();
    return this.sms.status();
  }

  /** Allow more sign-in texts for today only; tomorrow starts back at the standing limit. */
  @Post('sms/allow-more')
  @HttpCode(200)
  @UseGuards(AdminGuard)
  allowMore(@Body(new ZodPipe(allowMoreSchema)) body: z.infer<typeof allowMoreSchema>) {
    this.sms.assertTabShown();
    return this.sms.allowMoreToday(body.count);
  }

  @Post('sms/reset')
  @HttpCode(200)
  @UseGuards(AdminGuard)
  resetSms() {
    this.sms.assertTabShown();
    return this.sms.resetToday();
  }

  /** Texts already sent today that Evenly didn't count (e.g. tests before the counter existed). */
  @Post('sms/sent-outside')
  @HttpCode(200)
  @UseGuards(AdminGuard)
  sentOutside(@Body(new ZodPipe(sentOutsideSchema)) body: z.infer<typeof sentOutsideSchema>) {
    this.sms.assertTabShown();
    return this.sms.setSentOutsideToday(body.count);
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
