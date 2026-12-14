import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import TestAgent from 'supertest/lib/agent';
import { createApp } from '../src/bootstrap.ts';
import { FixedClock } from '../src/common/clock.ts';
import { loadConfig } from '../src/config/config.ts';
import { PrismaService } from '../src/prisma/prisma.service.ts';
import type { PushTransport } from '../src/push/push-transport.ts';
import { TEST_DATABASE_URL } from './global-setup.ts';

const baseEnv = {
  NODE_ENV: 'test',
  DATABASE_URL: TEST_DATABASE_URL,
  APP_SECRET: 'test-secret-test-secret-test-secret-123',
  EXPOSE_DEV_OTP: 'true',
  FRONTEND_BASE_URL: 'http://evenly.test',
};
export const config = loadConfig(baseEnv as NodeJS.ProcessEnv);
/** Same test config with some variables changed (e.g. to point the AI client at a local stub). */
export const configWith = (env: Record<string, string>) => loadConfig({ ...baseEnv, ...env } as NodeJS.ProcessEnv);

export interface TestContext {
  app: INestApplication;
  prisma: PrismaService;
  clock: FixedClock;
  http: () => ReturnType<typeof request>;
}

export async function setupApp(start = '2026-12-01T06:00:00Z', cfg = config, pushTransport?: PushTransport): Promise<TestContext> {
  const clock = new FixedClock(new Date(start));
  const app = await createApp(cfg, clock, { pushTransport });
  await app.init();
  const prisma = app.get(PrismaService);
  return { app, prisma, clock, http: () => request(app.getHttpServer()) };
}

export async function resetDb(prisma: PrismaService) {
  // audit_logs and settlements have no-delete triggers; TRUNCATE bypasses row triggers (test DB only).
  await prisma.$executeRawUnsafe(`TRUNCATE users, otp_challenges, sessions, groups, group_members, invitations, expenses, expense_payments,
    expense_shares, payment_reports, settlements, reminder_events, notifications, notification_deliveries, audit_logs, push_subscriptions, sms_allowance_days, outreach_entries, feedback_notes CASCADE`);
}

let phoneSeq = 0;
/** A fresh, valid Indian mobile number per call. */
export function phone(): string {
  phoneSeq += 1;
  return `9${(100000000 + phoneSeq * 7919).toString().slice(-9)}`;
}

/** Logs in via OTP and returns a cookie-carrying agent. Advances the fake clock past the resend cooldown. */
export async function login(ctx: TestContext, mobile: string, name?: string): Promise<TestAgent> {
  const agent = request.agent(ctx.app.getHttpServer());
  const sent = await agent.post('/api/v1/auth/send-otp').send({ mobile }).expect(200);
  await agent.post('/api/v1/auth/verify-otp').send({ mobile, code: sent.body.displayCode }).expect(200);
  if (name) await agent.patch('/api/v1/users/me').send({ name }).expect(200);
  ctx.clock.set(new Date(ctx.clock.now().getTime() + 31_000));
  return agent;
}

/** Full guest journey: preview -> verify phone -> OTP -> accept. Returns the guest's agent. */
export async function acceptInvite(ctx: TestContext, url: string, mobile: string): Promise<TestAgent> {
  const token = url.split('/invite/')[1]!;
  const agent = request.agent(ctx.app.getHttpServer());
  await agent.get(`/api/v1/invitations/${token}/preview`).expect(200); // the invite page loads first, as in the browser
  const sent = await agent.post(`/api/v1/invitations/${token}/verify`).send({ mobile }).expect(200);
  await agent.post(`/api/v1/invitations/${token}/accept`).send({ mobile, code: sent.body.displayCode }).expect(200);
  ctx.clock.set(new Date(ctx.clock.now().getTime() + 31_000));
  return agent;
}

export function tokenOf(url: string) {
  return url.split('/invite/')[1]!;
}
