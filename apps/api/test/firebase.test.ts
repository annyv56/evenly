import { exportJWK, generateKeyPair, SignJWT, createLocalJWKSet, type JWTPayload } from 'jose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/bootstrap.ts';
import { FixedClock } from '../src/common/clock.ts';
import { PrismaService } from '../src/prisma/prisma.service.ts';
import { configWith, phone, resetDb, type TestContext } from './helpers.ts';

const PROJECT = 'evenly-test';
const rawCfg = { OTP_PROVIDER: 'firebase', FIREBASE_PROJECT_ID: PROJECT, FIREBASE_API_KEY: 'AIzaTest-public-web-key', FIREBASE_DAILY_SMS_LIMIT: '4', EXPOSE_DEV_OTP: 'false', ADMIN_PASSWORD: 'correct-horse-battery' };
const cfg = configWith(rawCfg);

let ctx: TestContext;
let googleKey: CryptoKey;
let otherKey: CryptoKey;
const sec = () => Math.floor(ctx.clock.now().getTime() / 1000);

/** Mints a token the way Firebase does after a phone sign-in. */
function firebaseToken(mobile10: string, over: Partial<JWTPayload & { firebase: unknown; phone_number: unknown }> = {}, key = googleKey) {
  const now = sec();
  const claims = {
    iss: `https://securetoken.google.com/${PROJECT}`,
    aud: PROJECT,
    sub: `uid-${mobile10}`,
    iat: now - 5,
    exp: now + 3600,
    auth_time: now - 5,
    phone_number: `+91${mobile10}`,
    firebase: { sign_in_provider: 'phone', identities: {} },
    ...over, // applied last, so a test can break any one claim
  };
  return new SignJWT(claims).setProtectedHeader({ alg: 'RS256', kid: 'google-1' }).sign(key);
}

beforeAll(async () => {
  const pair = await generateKeyPair('RS256', { extractable: true });
  googleKey = pair.privateKey as CryptoKey;
  otherKey = (await generateKeyPair('RS256')).privateKey as CryptoKey;
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'google-1', alg: 'RS256', use: 'sig' };
  const clock = new FixedClock(new Date('2026-12-01T06:00:00Z'));
  const app = await createApp(cfg, clock, { firebaseKeys: createLocalJWKSet({ keys: [jwk] }) });
  await app.init();
  ctx = { app, clock, prisma: app.get(PrismaService), http: () => request(app.getHttpServer()) };
});
afterAll(async () => ctx.app.close());
beforeEach(async () => {
  await resetDb(ctx.prisma);
  ctx.clock.set('2026-12-01T06:00:00Z');
});

const later = (ms = 31_000) => ctx.clock.set(new Date(ctx.clock.now().getTime() + ms));

