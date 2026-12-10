import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { login, phone, resetDb, setupApp, type TestContext } from './helpers.ts';

let ctx: TestContext;
beforeAll(async () => (ctx = await setupApp()));
afterAll(async () => ctx.app.close());
beforeEach(async () => resetDb(ctx.prisma));

describe('auth', () => {
  it('signs in with OTP, creates one identity per number, and logs out', async () => {
    const mobile = phone();
    const agent = await login(ctx, mobile);
    const me = await agent.get('/api/v1/auth/me').expect(200);
    expect(me.body.user).toMatchObject({ mobile: `+91${mobile}`, accountType: 'GUEST', profileComplete: false });

    // Same number in another format logs into the same user.
    const again = await login(ctx, `+91 ${mobile.slice(0, 5)} ${mobile.slice(5)}`);
    const me2 = await again.get('/api/v1/auth/me').expect(200);
    expect(me2.body.user.id).toBe(me.body.user.id);
    expect(await ctx.prisma.user.count()).toBe(1);

    await agent.post('/api/v1/auth/logout').expect(204);
    await agent.get('/api/v1/auth/me').expect(401);
  });

  it('completing the profile upgrades a guest to registered', async () => {
    const agent = await login(ctx, phone());
    const res = await agent.patch('/api/v1/users/me').send({ name: 'Neha Gupta', upiId: 'neha@okaxis' }).expect(200);
    expect(res.body.user).toMatchObject({ accountType: 'REGISTERED', upiId: 'neha@okaxis' });
    await agent.patch('/api/v1/users/me').send({ upiId: 'not a vpa' }).expect(400);
  });

  it('rejects a wrong OTP and locks the challenge after 5 attempts', async () => {
    const mobile = phone();
    const http = request(ctx.app.getHttpServer());
    const sent = await http.post('/api/v1/auth/send-otp').send({ mobile }).expect(200);
    const wrong = sent.body.displayCode === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) {
      const r = await request(ctx.app.getHttpServer()).post('/api/v1/auth/verify-otp').send({ mobile, code: wrong });
      expect(r.status).toBe(400);
      expect(r.body.code).toBe('OTP_INVALID');
    }
    // Even the right code no longer works on this challenge.
    const locked = await request(ctx.app.getHttpServer()).post('/api/v1/auth/verify-otp').send({ mobile, code: sent.body.displayCode });
    expect(locked.status).toBe(429);
  });

  it('expires codes and makes them single-use', async () => {
    const mobile = phone();
    const sent = await request(ctx.app.getHttpServer()).post('/api/v1/auth/send-otp').send({ mobile }).expect(200);
    ctx.clock.set(new Date(ctx.clock.now().getTime() + 6 * 60_000));
    const r = await request(ctx.app.getHttpServer()).post('/api/v1/auth/verify-otp').send({ mobile, code: sent.body.displayCode });
    expect(r.body.code).toBe('OTP_EXPIRED');

    const sent2 = await request(ctx.app.getHttpServer()).post('/api/v1/auth/send-otp').send({ mobile }).expect(200);
    await request(ctx.app.getHttpServer()).post('/api/v1/auth/verify-otp').send({ mobile, code: sent2.body.displayCode }).expect(200);
    const reuse = await request(ctx.app.getHttpServer()).post('/api/v1/auth/verify-otp').send({ mobile, code: sent2.body.displayCode });
    expect(reuse.status).toBe(400);
  });

  it('rate-limits OTP requests per number', async () => {
    const mobile = phone();
    const send = () => request(ctx.app.getHttpServer()).post('/api/v1/auth/send-otp').send({ mobile });
    expect((await send()).status).toBe(200);
    expect((await send()).status).toBe(429); // resend cooldown
    for (let i = 0; i < 2; i++) {
      ctx.clock.set(new Date(ctx.clock.now().getTime() + 31_000));
      expect((await send()).status).toBe(200);
    }
    ctx.clock.set(new Date(ctx.clock.now().getTime() + 31_000));
    expect((await send()).status).toBe(429); // 3 per 10 minutes
  });

  it('rejects invalid numbers with a friendly message', async () => {
    const r = await request(ctx.app.getHttpServer()).post('/api/v1/auth/send-otp').send({ mobile: '12345' }).expect(400);
    expect(r.body.message).toMatch(/10-digit/);
  });

  it('rotates sessions on refresh', async () => {
    const agent = await login(ctx, phone());
    await agent.post('/api/v1/auth/refresh').expect(200);
    await agent.get('/api/v1/auth/me').expect(200);
    expect(await ctx.prisma.session.count({ where: { revokedAt: { not: null } } })).toBe(1);
  });
});
