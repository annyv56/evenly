import { NestFactory } from '@nestjs/core';
import type { INestApplicationContext } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { WorkerModule } from '../src/worker/worker.module.ts';
import { ReminderService } from '../src/reminders/reminder.service.ts';
import { DeliveryService, MAX_DELIVERY_ATTEMPTS } from '../src/notifications/delivery.service.ts';
import type { NotificationSender } from '../src/notifications/sender.ts';
import { acceptInvite, config, resetDb, setupApp, type TestContext } from './helpers.ts';
import { equalExpense, friendsGroup, type Scenario } from './scenario.ts';

/** Records sends; can be told to fail the next N calls. */
class FakeSender implements NotificationSender {
  sent: { to: string; title: string }[] = [];
  failNext = 0;
  async send(input: { to: string; title: string }) {
    if (this.failNext > 0) {
      this.failNext--;
      throw new Error('SMS gateway timeout');
    }
    this.sent.push({ to: input.to, title: input.title });
  }
}

let ctx: TestContext;
let worker: INestApplicationContext;
let reminders: ReminderService;
let deliveries: DeliveryService;
const sender = new FakeSender();
let s: Scenario;
let expenseId: string;

// Expense is created 1 Dec 2026, 11:30 IST. Checkpoints: 4 Dec, 6 Dec, 8 Dec at 10:00 IST (04:30 UTC).
const T0 = '2026-12-01T06:00:00Z';
const at = (iso: string) => ctx.clock.set(iso);
const reminderRows = () => ctx.prisma.reminderEvent.findMany({ orderBy: { reminderDay: 'asc' } });
const nehaReminders = async () =>
  (await ctx.prisma.notification.findMany({ where: { type: 'REMINDER', user: { mobileNumber: `+91${s.phones.neha}` } }, orderBy: { createdAt: 'asc' } })).map((n) => n.title);

beforeAll(async () => {
  ctx = await setupApp(T0);
  worker = await NestFactory.createApplicationContext(WorkerModule.forRoot(config, { clock: ctx.clock, sender }), { logger: false });
  reminders = worker.get(ReminderService);
  deliveries = worker.get(DeliveryService);
});
afterAll(async () => {
  await worker.close();
  await ctx.app.close();
});
beforeEach(async () => {
  await resetDb(ctx.prisma);
  at(T0);
  sender.sent = [];
  sender.failNext = 0;
  s = await friendsGroup(ctx);
  const r = await s.rahul.post(`/api/v1/groups/${s.groupId}/expenses`).send(equalExpense(s, '1200', 'rahul', ['rahul', 'neha', 'aman'])).expect(201);
  expenseId = r.body.id;
});

