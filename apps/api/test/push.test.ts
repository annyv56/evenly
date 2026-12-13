import { createECDH, randomBytes } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import type { INestApplicationContext } from '@nestjs/common';
import webpush from 'web-push';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { WorkerModule } from '../src/worker/worker.module.ts';
import { DeliveryService } from '../src/notifications/delivery.service.ts';
import { PushSendError, type PushTarget, type PushTransport } from '../src/push/push-transport.ts';
import { isAllowedPushEndpoint } from '../src/push/push.service.ts';
import { deriveVapidKeys, resolveVapid } from '../src/push/vapid.ts';
import { configWith, resetDb, setupApp, type TestContext } from './helpers.ts';
import { equalExpense, friendsGroup, type Scenario } from './scenario.ts';

/** Records what would be sent to each device; can answer with an HTTP status instead. */
class FakeTransport implements PushTransport {
  sent: { endpoint: string; payload: Record<string, string>; ttl: number }[] = [];
  answer = new Map<string, number>();
  async send(target: PushTarget, payload: string, opts: { ttlSeconds: number }) {
    const status = this.answer.get(target.endpoint);
    if (status) throw new PushSendError(`status ${status}`, status);
    this.sent.push({ endpoint: target.endpoint, payload: JSON.parse(payload), ttl: opts.ttlSeconds });
  }
}

/** A real browser-style key pair, so the encryption path can be exercised. */
function deviceKeys() {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  return { p256dh: ecdh.getPublicKey().toString('base64url'), auth: randomBytes(16).toString('base64url') };
}
const endpoint = (n: string) => `https://fcm.googleapis.com/fcm/send/${n}`;

// Demo deployments use in-app mode: push must work there too.
const cfg = configWith({ NOTIFICATION_PROVIDER: 'inapp' });
const transport = new FakeTransport();
let ctx: TestContext;
let worker: INestApplicationContext;
let deliveries: DeliveryService;
let s: Scenario;

beforeAll(async () => {
  ctx = await setupApp('2026-12-01T06:00:00Z', cfg, transport);
  worker = await NestFactory.createApplicationContext(WorkerModule.forRoot(cfg, { clock: ctx.clock, pushTransport: transport }), { logger: false });
  deliveries = worker.get(DeliveryService);
});
afterAll(async () => {
  await worker.close();
  await ctx.app.close();
});
beforeEach(async () => {
  await resetDb(ctx.prisma);
  transport.sent = [];
  transport.answer.clear();
  s = await friendsGroup(ctx);
});

describe('push keys', () => {
  it('are derived from APP_SECRET, stable, and usable to sign and encrypt a real push request', () => {
    const a = deriveVapidKeys('x'.repeat(40));
    expect(deriveVapidKeys('x'.repeat(40))).toEqual(a);
    expect(deriveVapidKeys('y'.repeat(40)).publicKey).not.toBe(a.publicKey);
    expect(Buffer.from(a.publicKey, 'base64url')).toHaveLength(65);
    const vapid = resolveVapid({ ...cfg, FRONTEND_BASE_URL: 'https://evenly.example' });
    expect(vapid.subject).toBe('https://evenly.example');
    const req = webpush.generateRequestDetails({ endpoint: endpoint('abc'), keys: deviceKeys() }, '{"title":"Hi"}', { vapidDetails: vapid, TTL: 60 });
    expect(req.headers.Authorization).toMatch(/^vapid t=.+, k=/);
    expect(req.headers['Content-Encoding']).toBe('aes128gcm');
    expect(req.body!.length).toBeGreaterThan(0);
  });

  it('explicit keys win over derived ones', () => {
    const k = deriveVapidKeys('z'.repeat(40));
    expect(resolveVapid({ ...cfg, VAPID_PUBLIC_KEY: k.publicKey, VAPID_PRIVATE_KEY: k.privateKey }).publicKey).toBe(k.publicKey);
  });
});