describe('sign-in with Firebase texts', () => {
  it('the server hands over the public Firebase settings and never a code', async () => {
    const r = await ctx.http().post('/api/v1/auth/send-otp').send({ mobile: phone() }).expect(200);
    expect(r.body).toEqual({ expiresInSeconds: 300, provider: 'firebase', firebase: { apiKey: 'AIzaTest-public-web-key', authDomain: `${PROJECT}.firebaseapp.com`, projectId: PROJECT } });
  });

  it("signs in with Firebase's proof for the same number, once", async () => {
    const m = phone();
    const agent = request.agent(ctx.app.getHttpServer());
    await agent.post('/api/v1/auth/send-otp').send({ mobile: m }).expect(200);
    const token = await firebaseToken(m);
    await agent.post('/api/v1/auth/verify-otp').send({ mobile: m, firebaseIdToken: token }).expect(200);
    expect((await agent.get('/api/v1/auth/me').expect(200)).body.user.mobile).toBe(`+91${m}`);
    // The same proof can't be used again: the request it belonged to is used up.
    expect((await ctx.http().post('/api/v1/auth/verify-otp').send({ mobile: m, firebaseIdToken: token }).expect(400)).body.code).toBe('OTP_EXPIRED');
  });

  it('refuses a proof without asking us first, a typed code, or a different number', async () => {
    const m = phone();
    expect((await ctx.http().post('/api/v1/auth/verify-otp').send({ mobile: m, firebaseIdToken: await firebaseToken(m) }).expect(400)).body.code).toBe('OTP_EXPIRED');
    await ctx.http().post('/api/v1/auth/send-otp').send({ mobile: m }).expect(200);
    expect((await ctx.http().post('/api/v1/auth/verify-otp').send({ mobile: m, code: '123456' }).expect(400)).body.code).toBe('OTP_INVALID');
    expect((await ctx.http().post('/api/v1/auth/verify-otp').send({ mobile: m, firebaseIdToken: await firebaseToken(phone()) }).expect(403)).body.code).toBe('PHONE_MISMATCH');
  });

  it('refuses forged, foreign, expired, stale and non-phone tokens', async () => {
    const m = phone();
    await ctx.http().post('/api/v1/auth/send-otp').send({ mobile: m }).expect(200);
    const now = sec();
    const bad = [
      await firebaseToken(m, {}, otherKey), // not signed by Google
      await firebaseToken(m, { aud: 'someone-elses-project' }),
      await firebaseToken(m, { iss: 'https://securetoken.google.com/someone-elses-project' }),
      await firebaseToken(m, { exp: now - 120 }),
      await firebaseToken(m, { auth_time: now - 3600 }), // signed in an hour ago
      await firebaseToken(m, { firebase: { sign_in_provider: 'password' } }),
      await firebaseToken(m, { phone_number: '+14155550123' }),
      'not-a-token-at-all-but-long-enough',
    ];
    for (const t of bad) {
      const r = await ctx.http().post('/api/v1/auth/verify-otp').send({ mobile: m, firebaseIdToken: t });
      expect(r.status, t.slice(0, 30)).toBe(400);
    }
    expect(await ctx.prisma.session.count()).toBe(0);
  });

  it('stops at the daily text allowance and starts again the next day (India time)', async () => {
    for (let i = 0; i < 4; i++) {
      await ctx.http().post('/api/v1/auth/send-otp').send({ mobile: phone() }).expect(200);
      later();
    }
    const out = await ctx.http().post('/api/v1/auth/send-otp').send({ mobile: phone() }).expect(429);
    expect(out.body.message).toMatch(/run out/);
    ctx.clock.set('2026-12-01T18:31:00Z'); // 00:01 on 2 Dec in India
    await ctx.http().post('/api/v1/auth/send-otp').send({ mobile: phone() }).expect(200);
  });

  it('never goes over the allowance when many people ask at the same moment', async () => {
    const results = await Promise.all(Array.from({ length: 9 }, () => ctx.http().post('/api/v1/auth/send-otp').send({ mobile: phone() })));
    expect(results.filter((r) => r.status === 200)).toHaveLength(4);
    expect(results.filter((r) => r.status === 429)).toHaveLength(5);
    expect(await ctx.prisma.otpChallenge.count()).toBe(4);
  });

  it('the admin can allow more texts for today only', async () => {
    const admin = request.agent(ctx.app.getHttpServer());
    await admin.get('/api/v1/admin/sms').expect(401);
    await admin.post('/api/v1/admin/sms/allow-more').send({ count: 2 }).expect(401);
    await admin.post('/api/v1/admin/login').send({ password: 'correct-horse-battery' }).expect(200);
    // A code shown on screen earlier today (before texts were switched on) does not use the allowance.
    await ctx.prisma.otpChallenge.create({ data: { mobileNumber: '+919800000000', purpose: 'LOGIN', codeHash: 'x', expiresAt: ctx.clock.now(), texted: false, createdAt: ctx.clock.now() } });

    for (let i = 0; i < 4; i++) await ctx.http().post('/api/v1/auth/send-otp').send({ mobile: phone() }).expect(200);
    await ctx.http().post('/api/v1/auth/send-otp').send({ mobile: phone() }).expect(429);
    expect((await admin.get('/api/v1/admin/sms').expect(200)).body).toMatchObject({ textsAreSent: true, day: '2026-12-01', used: 4, dailyLimit: 4, extraToday: 0, limit: 4, remaining: 0 });

    await admin.post('/api/v1/admin/sms/allow-more').send({ count: 0 }).expect(400);
    await admin.post('/api/v1/admin/sms/allow-more').send({ count: 500 }).expect(400);
    const more = await admin.post('/api/v1/admin/sms/allow-more').send({ count: 2 }).expect(200);
    expect(more.body).toMatchObject({ extraToday: 2, limit: 6, remaining: 2 });
    await ctx.http().post('/api/v1/auth/send-otp').send({ mobile: phone() }).expect(200);
    await ctx.http().post('/api/v1/auth/send-otp').send({ mobile: phone() }).expect(200);
    await ctx.http().post('/api/v1/auth/send-otp').send({ mobile: phone() }).expect(429);
    expect(await ctx.prisma.auditLog.count({ where: { action: 'SMS_ALLOWANCE_CHANGED' } })).toBe(1);

    // The extra is for that day only: tomorrow is back to the standing limit.
    ctx.clock.set('2026-12-01T18:31:00Z'); // 00:01 on 2 Dec in India
    await admin.post('/api/v1/admin/login').send({ password: 'correct-horse-battery' }).expect(200); // admin sessions last 12 hours
    expect((await admin.get('/api/v1/admin/sms').expect(200)).body).toMatchObject({ day: '2026-12-02', used: 0, extraToday: 0, limit: 4 });

    // Reset takes back today's extra.
    await admin.post('/api/v1/admin/sms/allow-more').send({ count: 10 }).expect(200);
    expect((await admin.post('/api/v1/admin/sms/reset').expect(200)).body).toMatchObject({ extraToday: 0, limit: 4 });
  });

  it('texts sent outside the counter count as used, and stay counted after "back to normal"', async () => {
    const admin = request.agent(ctx.app.getHttpServer());
    await admin.post('/api/v1/admin/login').send({ password: 'correct-horse-battery' }).expect(200);
    expect((await admin.get('/api/v1/admin/session').expect(200)).body.features).toEqual({ smsTab: true });
    await admin.post('/api/v1/admin/sms/sent-outside').send({ count: -1 }).expect(400);
    expect((await admin.post('/api/v1/admin/sms/sent-outside').send({ count: 2 }).expect(200)).body).toMatchObject({ used: 2, sentOutside: 2, remaining: 2 });
    await ctx.http().post('/api/v1/auth/send-otp').send({ mobile: phone() }).expect(200);
    await ctx.http().post('/api/v1/auth/send-otp').send({ mobile: phone() }).expect(200);
    await ctx.http().post('/api/v1/auth/send-otp').send({ mobile: phone() }).expect(429); // 2 earlier + 2 now = the limit of 4
    await admin.post('/api/v1/admin/sms/allow-more').send({ count: 5 }).expect(200);
    expect((await admin.post('/api/v1/admin/sms/reset').expect(200)).body).toMatchObject({ used: 4, sentOutside: 2, extraToday: 0, remaining: 0 });
    // The next day starts from zero.
    ctx.clock.set('2026-12-01T18:31:00Z');
    await admin.post('/api/v1/admin/login').send({ password: 'correct-horse-battery' }).expect(200);
    expect((await admin.get('/api/v1/admin/sms').expect(200)).body).toMatchObject({ used: 0, sentOutside: 0 });
  });

  it('ADMIN_SMS_TAB=false hides the tab but the daily limit still applies', async () => {
    const hidden = await createApp(configWith({ ...rawCfg, ADMIN_SMS_TAB: 'false' }), ctx.clock);
    await hidden.init();
    try {
      const admin = request.agent(hidden.getHttpServer());
      await admin.post('/api/v1/admin/login').send({ password: 'correct-horse-battery' }).expect(200);
      expect((await admin.get('/api/v1/admin/session').expect(200)).body.features).toEqual({ smsTab: false });
      await admin.get('/api/v1/admin/sms').expect(404);
      await admin.post('/api/v1/admin/sms/allow-more').send({ count: 5 }).expect(404);
      await admin.post('/api/v1/admin/sms/sent-outside').send({ count: 1 }).expect(404);
      for (let i = 0; i < 4; i++) await request(hidden.getHttpServer()).post('/api/v1/auth/send-otp').send({ mobile: phone() }).expect(200);
      await request(hidden.getHttpServer()).post('/api/v1/auth/send-otp').send({ mobile: phone() }).expect(429);
    } finally {
      await hidden.close();
    }
  });

  it('a guest joins from an invitation with a Firebase-verified number', async () => {
    const rahulNo = phone();
    const rahul = request.agent(ctx.app.getHttpServer());
    await rahul.post('/api/v1/auth/send-otp').send({ mobile: rahulNo }).expect(200);
    await rahul.post('/api/v1/auth/verify-otp').send({ mobile: rahulNo, firebaseIdToken: await firebaseToken(rahulNo) }).expect(200);
    await rahul.patch('/api/v1/users/me').send({ name: 'Rahul Sharma' }).expect(200);
    const nehaNo = phone();
    const g = await rahul.post('/api/v1/groups').send({ name: 'Dinners', members: [{ name: 'Neha Gupta', mobile: nehaNo }] }).expect(201);
    const memberId = g.body.members.find((x: { name: string }) => x.name.startsWith('Neha')).id;
    const inv = await rahul.post(`/api/v1/groups/${g.body.id}/invitations`).send({ memberId }).expect(201);
    const token = inv.body.url.split('/invite/')[1];
    later();

    const neha = request.agent(ctx.app.getHttpServer());
    expect((await neha.post(`/api/v1/invitations/${token}/verify`).send({ mobile: nehaNo }).expect(200)).body.provider).toBe('firebase');
    // Someone else's verified number can't take Neha's place.
    await neha.post(`/api/v1/invitations/${token}/accept`).send({ mobile: nehaNo, firebaseIdToken: await firebaseToken(phone()) }).expect(403);
    const r = await neha.post(`/api/v1/invitations/${token}/accept`).send({ mobile: nehaNo, firebaseIdToken: await firebaseToken(nehaNo) }).expect(200);
    expect(r.body.groupId).toBe(g.body.id);
  });
});

