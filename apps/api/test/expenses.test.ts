import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { resetDb, setupApp, type TestContext } from './helpers.ts';
import { equalExpense, friendsGroup, type Scenario } from './scenario.ts';

let ctx: TestContext;
let s: Scenario;
beforeAll(async () => (ctx = await setupApp()));
afterAll(async () => ctx.app.close());
beforeEach(async () => {
  await resetDb(ctx.prisma);
  s = await friendsGroup(ctx);
});

const post = (body: object, key?: string) => {
  const r = s.rahul.post(`/api/v1/groups/${s.groupId}/expenses`);
  if (key) r.set('Idempotency-Key', key);
  return r.send(body);
};

describe('expenses', () => {
  it('equal split with PRD rounding: ₹100 / 3 = 33.34 + 33.33 + 33.33', async () => {
    const r = await post(equalExpense(s, '100', 'rahul', ['rahul', 'neha', 'aman'])).expect(201);
    expect(r.body.participants.map((p: { share: { amount: string } }) => p.share.amount)).toEqual(['33.34', '33.33', '33.33']);
    const rows = await ctx.prisma.expenseShare.findMany({ where: { expenseId: r.body.id } });
    const total = rows.reduce((a, x) => a + Math.round(Number(x.shareAmount.toFixed(2)) * 100), 0);
    expect(total).toBe(10000);
    // Self-share is never outstanding.
    const self = rows.find((x) => x.memberId === s.ids.rahul)!;
    expect(self.outstandingAmount.toFixed(2)).toBe('0.00');
  });

  it('custom split must add up exactly', async () => {
    const base = { title: 'Movie', amount: '900', expenseDate: '2026-12-01', splitType: 'CUSTOM', payers: [{ memberId: s.ids.rahul, amount: '900' }] };
    const bad = await post({ ...base, shares: [{ memberId: s.ids.neha, amount: '500' }, { memberId: s.ids.aman, amount: '399.99' }] }).expect(400);
    expect(bad.body.code).toBe('INVALID_SPLIT');
    expect(bad.body.message).toMatch(/₹899\.99.*₹900/);
    const ok = await post({ ...base, shares: [{ memberId: s.ids.neha, amount: '500' }, { memberId: s.ids.aman, amount: '400' }, { memberId: s.ids.rahul, amount: '0' }] }).expect(201);
    expect(ok.body.participants).toHaveLength(2); // Rahul didn't participate
    const bal = await s.neha.get(`/api/v1/groups/${s.groupId}/my-balance`).expect(200);
    expect(bal.body.totals.youOwe.amount).toBe('500.00');
  });

  it('multiple payers keep the real creditor for every share', async () => {
    // Dinner ₹1500 for 4 isn't possible here (3 members) — use ₹1200: Rahul paid 900, Neha paid 300; each owes 400.
    const r = await post({
      title: 'Dinner',
      amount: '1200',
      expenseDate: '2026-12-01',
      splitType: 'EQUAL',
      participants: [s.ids.rahul, s.ids.neha, s.ids.aman],
      payers: [{ memberId: s.ids.rahul, amount: '900' }, { memberId: s.ids.neha, amount: '300' }],
    }).expect(201);
    const rows = await ctx.prisma.expenseShare.findMany({ where: { expenseId: r.body.id, outstandingAmount: { gt: 0 } } });
    const view = rows.map((x) => `${x.memberId === s.ids.neha ? 'neha' : x.memberId === s.ids.aman ? 'aman' : 'rahul'}->${x.creditorMemberId === s.ids.rahul ? 'rahul' : 'neha'}:${x.outstandingAmount.toFixed(2)}`).sort();
    // Neha owes Rahul 100 (her 400 share minus the 300 she paid); Aman owes Rahul 400.
    expect(view).toEqual(['aman->rahul:400.00', 'neha->rahul:100.00']);
  });

  it('net balances across several expenses with different payers', async () => {
    await post(equalExpense(s, '1200', 'rahul', ['rahul', 'neha', 'aman'], 'Dinner')).expect(201);
    await s.neha.post(`/api/v1/groups/${s.groupId}/expenses`).send(equalExpense(s, '300', 'neha', ['rahul', 'neha', 'aman'], 'Cab')).expect(201);
    const nehaBal = await s.neha.get(`/api/v1/groups/${s.groupId}/my-balance`).expect(200);
    // Neha owes Rahul 400; Rahul and Aman each owe Neha 100. Relationships stay separate.
    expect(nehaBal.body.totals).toMatchObject({ youOwe: { amount: '400.00' }, owedToYou: { amount: '200.00' }, net: { paise: -20000 } });
    expect(nehaBal.body.iOwe.map((g: { counterparty: { name: string } }) => g.counterparty.name)).toEqual(['Rahul Sharma']);
    const groups = await s.rahul.get('/api/v1/groups').expect(200);
    expect(groups.body.items[0].myNet.paise).toBe(80000 - 10000);
  });

  it('validates members, payer totals and amounts', async () => {
    const e = equalExpense(s, '100', 'rahul', ['rahul', 'neha']);
    expect((await post({ ...e, participants: ['00000000-0000-4000-8000-000000000000'] }).expect(400)).body.code).toBe('MEMBER_NOT_IN_GROUP');
    expect((await post({ ...e, payers: [{ memberId: s.ids.rahul, amount: '90' }] }).expect(400)).body.code).toBe('PAYER_TOTAL_MISMATCH');
    expect((await post({ ...e, amount: '0' }).expect(400)).body.message).toMatch(/greater than zero/);
    expect((await post({ ...e, amount: '10.555' }).expect(400)).body.code).toBe('VALIDATION_FAILED');
    expect((await post({ ...e, amount: 100 }).expect(400)).body.code).toBe('VALIDATION_FAILED'); // numbers refused: decimals as strings only
  });

  it('idempotency key prevents duplicates on retry', async () => {
    const body = equalExpense(s, '600', 'rahul', ['rahul', 'neha']);
    const a = await post(body, 'retry-key-123456').expect(201);
    const b = await post(body, 'retry-key-123456').expect(201);
    expect(b.body.id).toBe(a.body.id);
    expect(await ctx.prisma.expense.count()).toBe(1);
  });

  it('privacy: non-involved members see the expense but not individual amounts', async () => {
    const r = await post(equalExpense(s, '600', 'rahul', ['rahul', 'aman'])).expect(201);
    const asNeha = await s.neha.get(`/api/v1/expenses/${r.body.id}`).expect(200);
    expect(asNeha.body.me.involved).toBe(false);
    expect(asNeha.body.participants.every((p: { share: unknown }) => p.share === null)).toBe(true);
    expect(asNeha.body.relations).toEqual([]);
  });

  it('edit recalculates shares, notifies only people whose amount changed, and is audited', async () => {
    const r = await post(equalExpense(s, '600', 'rahul', ['rahul', 'neha', 'aman'])).expect(201);
    ctx.clock.set(new Date(ctx.clock.now().getTime() + 60_000)); // the edit happens later, so notification order is defined
    const upd = await s.rahul.patch(`/api/v1/expenses/${r.body.id}`).send(equalExpense(s, '900', 'rahul', ['rahul', 'neha', 'aman'])).expect(200);
    expect(upd.body.version).toBe(2);
    const bal = await s.neha.get(`/api/v1/groups/${s.groupId}/my-balance`).expect(200);
    expect(bal.body.totals.youOwe.amount).toBe('300.00');
    const notes = await s.neha.get('/api/v1/notifications').expect(200);
    expect(notes.body.items.map((n: { type: string }) => n.type)).toEqual(['EXPENSE_UPDATED', 'EXPENSE_ADDED']);
    const audits = await ctx.prisma.auditLog.findMany({ where: { entityId: r.body.id }, orderBy: { createdAt: 'asc' } });
    expect(audits.map((a) => a.action)).toEqual(['EXPENSE_CREATED', 'EXPENSE_EDITED']);
    // Audit rows are immutable.
    await expect(ctx.prisma.auditLog.deleteMany({ where: { entityId: r.body.id } })).rejects.toThrow();
  });

  it('only the expense creator or group creator can edit or cancel', async () => {
    const r = await post(equalExpense(s, '600', 'rahul', ['rahul', 'neha'])).expect(201);
    await s.neha.post(`/api/v1/expenses/${r.body.id}/cancel`).expect(403);
  });

  it('cancelled expenses drop out of balances', async () => {
    const r = await post(equalExpense(s, '600', 'rahul', ['rahul', 'neha'])).expect(201);
    await s.rahul.post(`/api/v1/expenses/${r.body.id}/cancel`).expect(200);
    const bal = await s.neha.get(`/api/v1/groups/${s.groupId}/my-balance`).expect(200);
    expect(bal.body.totals.youOwe.paise).toBe(0);
    await s.rahul.post(`/api/v1/expenses/${r.body.id}/cancel`).expect(409);
  });

  it('expense history is paginated and reusable over time', async () => {
    for (let i = 0; i < 5; i++) await post({ ...equalExpense(s, '100', 'rahul', ['rahul', 'neha'], `Outing ${i}`), expenseDate: `2026-11-0${i + 1}` }).expect(201);
    const p1 = await s.neha.get(`/api/v1/groups/${s.groupId}/expenses?limit=3`).expect(200);
    expect(p1.body.items.map((e: { title: string }) => e.title)).toEqual(['Outing 4', 'Outing 3', 'Outing 2']);
    const p2 = await s.neha.get(`/api/v1/groups/${s.groupId}/expenses?limit=3&cursor=${p1.body.nextCursor}`).expect(200);
    expect(p2.body.items).toHaveLength(2);
    expect(p2.body.nextCursor).toBeNull();
  });

  it('members with open balances cannot be removed; history survives removal', async () => {
    const r = await post(equalExpense(s, '600', 'rahul', ['rahul', 'neha'])).expect(201);
    expect((await s.rahul.delete(`/api/v1/groups/${s.groupId}/members/${s.ids.neha}`).expect(409)).body.code).toBe('OPEN_BALANCES');
    await s.rahul.delete(`/api/v1/groups/${s.groupId}/members/${s.ids.aman}`).expect(204);
    expect(await ctx.prisma.expense.count({ where: { id: r.body.id } })).toBe(1);
  });
});
