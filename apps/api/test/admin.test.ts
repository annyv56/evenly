import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { configWith, login, phone, resetDb, setupApp, type TestContext } from './helpers.ts';
import { equalExpense, friendsGroup, type Scenario } from './scenario.ts';

const PASSWORD = 'correct-horse-battery';
let ctx: TestContext;
let s: Scenario;
beforeAll(async () => (ctx = await setupApp('2026-12-01T06:00:00Z', configWith({ ADMIN_PASSWORD: PASSWORD }))));
afterAll(async () => ctx.app.close());
beforeEach(async () => {
  await resetDb(ctx.prisma);
  ctx.clock.set('2026-12-01T06:00:00Z');
});

async function admin() {
  const agent = request.agent(ctx.app.getHttpServer());
  await agent.post('/api/v1/admin/login').send({ password: PASSWORD }).expect(200);
  return agent;
}
const at = (iso: string) => ctx.clock.set(iso);

describe('admin login', () => {
  it('needs the password; the cookie is signed and expires', async () => {
    await ctx.http().get('/api/v1/admin/scoreboard').expect(401);
    expect((await ctx.http().post('/api/v1/admin/login').send({ password: 'nope' }).expect(400)).body.code).toBe('WRONG_PASSWORD');
    const a = await admin();
    expect((await a.get('/api/v1/admin/session').expect(200)).body).toMatchObject({ signedIn: true });
    await a.get('/api/v1/admin/scoreboard').expect(200);

    const forged = `${Date.parse('2027-01-01')}.${'0'.repeat(64)}`;
    await ctx.http().get('/api/v1/admin/scoreboard').set('Cookie', `evenly_admin=${forged}`).expect(401);

    at('2026-12-01T18:30:00Z'); // 12.5 hours later
    await a.get('/api/v1/admin/scoreboard').expect(401);
  });

  it('a normal user session does not open the admin pages', async () => {
    const user = await login(ctx, phone(), 'Someone');
    await user.get('/api/v1/admin/scoreboard').expect(401);
  });

  it('pauses logins after 5 wrong passwords from one address', async () => {
    for (let i = 0; i < 5; i++) await ctx.http().post('/api/v1/admin/login').send({ password: `wrong-${i}` }).expect(400);
    const locked = await ctx.http().post('/api/v1/admin/login').send({ password: PASSWORD }).expect(429);
    expect(locked.body.message).toMatch(/15 minutes/);
  });

  it('is switched off without ADMIN_PASSWORD', async () => {
    const off = await setupApp('2026-12-01T06:00:00Z', configWith({}));
    try {
      await off.http().post('/api/v1/admin/login').send({ password: 'anything' }).expect(404);
      await off.http().get('/api/v1/admin/scoreboard').expect(404);
    } finally {
      await off.app.close();
    }
  });
});