describe('config', () => {
  it('firebase needs a project id and web API key', async () => {
    expect(() => configWith({ OTP_PROVIDER: 'firebase' })).toThrow(/FIREBASE_PROJECT_ID and FIREBASE_API_KEY/);
    expect(() => configWith({ OTP_PROVIDER: 'firebase', NODE_ENV: 'production', FIREBASE_PROJECT_ID: PROJECT, FIREBASE_API_KEY: 'AIzaTest-public-web-key', NOTIFICATION_PROVIDER: 'inapp', EXPOSE_DEV_OTP: 'false' })).not.toThrow();
  });
});

describe('pasted Firebase settings', () => {
  it('strips quotes, commas and labels copied from the console snippet', async () => {
    const { loadConfig } = await import('../src/config/config.ts');
    const c = loadConfig({
      DATABASE_URL: 'postgres://u:p@localhost:5432/x',
      APP_SECRET: 'x'.repeat(40),
      OTP_PROVIDER: 'firebase',
      FIREBASE_PROJECT_ID: ' "evenly-12345", ',
      FIREBASE_API_KEY: 'apiKey: "AIzaSyA1234567890abcdefghijklmnop",',
      FIREBASE_AUTH_DOMAIN: 'https://evenly-12345.firebaseapp.com/',
      FIREBASE_APP_ID: "'1:123:web:abc'",
    } as NodeJS.ProcessEnv);
    expect(c.FIREBASE_PROJECT_ID).toBe('evenly-12345');
    expect(c.FIREBASE_API_KEY).toBe('AIzaSyA1234567890abcdefghijklmnop');
    expect(c.FIREBASE_AUTH_DOMAIN).toBe('evenly-12345.firebaseapp.com');
    expect(c.FIREBASE_APP_ID).toBe('1:123:web:abc');
  });
});
