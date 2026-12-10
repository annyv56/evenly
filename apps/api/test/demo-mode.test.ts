import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config/config.ts';
import { configWith, login, phone, resetDb, setupApp, type TestContext } from './helpers.ts';
import { equalExpense, friendsGroup } from './scenario.ts';

const prod = (env: Record<string, string>) =>
  loadConfig({ NODE_ENV: 'production', DATABASE_URL: 'postgresql://x@localhost/x', APP_SECRET: 'p'.repeat(40), ...env } as NodeJS.ProcessEnv);

describe('demo mode configuration', () => {
  it('refuses on-screen codes in production unless DEMO_MODE=true is set explicitly', () => {
    expect(() => prod({ OTP_PROVIDER: 'screen', NOTIFICATION_PROVIDER: 'inapp' })).toThrow(/DEMO_MODE=true/);
    expect(prod({ OTP_PROVIDER: 'screen', NOTIFICATION_PROVIDER: 'inapp', DEMO_MODE: 'true' })).toMatchObject({ OTP_PROVIDER: 'screen', DEMO_MODE: true });
  });

  it('still refuses the dev providers and EXPOSE_DEV_OTP in production', () => {
    expect(() => prod({ OTP_PROVIDER: 'dev', NOTIFICATION_PROVIDER: 'inapp', DEMO_MODE: 'true' })).toThrow(/dev OTP provider/);
    expect(() => prod({ OTP_PROVIDER: 'screen', NOTIFICATION_PROVIDER: 'dev', DEMO_MODE: 'true' })).toThrow(/dev notification provider/);
    expect(() => prod({ OTP_PROVIDER: 'screen', NOTIFICATION_PROVIDER: 'inapp', DEMO_MODE: 'true', EXPOSE_DEV_OTP: 'true' })).toThrow(/EXPOSE_DEV_OTP/);
  });
});

describe('demo mode behaviour', () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await setupApp(undefined, configWith({ OTP_PROVIDER: 'screen', NOTIFICATION_PROVIDER: 'inapp', DEMO_MODE: 'true', EXPOSE_DEV_OTP: 'false' }));
  });
  afterAll(() => ctx.app.close());
  beforeEach(() => resetDb(ctx.prisma));

  it('returns the code for on-screen display, with the usual OTP rules still applied', async () => {
    const mobile = phone();
    const sent = await ctx.http().post('/api/v1/auth/send-otp').send({ mobile }).expect(200);
    expect(sent.body.displayCode).toMatch(/^\d{6}$/);
    await ctx.http().post('/api/v1/auth/send-otp').send({ mobile }).expect(429); // resend cooldown still enforced
    const wrong = sent.body.displayCode === '000000' ? '111111' : '000000';
    await ctx.http().post('/api/v1/auth/verify-otp').send({ mobile, code: wrong }).expect(400);
    await ctx.http().post('/api/v1/auth/verify-otp').send({ mobile, code: sent.body.displayCode }).expect(200);
  });

  it('keeps notifications in the app inbox and queues nothing for SMS', async () => {
    const s = await friendsGroup(ctx);
    await s.rahul.post(`/api/v1/groups/${s.groupId}/expenses`).send(equalExpense(s, '300', 'rahul', ['rahul', 'neha'])).expect(201);
    const inbox = await s.neha.get('/api/v1/notifications').expect(200);
    expect(inbox.body.items.map((n: { type: string }) => n.type)).toContain('EXPENSE_ADDED');
    expect(await ctx.prisma.notificationDelivery.count()).toBe(0);
    expect(await login(ctx, phone(), 'Someone')).toBeTruthy();
  });
});
