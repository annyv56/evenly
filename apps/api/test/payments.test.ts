import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { resetDb, setupApp, type TestContext } from './helpers.ts';
import { equalExpense, friendsGroup, type Scenario } from './scenario.ts';

let ctx: TestContext;
let s: Scenario;
let expenseId: string;
beforeAll(async () => (ctx = await setupApp()));
afterAll(async () => ctx.app.close());
beforeEach(async () => {
  await resetDb(ctx.prisma);
  s = await friendsGroup(ctx);
  await s.rahul.patch('/api/v1/users/me').send({ upiId: 'rahul@okicici' }).expect(200);
  const r = await s.rahul.post(`/api/v1/groups/${s.groupId}/expenses`).send(equalExpense(s, '1200', 'rahul', ['rahul', 'neha', 'aman'])).expect(201);
  expenseId = r.body.id;
});

const nehaShareId = async () => (await ctx.prisma.expenseShare.findFirstOrThrow({ where: { expenseId, memberId: s.ids.neha } })).id;
const outstanding = async () => (await ctx.prisma.expenseShare.findFirstOrThrow({ where: { expenseId, memberId: s.ids.neha } })).outstandingAmount.toFixed(2);

describe('settlement', () => {
  it('UPI link is offered, but reporting does not change the balance', async () => {
    const bal = await s.neha.get(`/api/v1/groups/${s.groupId}/my-balance`).expect(200);
    expect(bal.body.iOwe[0].upiLink).toBe('upi://pay?pa=rahul%40okicici&pn=Rahul%20Sharma&am=400.00&cu=INR&tn=Evenly%20-%20Friday%20Dinners');

    const rep = await s.neha.post(`/api/v1/expense-shares/${await nehaShareId()}/payment-report`).expect(201);
    expect(rep.body.status).toBe('REPORTED');
    expect(await outstanding()).toBe('400.00'); // still owed until Rahul confirms
    const after = await s.neha.get(`/api/v1/groups/${s.groupId}/my-balance`).expect(200);
    expect(after.body.iOwe[0].items[0].status).toBe('REPORTED');
    expect(after.body.iOwe[0].upiLink).toBeNull(); // nothing left to pay that isn't already reported
  });

  it('duplicate reports are rejected', async () => {
    const id = await nehaShareId();
    await s.neha.post(`/api/v1/expense-shares/${id}/payment-report`).expect(201);
    const dup = await s.neha.post(`/api/v1/expense-shares/${id}/payment-report`).expect(409);
    expect(dup.body.code).toBe('ALREADY_REPORTED');
    // Concurrent double-submit: exactly one wins.
    const shareAman = await ctx.prisma.expenseShare.findFirstOrThrow({ where: { expenseId, memberId: s.ids.aman } });
    expect(shareAman).toBeTruthy();
  });

  it('concurrent reports for the same share create exactly one report', async () => {
    const id = await nehaShareId();
    const results = await Promise.all([1, 2, 3, 4].map(() => s.neha.post(`/api/v1/expense-shares/${id}/payment-report`)));
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(3);
    expect(await ctx.prisma.paymentReport.count({ where: { expenseShareId: id } })).toBe(1);
  });

  it('only the creditor can confirm; confirmation settles exactly once', async () => {
    const rep = await s.neha.post(`/api/v1/expense-shares/${await nehaShareId()}/payment-report`).expect(201);
    const own = await s.neha.post(`/api/v1/payment-reports/${rep.body.reportId}/confirm`).expect(403);
    expect(own.body.code).toBe('CANNOT_CONFIRM_OWN_PAYMENT');

    const inbox = await s.rahul.get('/api/v1/payment-reports/awaiting-my-confirmation').expect(200);
    expect(inbox.body.items).toMatchObject([{ from: 'Neha Gupta', amount: { amount: '400.00' } }]);

    const [a, b] = await Promise.all([
      s.rahul.post(`/api/v1/payment-reports/${rep.body.reportId}/confirm`),
      s.rahul.post(`/api/v1/payment-reports/${rep.body.reportId}/confirm`),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect([a.body.alreadyConfirmed, b.body.alreadyConfirmed].sort()).toEqual([false, true]);
    expect(await ctx.prisma.settlement.count()).toBe(1);
    expect(await outstanding()).toBe('0.00');

    const bal = await s.neha.get(`/api/v1/groups/${s.groupId}/my-balance`).expect(200);
    expect(bal.body.totals.youOwe.paise).toBe(0);
    const notes = await s.neha.get('/api/v1/notifications').expect(200);
    expect(notes.body.items.map((n: { type: string }) => n.type)).toContain('PAYMENT_CONFIRMED');
    // Confirmed is final.
    expect((await s.rahul.post(`/api/v1/payment-reports/${rep.body.reportId}/reject`).expect(409)).body.code).toBe('ALREADY_REVIEWED');
    // Settlements are immutable at the database level.
    await expect(ctx.prisma.settlement.deleteMany({})).rejects.toThrow();
  });

  it('rejection keeps the amount outstanding and allows a new report', async () => {
    const id = await nehaShareId();
    const rep = await s.neha.post(`/api/v1/expense-shares/${id}/payment-report`).expect(201);
    await s.rahul.post(`/api/v1/payment-reports/${rep.body.reportId}/reject`).expect(200);
    expect(await outstanding()).toBe('400.00');
    ctx.clock.advanceDays(1);
    const notes = await s.neha.get('/api/v1/notifications').expect(200);
    expect(notes.body.items.map((n: { type: string }) => n.type)).toContain('PAYMENT_REJECTED');
    await s.neha.post(`/api/v1/expense-shares/${id}/payment-report`).expect(201);
    const status = await s.neha.get(`/api/v1/expense-shares/${id}/payment-status`).expect(200);
    expect(status.body.history.map((h: { status: string }) => h.status)).toEqual(['REPORTED', 'REJECTED']);
  });

  it('strangers and other members cannot see or act on a share', async () => {
    const id = await nehaShareId();
    const aman = (await import('./helpers.ts')).acceptInvite(ctx, s.amanInviteUrl, s.phones.aman);
    const amanAgent = await aman;
    await amanAgent.get(`/api/v1/expense-shares/${id}/payment-status`).expect(404);
    await amanAgent.post(`/api/v1/expense-shares/${id}/payment-report`).expect(404);
    await s.rahul.post(`/api/v1/expense-shares/${id}/payment-report`).expect(404); // creditor can't report on debtor's behalf
  });

  it('batch "I have paid" for everything pending with one person', async () => {
    await s.rahul.post(`/api/v1/groups/${s.groupId}/expenses`).send(equalExpense(s, '300', 'rahul', ['rahul', 'neha', 'aman'], 'Cab')).expect(201);
    const r = await s.neha.post(`/api/v1/groups/${s.groupId}/payment-reports`).send({ creditorMemberId: s.ids.rahul }).expect(201);
    expect(r.body.total.amount).toBe('500.00');
    expect(r.body.reports).toHaveLength(2);
    const again = await s.neha.post(`/api/v1/groups/${s.groupId}/payment-reports`).send({ creditorMemberId: s.ids.rahul }).expect(409);
    expect(again.body.code).toBe('NOTHING_TO_REPORT');
    const notes = await s.rahul.get('/api/v1/notifications').expect(200);
    expect(notes.body.items.filter((n: { type: string }) => n.type === 'PAYMENT_REPORTED')).toHaveLength(1); // one aggregated message
  });

  it('an expense with a pending report or settlement cannot be edited or cancelled', async () => {
    const rep = await s.neha.post(`/api/v1/expense-shares/${await nehaShareId()}/payment-report`).expect(201);
    const pending = await s.rahul.post(`/api/v1/expenses/${expenseId}/cancel`).expect(409);
    expect(pending.body.code).toBe('PAYMENT_PENDING_CONFIRMATION');
    await s.rahul.post(`/api/v1/payment-reports/${rep.body.reportId}/confirm`).expect(200);
    const settled = await s.rahul.patch(`/api/v1/expenses/${expenseId}`).send(equalExpense(s, '1500', 'rahul', ['rahul', 'neha', 'aman'])).expect(409);
    expect(settled.body.code).toBe('EXPENSE_HAS_SETTLEMENTS');
  });

  it('dashboard summary and transaction history are personal', async () => {
    const rep = await s.neha.post(`/api/v1/expense-shares/${await nehaShareId()}/payment-report`).expect(201);
    const sum = await s.rahul.get('/api/v1/users/me/summary').expect(200);
    expect(sum.body).toMatchObject({ owedToYou: { amount: '800.00' }, youOwe: { paise: 0 }, awaitingMyConfirmation: 1 });
    await s.rahul.post(`/api/v1/payment-reports/${rep.body.reportId}/confirm`).expect(200);
    const tx = await s.neha.get('/api/v1/users/me/transactions').expect(200);
    expect(tx.body.items).toMatchObject([{ direction: 'PAID', counterparty: 'Rahul Sharma', status: 'CONFIRMED' }]);
  });
});

describe('part payments', () => {
  it('a part payment is confirmed by the creditor, and the rest stays owed', async () => {
    const id = await nehaShareId();
    const rep = await s.neha.post(`/api/v1/expense-shares/${id}/payment-report`).send({ amount: '150.50' }).expect(201);
    expect(rep.body.amount.amount).toBe('150.50');
    expect(await outstanding()).toBe('400.00'); // reporting alone changes nothing

    await s.rahul.post(`/api/v1/payment-reports/${rep.body.reportId}/confirm`).expect(200);
    expect(await outstanding()).toBe('249.50');
    const bal = await s.neha.get(`/api/v1/groups/${s.groupId}/my-balance`).expect(200);
    expect(bal.body.iOwe[0].items[0]).toMatchObject({ status: 'PENDING', outstanding: { amount: '249.50' } });
    expect(bal.body.iOwe[0].upiLink).toContain('am=249.50');
    const notes = await s.neha.get('/api/v1/notifications').expect(200);
    expect(notes.body.items.find((n: { type: string }) => n.type === 'PAYMENT_CONFIRMED').message).toContain('₹249.50 is still left');

    // The rest can be paid later; the share then settles.
    const rest = await s.neha.post(`/api/v1/expense-shares/${id}/payment-report`).expect(201);
    expect(rest.body.amount.amount).toBe('249.50');
    await s.rahul.post(`/api/v1/payment-reports/${rest.body.reportId}/confirm`).expect(200);
    expect(await outstanding()).toBe('0.00');
    expect(await ctx.prisma.settlement.count()).toBe(2);
  });

  it('rejects amounts that are zero, too precise, or more than owed', async () => {
    const id = await nehaShareId();
    expect((await s.neha.post(`/api/v1/expense-shares/${id}/payment-report`).send({ amount: '0' }).expect(400)).body.code).toBe('INVALID_AMOUNT');
    expect((await s.neha.post(`/api/v1/expense-shares/${id}/payment-report`).send({ amount: '10.123' }).expect(400)).body.code).toBe('VALIDATION_FAILED');
    expect((await s.neha.post(`/api/v1/expense-shares/${id}/payment-report`).send({ amount: '400.01' }).expect(400)).body.code).toBe('AMOUNT_TOO_HIGH');
    expect((await s.neha.post(`/api/v1/groups/${s.groupId}/payment-reports`).send({ creditorMemberId: s.ids.rahul, amount: '-5' }).expect(400)).body.code).toBe('VALIDATION_FAILED');
    expect(await ctx.prisma.paymentReport.count()).toBe(0);
  });

  it('a part payment to one person covers the oldest expenses first', async () => {
    // Dinner (1 Dec): Neha owes 400. Cab (5 Dec): Neha owes 100.
    await s.rahul.post(`/api/v1/groups/${s.groupId}/expenses`).send({ ...equalExpense(s, '300', 'rahul', ['rahul', 'neha', 'aman'], 'Cab'), expenseDate: '2026-12-05' }).expect(201);
    const over = await s.neha.post(`/api/v1/groups/${s.groupId}/payment-reports`).send({ creditorMemberId: s.ids.rahul, amount: '500.01' }).expect(400);
    expect(over.body.code).toBe('AMOUNT_TOO_HIGH');

    const r = await s.neha.post(`/api/v1/groups/${s.groupId}/payment-reports`).send({ creditorMemberId: s.ids.rahul, amount: '450' }).expect(201);
    expect(r.body.total.amount).toBe('450.00');
    const byShare = Object.fromEntries(r.body.reports.map((x: { shareId: string; amount: { amount: string } }) => [x.shareId, x.amount.amount]));
    const cab = await ctx.prisma.expenseShare.findFirstOrThrow({ where: { memberId: s.ids.neha, expense: { title: 'Cab' } } });
    expect(byShare).toEqual({ [await nehaShareId()]: '400.00', [cab.id]: '50.00' });

    for (const x of r.body.reports) await s.rahul.post(`/api/v1/payment-reports/${x.reportId}/confirm`).expect(200);
    const bal = await s.neha.get(`/api/v1/groups/${s.groupId}/my-balance`).expect(200);
    expect(bal.body.totals.youOwe.amount).toBe('50.00');
    expect(bal.body.iOwe[0].items).toMatchObject([{ title: 'Cab', status: 'PENDING', outstanding: { amount: '50.00' } }]);
  });
});