describe('scoreboard', () => {
  /**
   * Friday Dinners: Rahul created it; Neha joined; Aman was invited but never joined.
   * 1 Dec: Dinner ₹1200, Rahul paid, split 3 ways (Neha 400, Aman 400). Neha pays, Rahul confirms on 3 Dec.
   * 2 Dec: Cab ₹300, Rahul paid, Rahul + Neha (Neha 150). Neha pays, confirmed only on 12 Dec (too late).
   */
  async function story() {
    s = await friendsGroup(ctx);
    at('2026-12-01T14:00:00Z');
    await s.rahul.post(`/api/v1/groups/${s.groupId}/expenses`).send(equalExpense(s, '1200', 'rahul', ['rahul', 'neha', 'aman'])).expect(201);
    at('2026-12-02T14:00:00Z');
    await s.rahul.post(`/api/v1/groups/${s.groupId}/expenses`).send({ ...equalExpense(s, '300', 'rahul', ['rahul', 'neha'], 'Cab'), expenseDate: '2026-12-02' }).expect(201);

    at('2026-12-03T10:00:00Z');
    const shares = await ctx.prisma.expenseShare.findMany({ where: { memberId: s.ids.neha }, include: { expense: true } });
    const dinner = shares.find((x) => x.expense.title === 'Dinner')!;
    const cab = shares.find((x) => x.expense.title === 'Cab')!;
    const r1 = await s.neha.post(`/api/v1/expense-shares/${dinner.id}/payment-report`).expect(201);
    await s.rahul.post(`/api/v1/payment-reports/${r1.body.reportId}/confirm`).expect(200);
    const r2 = await s.neha.post(`/api/v1/expense-shares/${cab.id}/payment-report`).expect(201);
    at('2026-12-12T10:00:00Z');
    await s.rahul.post(`/api/v1/payment-reports/${r2.body.reportId}/confirm`).expect(200);
    at('2026-12-15T10:00:00Z');
  }

  it('counts the three numbers exactly as defined', async () => {
    await story();
    const a = await admin();
    const sb = (await a.get('/api/v1/admin/scoreboard').expect(200)).body;
    expect(sb.scoreboard.usersOnboarded).toEqual({ value: 2, joinedThroughInvite: 1, groupCreators: 1 }); // Rahul and Neha; Aman never joined
    expect(sb.scoreboard.repeatGroups).toMatchObject({ value: 1, groupsWithAnExpense: 1 });
    // Owed: Neha 400 + Aman 400 + Neha 150 = 950. Settled within 7 days: only the 400.
    expect(sb.scoreboard.settlementRate).toMatchObject({ percent: 42.1, owed: { amount: '950.00' }, settledWithin7Days: { amount: '400.00' }, sharesMeasured: 3 });
    const lead = Object.fromEntries(sb.leadingIndicators.map((i: { key: string; value: number }) => [i.key, i.value]));
    expect(lead).toMatchObject({ inviteAcceptance: 50, secondMember48h: 100, reportedWithin3Days: 66.7 });
    const guard = Object.fromEntries(sb.guardrails.map((g: { key: string; value: number }) => [g.key, g.value]));
    expect(guard).toMatchObject({ rejectedReports: 0, membersLeft: 0, lateCancelled: 0 });
  });

  it('backdating an expense does not make a second day', async () => {
    s = await friendsGroup(ctx);
    at('2026-12-01T10:00:00Z');
    await s.rahul.post(`/api/v1/groups/${s.groupId}/expenses`).send({ ...equalExpense(s, '100', 'rahul', ['rahul', 'neha']), expenseDate: '2026-11-20' }).expect(201);
    await s.rahul.post(`/api/v1/groups/${s.groupId}/expenses`).send({ ...equalExpense(s, '100', 'rahul', ['rahul', 'neha'], 'Snacks'), expenseDate: '2026-11-25' }).expect(201);
    // Payer covering only themselves is not a shared expense.
    at('2026-12-02T10:00:00Z');
    await s.rahul.post(`/api/v1/groups/${s.groupId}/expenses`).send(equalExpense(s, '50', 'rahul', ['rahul'], 'Own coffee')).expect(201);
    const sb = (await (await admin()).get('/api/v1/admin/scoreboard').expect(200)).body;
    expect(sb.scoreboard.repeatGroups.value).toBe(0);
  });

  it('expenses not yet 7 days old are shown separately, not in the rate', async () => {
    await story();
    at('2026-12-14T10:00:00Z');
    await s.rahul.post(`/api/v1/groups/${s.groupId}/expenses`).send(equalExpense(s, '200', 'rahul', ['rahul', 'neha'], 'Movie')).expect(201);
    at('2026-12-15T10:00:00Z');
    const sb = (await (await admin()).get('/api/v1/admin/scoreboard').expect(200)).body;
    expect(sb.scoreboard.settlementRate).toMatchObject({ owed: { amount: '950.00' }, notYet7DaysOld: { owed: { amount: '100.00' }, settledSoFar: { amount: '0.00' } } });
  });

  it('deleting an unpaid expense after the first day does not improve the rate', async () => {
    await story();
    at('2026-12-15T10:00:00Z');
    const unpaid = await s.rahul.post(`/api/v1/groups/${s.groupId}/expenses`).send(equalExpense(s, '600', 'rahul', ['rahul', 'neha'], 'Late')).expect(201);
    at('2026-12-23T10:00:00Z');
    await s.rahul.post(`/api/v1/expenses/${unpaid.body.id}/cancel`).send({}).expect((r) => expect([200, 201]).toContain(r.status));
    const sb = (await (await admin()).get('/api/v1/admin/scoreboard').expect(200)).body;
    expect(sb.scoreboard.settlementRate.owed.amount).toBe('1250.00'); // 950 + 300 still counted as owed
    expect(sb.guardrails.find((g: { key: string }) => g.key === 'lateCancelled').value).toBe(1);
  });

  it('own/test accounts and dummy groups are left out once marked', async () => {
    await story();
    const a = await admin();
    // Rahul is "my own account".
    const rahul = await ctx.prisma.user.findFirstOrThrow({ where: { mobileNumber: `+91${s.phones.rahul}` } });
    await a.patch(`/api/v1/admin/users/${rahul.id}`).send({ excluded: true }).expect(200);
    let sb = (await a.get('/api/v1/admin/scoreboard').expect(200)).body;
    expect(sb.scoreboard.usersOnboarded.value).toBe(1);
    expect(sb.excluded).toEqual({ users: 1, groups: 0 });

    await a.patch(`/api/v1/admin/groups/${s.groupId}`).send({ excluded: true }).expect(200);
    sb = (await a.get('/api/v1/admin/scoreboard').expect(200)).body;
    expect(sb.scoreboard).toMatchObject({ usersOnboarded: { value: 0 }, repeatGroups: { value: 0 }, settlementRate: { percent: null } });

    // Still listed in the acquisition log, marked as excluded.
    const groups = (await a.get('/api/v1/admin/groups').expect(200)).body.items;
    expect(groups).toMatchObject([{ name: 'Friday Dinners', excluded: true, invited: 2, joined: 2, activeMembers: 1, expenseDays: 2, repeat: true }]);
    const audit = await ctx.prisma.auditLog.count({ where: { action: 'METRICS_EXCLUSION_CHANGED' } });
    expect(audit).toBe(2);
  });

  it('acquisition log and CSV export', async () => {
    await story();
    const a = await admin();
    const g = (await a.get('/api/v1/admin/groups').expect(200)).body.items[0];
    expect(g).toMatchObject({
      name: 'Friday Dinners', excluded: false, members: 3, invited: 2, joined: 2, onboarded: 2, activeMembers: 2, moreThanOneActive: true,
      expenses: 2, expenseDays: 2, repeat: true, owedOver7Days: { amount: '950.00' }, settledWithin7Days: { amount: '400.00' },
      settlementRate: 42.1, settledWithin7DaysAny: true, stillOutstanding: { amount: '400.00' },
    });
    await s.rahul.patch(`/api/v1/groups/${s.groupId}`).send({ name: '=HYPERLINK("x")' }).expect((r) => expect(r.status).toBeLessThan(300));
    const csv = await a.get('/api/v1/admin/export/groups.csv').expect(200);
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    expect(csv.text).toContain(`"'=HYPERLINK(""x"")"`); // a spreadsheet won't run it as a formula
    expect(csv.text).toContain('950.00,400.00,42.1,yes,400.00');
    const sbCsv = await a.get('/api/v1/admin/export/scoreboard.csv').expect(200);
    expect(sbCsv.text).toMatch(/Settlement rate \(%\),42\.1,/);
  });

  it('account list masks numbers and finds people by name or last digits', async () => {
    await story();
    const a = await admin();
    const all = (await a.get('/api/v1/admin/users').expect(200)).body.items;
    expect(all.length).toBe(2);
    expect(all.every((u: { mobile: string }) => u.mobile.includes('•'))).toBe(true);
    expect(JSON.stringify(all)).not.toContain(s.phones.neha);
    expect((await a.get('/api/v1/admin/users').query({ q: 'neha' }).expect(200)).body.items).toHaveLength(1);
    expect((await a.get('/api/v1/admin/users').query({ q: s.phones.rahul.slice(-4) }).expect(200)).body.items[0].name).toBe('Rahul Sharma');
  });
});