describe('turning phone notifications on', () => {
  it('only accepts real browser push services as endpoints', () => {
    expect(isAllowedPushEndpoint('https://fcm.googleapis.com/fcm/send/x')).toBe(true);
    expect(isAllowedPushEndpoint('https://web.push.apple.com/QG')).toBe(true);
    expect(isAllowedPushEndpoint('https://wns2-par02p.notify.windows.com/w/?token=x')).toBe(true);
    expect(isAllowedPushEndpoint('http://fcm.googleapis.com/x')).toBe(false);
    expect(isAllowedPushEndpoint('https://localhost/x')).toBe(false);
    expect(isAllowedPushEndpoint('https://169.254.169.254/latest')).toBe(false);
    expect(isAllowedPushEndpoint('https://fcm.googleapis.com:8443/x')).toBe(false);
    expect(isAllowedPushEndpoint('https://evil.com/.push.apple.com')).toBe(false);
    expect(isAllowedPushEndpoint('https://notify.windows.com.evil.com/x')).toBe(false);
  });

  it('subscribes, reports status per device, and unsubscribes', async () => {
    const st0 = await s.neha.get('/api/v1/push/status').expect(200);
    expect(st0.body).toMatchObject({ enabled: true, devices: 0, thisDevice: false });
    expect(st0.body.publicKey).toBe(resolveVapid(cfg).publicKey);

    const bad = await s.neha.post('/api/v1/push/subscriptions').send({ endpoint: 'https://10.0.0.1/hook', keys: deviceKeys() }).expect(400);
    expect(bad.body.code).toBe('PUSH_ENDPOINT_NOT_ALLOWED');
    await s.neha.post('/api/v1/push/subscriptions').send({ endpoint: endpoint('neha'), keys: deviceKeys() }).expect(201);
    const st = await s.neha.get('/api/v1/push/status').query({ endpoint: endpoint('neha') }).expect(200);
    expect(st.body).toMatchObject({ devices: 1, thisDevice: true });

    await s.neha.post('/api/v1/push/subscriptions/remove').send({ endpoint: endpoint('neha') }).expect(200);
    expect(await ctx.prisma.pushSubscription.count()).toBe(0);
    await ctx.http().get('/api/v1/push/status').expect(401);
  });

  it('a device moves to whoever signs in on it, and people cannot remove each other’s devices', async () => {
    await s.neha.post('/api/v1/push/subscriptions').send({ endpoint: endpoint('shared'), keys: deviceKeys() }).expect(201);
    await s.rahul.post('/api/v1/push/subscriptions/remove').send({ endpoint: endpoint('shared') }).expect(200);
    expect(await ctx.prisma.pushSubscription.count()).toBe(1); // not Rahul's to remove
    await s.rahul.post('/api/v1/push/subscriptions').send({ endpoint: endpoint('shared'), keys: deviceKeys() }).expect(201);
    const rows = await ctx.prisma.pushSubscription.findMany({ include: { user: true } });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.user.mobileNumber).toBe(`+91${s.phones.rahul}`);
  });

  it('keeps at most 10 devices per person', async () => {
    for (let i = 0; i < 12; i++) {
      ctx.clock.set(new Date(ctx.clock.now().getTime() + 1000));
      await s.neha.post('/api/v1/push/subscriptions').send({ endpoint: endpoint(`d${i}`), keys: deviceKeys() }).expect(201);
    }
    const left = await ctx.prisma.pushSubscription.findMany({ select: { endpoint: true } });
    expect(left).toHaveLength(10);
    expect(left.map((l) => l.endpoint)).not.toContain(endpoint('d0'));
  });
});

describe('delivering phone notifications', () => {
  it('in-app notifications also go to the phones of people who turned them on, and only theirs', async () => {
    await s.neha.post('/api/v1/push/subscriptions').send({ endpoint: endpoint('neha'), keys: deviceKeys() }).expect(201);
    await s.rahul.post(`/api/v1/groups/${s.groupId}/expenses`).send(equalExpense(s, '1200', 'rahul', ['rahul', 'neha', 'aman'])).expect(201);
    expect(transport.sent).toHaveLength(0); // queued in the outbox, not sent inline
    const r = await deliveries.runOnce();
    expect(r.sent).toBe(1);
    expect(transport.sent).toHaveLength(1);
    const sent = transport.sent[0]!;
    expect(sent.endpoint).toBe(endpoint('neha'));
    const inapp = await ctx.prisma.notification.findFirstOrThrow({ where: { user: { mobileNumber: `+91${s.phones.neha}` } } });
    expect(sent.payload).toEqual({ title: inapp.title, body: inapp.message, link: inapp.link, tag: inapp.id });
    expect(sent.ttl).toBe(3 * 86_400);
    // No SMS rows in in-app mode, only PUSH.
    expect((await ctx.prisma.notificationDelivery.findMany()).map((d) => d.channel)).toEqual(['PUSH']);
  });

  it('removes devices the push service says are gone, and retries when it is down', async () => {
    await s.neha.post('/api/v1/push/subscriptions').send({ endpoint: endpoint('gone'), keys: deviceKeys() }).expect(201);
    await s.neha.post('/api/v1/push/subscriptions').send({ endpoint: endpoint('flaky'), keys: deviceKeys() }).expect(201);
    transport.answer.set(endpoint('gone'), 410);
    transport.answer.set(endpoint('flaky'), 503);
    await s.rahul.post(`/api/v1/groups/${s.groupId}/expenses`).send(equalExpense(s, '600', 'rahul', ['rahul', 'neha'])).expect(201);

    expect(await deliveries.runOnce()).toMatchObject({ sent: 0, retried: 1 });
    expect((await ctx.prisma.pushSubscription.findMany()).map((p) => p.endpoint)).toEqual([endpoint('flaky')]);

    transport.answer.clear();
    ctx.clock.set(new Date(ctx.clock.now().getTime() + 5 * 60_000)); // past the backoff
    expect(await deliveries.runOnce()).toMatchObject({ sent: 1 });
    expect(transport.sent.map((x) => x.endpoint)).toEqual([endpoint('flaky')]);
  });

  it('test notification goes straight to the person’s own devices', async () => {
    expect((await s.neha.post('/api/v1/push/test').expect(200)).body).toEqual({ delivered: 0, devices: 0 });
    await s.neha.post('/api/v1/push/subscriptions').send({ endpoint: endpoint('neha'), keys: deviceKeys() }).expect(201);
    expect((await s.neha.post('/api/v1/push/test').expect(200)).body).toEqual({ delivered: 1, devices: 1 });
    expect(transport.sent[0]!.payload).toMatchObject({ title: 'Evenly notifications are on', link: '/notifications' });
  });
});

describe('push turned off', () => {
  it('queues nothing and refuses new devices', async () => {
    const off = await setupApp('2026-12-01T06:00:00Z', configWith({ NOTIFICATION_PROVIDER: 'inapp', PUSH_ENABLED: 'false' }), transport);
    try {
      const t = await friendsGroup(off);
      expect((await t.neha.get('/api/v1/push/status').expect(200)).body).toMatchObject({ enabled: false, publicKey: null });
      expect((await t.neha.post('/api/v1/push/subscriptions').send({ endpoint: endpoint('x'), keys: deviceKeys() }).expect(409)).body.code).toBe('PUSH_DISABLED');
    } finally {
      await off.app.close();
    }
  });
});