describe('automatic reminders', () => {
  it('day 3, 5 and 7 only, then stop', async () => {
    at('2026-12-04T04:29:00Z');
    expect((await reminders.runOnce()).sent).toBe(0);
    at('2026-12-04T04:31:00Z');
    expect((await reminders.runOnce()).sent).toBe(1);
    at('2026-12-06T05:00:00Z');
    expect((await reminders.runOnce()).sent).toBe(1);
    at('2026-12-08T05:00:00Z');
    expect((await reminders.runOnce()).sent).toBe(1);
    at('2026-12-15T05:00:00Z');
    expect((await reminders.runOnce()).sent).toBe(0);
    expect((await reminderRows()).map((r) => [r.reminderDay, r.status])).toEqual([[3, 'SENT'], [5, 'SENT'], [7, 'SENT']]);
    expect(await nehaReminders()).toEqual([
      'A gentle reminder about “Dinner”',
      'Still pending: “Dinner”',
      'Final reminder: “Dinner”',
    ]);
    // Balance is still pending after reminders stop.
    expect((await ctx.prisma.expenseShare.findFirstOrThrow({ where: { expenseId, memberId: s.ids.neha } })).outstandingAmount.toFixed(2)).toBe('400.00');
  });

  it('unverified invitees never get reminders', async () => {
    at('2026-12-04T05:00:00Z');
    await reminders.runOnce();
    const rows = await reminderRows();
    expect(rows.map((r) => r.memberId)).toEqual([s.ids.neha]); // not Aman
  });

  it('is idempotent across repeated and concurrent runs', async () => {
    at('2026-12-04T05:00:00Z');
    const results = await Promise.all([reminders.runOnce(), reminders.runOnce(), reminders.runOnce(), reminders.runOnce()]);
    expect(results.reduce((a, r) => a + r.sent, 0)).toBe(1);
    await reminders.runOnce();
    expect(await nehaReminders()).toHaveLength(1);
    expect(await ctx.prisma.notificationDelivery.count()).toBe(2); // day-0 SMS + one reminder SMS
  });

  it('does not backfill missed checkpoints after downtime', async () => {
    at('2026-12-06T05:00:00Z'); // worker was down on day 3
    await reminders.runOnce();
    await reminders.runOnce();
    expect((await reminderRows()).map((r) => r.reminderDay)).toEqual([5]);
  });

  it('reporting a payment pauses reminders; confirmation stops them', async () => {
    at('2026-12-04T05:00:00Z');
    await reminders.runOnce();
    const share = await ctx.prisma.expenseShare.findFirstOrThrow({ where: { expenseId, memberId: s.ids.neha } });
    const rep = await s.neha.post(`/api/v1/expense-shares/${share.id}/payment-report`).expect(201);
    at('2026-12-06T05:00:00Z');
    expect((await reminders.runOnce()).sent).toBe(0); // paused
    await s.rahul.post(`/api/v1/payment-reports/${rep.body.reportId}/confirm`).expect(200);
    at('2026-12-08T05:00:00Z');
    expect((await reminders.runOnce()).sent).toBe(0); // stopped
    expect(await nehaReminders()).toHaveLength(1);
  });

  it('after rejection, resumes at the next future checkpoint without catching up', async () => {
    at('2026-12-04T05:00:00Z');
    await reminders.runOnce();
    const share = await ctx.prisma.expenseShare.findFirstOrThrow({ where: { expenseId, memberId: s.ids.neha } });
    at('2026-12-05T05:00:00Z');
    const rep = await s.neha.post(`/api/v1/expense-shares/${share.id}/payment-report`).expect(201);
    at('2026-12-06T08:00:00Z'); // day-5 checkpoint passes while paused
    await reminders.runOnce();
    await s.rahul.post(`/api/v1/payment-reports/${rep.body.reportId}/reject`).expect(200);
    await reminders.runOnce(); // day 5 is in the past: not sent
    expect((await reminderRows()).map((r) => r.reminderDay)).toEqual([3]);
    at('2026-12-08T05:00:00Z');
    await reminders.runOnce();
    expect((await reminderRows()).map((r) => r.reminderDay)).toEqual([3, 7]);
  });

  it('cancelled expenses get no reminders', async () => {
    await s.rahul.post(`/api/v1/expenses/${expenseId}/cancel`).expect(200);
    at('2026-12-04T05:00:00Z');
    expect((await reminders.runOnce()).sent).toBe(0);
  });

  it('someone who joins late starts at the next checkpoint after joining', async () => {
    at('2026-12-05T12:00:00Z');
    await acceptInvite(ctx, s.amanInviteUrl, s.phones.aman);
    at('2026-12-05T13:00:00Z');
    await reminders.runOnce();
    const amanRows = async () => (await reminderRows()).filter((r) => r.memberId === s.ids.aman).map((r) => r.reminderDay);
    expect(await amanRows()).toEqual([]); // day 3 was before Aman joined
    at('2026-12-06T05:00:00Z');
    await reminders.runOnce();
    expect(await amanRows()).toEqual([5]);
  });
});

describe('notification delivery outbox', () => {
  it('delivers pending SMS once', async () => {
    const r1 = await deliveries.runOnce();
    expect(r1.sent).toBe(1); // day-0 "expense added" SMS to Neha
    expect((await deliveries.runOnce()).sent).toBe(0);
    expect(sender.sent[0]!.to).toBe(`+91${s.phones.neha}`);
  });

  it('retries temporary failures with backoff, then succeeds', async () => {
    sender.failNext = 1;
    expect((await deliveries.runOnce()).retried).toBe(1);
    expect((await deliveries.runOnce()).sent).toBe(0); // not due yet (backoff)
    ctx.clock.set(new Date(ctx.clock.now().getTime() + 3 * 60_000));
    expect((await deliveries.runOnce()).sent).toBe(1);
  });

  it('gives up after the attempt limit and marks the reminder FAILED', async () => {
    await ctx.prisma.notificationDelivery.deleteMany({});
    at('2026-12-04T05:00:00Z');
    await reminders.runOnce();
    sender.failNext = 100;
    for (let i = 0; i < MAX_DELIVERY_ATTEMPTS; i++) {
      await deliveries.runOnce();
      ctx.clock.set(new Date(ctx.clock.now().getTime() + 2 * 3_600_000));
    }
    const d = await ctx.prisma.notificationDelivery.findFirstOrThrow();
    expect(d).toMatchObject({ status: 'FAILED', attempts: MAX_DELIVERY_ATTEMPTS });
    expect((await reminderRows())[0]!.status).toBe('FAILED');
    // The in-app notification still exists.
    expect(await nehaReminders()).toHaveLength(1);
  });

  it('recovers deliveries claimed by a crashed worker after the lease expires', async () => {
    await ctx.prisma.notificationDelivery.updateMany({ data: { status: 'SENDING', lockedUntil: new Date(ctx.clock.now().getTime() + 60_000), attempts: 1 } });
    expect((await deliveries.runOnce()).sent).toBe(0);
    ctx.clock.set(new Date(ctx.clock.now().getTime() + 5 * 60_000));
    expect((await deliveries.runOnce()).sent).toBe(1);
  });
});
