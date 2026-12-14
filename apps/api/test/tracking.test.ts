import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { configWith, login, phone, resetDb, setupApp, tokenOf, type TestContext } from './helpers.ts';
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
type Step = { key: string; value: number; ofPrevious: number | null };
const values = (steps: Step[]) => Object.fromEntries(steps.map((x) => [x.key, x.value]));

/** Friday Dinners: Neha joins from her link; Aman opens his link but goes no further. Dinner paid back in time. */
async function story() {
  s = await friendsGroup(ctx);
  await request(ctx.app.getHttpServer()).get(`/api/v1/invitations/${tokenOf(s.amanInviteUrl)}/preview`).expect(200);
  at('2026-12-01T14:00:00Z');
  await s.rahul.post(`/api/v1/groups/${s.groupId}/expenses`).send(equalExpense(s, '1200', 'rahul', ['rahul', 'neha', 'aman'])).expect(201);
  at('2026-12-02T14:00:00Z');
  await s.rahul.post(`/api/v1/groups/${s.groupId}/expenses`).send({ ...equalExpense(s, '300', 'rahul', ['rahul', 'neha'], 'Cab'), expenseDate: '2026-12-02' }).expect(201);
  at('2026-12-03T10:00:00Z');
  const dinner = (await ctx.prisma.expenseShare.findMany({ where: { memberId: s.ids.neha }, include: { expense: true } })).find((x) => x.expense.title === 'Dinner')!;
  const r = await s.neha.post(`/api/v1/expense-shares/${dinner.id}/payment-report`).expect(201);
  await s.rahul.post(`/api/v1/payment-reports/${r.body.reportId}/confirm`).expect(200);
  at('2026-12-15T10:00:00Z');
}

describe('drop-off funnel', () => {
  it('needs the admin', async () => {
    await request(ctx.app.getHttpServer()).get('/api/v1/admin/funnel').expect(401);
    await request(ctx.app.getHttpServer()).get('/api/v1/admin/outreach').expect(401);
  });

  it('records when an invite link is first opened, and nothing about who opened it', async () => {
    s = await friendsGroup(ctx);
    const inv = await ctx.prisma.invitation.findFirstOrThrow({ where: { memberId: s.ids.aman } });
    expect(inv.firstOpenedAt).toBeNull();
    at('2026-12-02T09:00:00Z');
    await request(ctx.app.getHttpServer()).get(`/api/v1/invitations/${tokenOf(s.amanInviteUrl)}/preview`).expect(200);
    at('2026-12-03T09:00:00Z');
    await request(ctx.app.getHttpServer()).get(`/api/v1/invitations/${tokenOf(s.amanInviteUrl)}/preview`).expect(200);
    expect((await ctx.prisma.invitation.findFirstOrThrow({ where: { memberId: s.ids.aman } })).firstOpenedAt?.toISOString()).toBe('2026-12-02T09:00:00.000Z');
  });

  it('shows each step for groups and invited friends', async () => {
    await story();
    const f = (await (await admin()).get('/api/v1/admin/funnel').expect(200)).body;
    expect(values(f.groups)).toEqual({ created: 1, invited: 1, secondJoined: 1, firstExpense: 1, twoActive: 1, settled: 1, repeat: 1 });
    expect(f.groups.map((x: Step) => x.key)).toEqual(['created', 'invited', 'secondJoined', 'firstExpense', 'twoActive', 'settled', 'repeat']);
    expect(values(f.people)).toEqual({ added: 2, linkSent: 2, opened: 2, codeRequested: 1, joined: 1, inExpense: 1, reported: 1, confirmed: 1 });
    expect(f.people.find((x: Step) => x.key === 'codeRequested').ofPrevious).toBe(50);
    expect(f.people[0].ofPrevious).toBeNull();
  });

  it('a link someone asked a code from counts as opened, even without a recorded open', async () => {
    s = await friendsGroup(ctx);
    await ctx.prisma.invitation.updateMany({ data: { firstOpenedAt: null } }); // opened before opens were recorded
    const f = (await (await admin()).get('/api/v1/admin/funnel').expect(200)).body;
    expect(values(f.people)).toMatchObject({ linkSent: 2, opened: 1, codeRequested: 1, joined: 1 });
  });

  it('a group that settled within 7 days shows it in the outreach log before the expense is 7 days old', async () => {
    s = await friendsGroup(ctx);
    await s.rahul.post(`/api/v1/groups/${s.groupId}/expenses`).send(equalExpense(s, '200', 'rahul', ['rahul', 'neha'])).expect(201);
    const share = await ctx.prisma.expenseShare.findFirstOrThrow({ where: { memberId: s.ids.neha } });
    const r = await s.neha.post(`/api/v1/expense-shares/${share.id}/payment-report`).expect(201);
    await s.rahul.post(`/api/v1/payment-reports/${r.body.reportId}/confirm`).expect(200);
    const a = await admin();
    await a.post('/api/v1/admin/outreach').send({ label: 'Gang', channel: 'WhatsApp', approachedOn: '2026-11-30', groupId: s.groupId }).expect(201);
    expect((await a.get('/api/v1/admin/outreach').expect(200)).body.summary.settledWithin7Days).toBe(1);
  });

  it('weekly trends (weeks start on Monday, India time)', async () => {
    await story();
    const f = (await (await admin()).get('/api/v1/admin/funnel').expect(200)).body;
    expect(f.weekly).toHaveLength(8);
    expect(f.weekly.at(-1).weekStarting).toBe('2026-12-14');
    const wk = f.weekly.find((w: { weekStarting: string }) => w.weekStarting === '2026-11-30');
    expect(wk).toMatchObject({ groupsCreated: 1, friendsJoined: 1, activePeople: 2, sharedExpenses: 2, owed: { amount: '950.00' }, confirmed: { amount: '400.00' } });
  });

  it('group health: healthy, one person logging, dormant; test groups left out', async () => {
    await story();
    // A second group where only Rahul ever logs anything.
    const solo = await s.rahul.post('/api/v1/groups').send({ name: 'Flatmates', members: [{ name: 'Kabir', mobile: phone() }] }).expect(201);
    const kabir = solo.body.members.find((m: { name: string }) => m.name === 'Kabir').id;
    const me = solo.body.members.find((m: { name: string }) => m.name !== 'Kabir').id;
    await s.rahul.post(`/api/v1/groups/${solo.body.id}/expenses`).send({ title: 'Milk', amount: '100', expenseDate: '2026-12-15', splitType: 'EQUAL', payers: [{ memberId: me, amount: '100' }], participants: [me, kabir] }).expect(201);
    // A test group with nothing in it.
    const test = await (await login(ctx, phone(), 'Tester')).post('/api/v1/groups').send({ name: 'Test', members: [{ name: 'X', mobile: phone() }] }).expect(201);
    const a = await admin();
    await a.patch(`/api/v1/admin/groups/${test.body.id}`).send({ excluded: true }).expect(200);

    let f = (await a.get('/api/v1/admin/funnel').expect(200)).body;
    const count = (k: string) => f.health.find((h: { key: string }) => h.key === k).groups;
    expect([count('HEALTHY'), count('ONE_PERSON'), count('DORMANT'), count('NOT_STARTED')]).toEqual([1, 1, 0, 0]);
    const groups = (await a.get('/api/v1/admin/groups').expect(200)).body.items;
    expect(groups.find((g: { name: string }) => g.name === 'Flatmates')).toMatchObject({ health: 'ONE_PERSON', activeMembersLast30Days: 1 });

    at('2027-01-05T10:00:00Z'); // 3 weeks later, nothing happened
    await a.post('/api/v1/admin/login').send({ password: PASSWORD }).expect(200);
    f = (await a.get('/api/v1/admin/funnel').expect(200)).body;
    expect([count('HEALTHY'), count('ONE_PERSON'), count('DORMANT')]).toEqual([0, 0, 2]);
  });
});

describe('acquisition log and feedback', () => {
  it('tracks approached → signed up → more than one active → settled within 7 days, from the linked group', async () => {
    await story();
    const a = await admin();
    await a.post('/api/v1/admin/outreach').send({ label: 'Office lunch gang', channel: 'Fax', approachedOn: '2026-11-28' }).expect(400);
    const phoneInNotes = await a.post('/api/v1/admin/outreach').send({ label: 'Gym', channel: 'WhatsApp', approachedOn: '2026-11-28', notes: 'call 98765 43210' }).expect(400);
    expect(phoneInNotes.body.message).toMatch(/phone numbers/);

    const dinners = await a.post('/api/v1/admin/outreach').send({ label: 'College friends, Pune', contactName: 'Rahul', channel: 'WhatsApp', approachedOn: '2026-11-28', groupId: s.groupId }).expect(201);
    await a.post('/api/v1/admin/outreach').send({ label: 'Cousins', channel: 'In person', approachedOn: '2026-11-29', status: 'DECLINED', notes: 'They use a notebook and like it' }).expect(201);
    const flat = await a.post('/api/v1/admin/outreach').send({ label: 'Flatmates, Indiranagar', channel: 'Instagram', approachedOn: '2026-11-30' }).expect(201);
    await a.patch(`/api/v1/admin/outreach/${flat.body.id}`).send({ status: 'INTERESTED' }).expect(200);
    await a.patch(`/api/v1/admin/outreach/${flat.body.id}`).send({ groupId: randomUUID() }).expect(404);

    await a.post(`/api/v1/admin/outreach/${dinners.body.id}/feedback`).send({ person: 'Rahul (paid)', heardOn: '2026-12-10', notes: 'Stopped sending reminders himself.' }).expect(201);
    await a.post(`/api/v1/admin/outreach/${dinners.body.id}/feedback`).send({ person: 'Neha (owed)', heardOn: '2026-12-10', notes: 'Paid the same day because the UPI link had the amount.' }).expect(201);

    const o = (await a.get('/api/v1/admin/outreach').expect(200)).body;
    expect(o.summary).toEqual({ approached: 3, signedUp: 1, moreThanOneActive: 1, settledWithin7Days: 1, declined: 1, groupsWithFeedbackFrom2People: 1, feedbackNotes: 2 });
    const d = o.items.find((i: { id: string }) => i.id === dinners.body.id);
    expect(d).toMatchObject({ status: 'SIGNED_UP', group: { name: 'Friday Dinners', health: 'HEALTHY' }, signedUp: true, moreThanOneActive: true, settledWithin7Days: true });
    expect(o.items.find((i: { id: string }) => i.id === flat.body.id).status).toBe('INTERESTED');

    const csv = await a.get('/api/v1/admin/export/outreach.csv').expect(200);
    expect(csv.text).toContain('College friends, Pune');
    expect(csv.text).toMatch(/Friday Dinners,yes,yes,yes,HEALTHY,2/);
    expect((await a.get('/api/v1/admin/export/feedback.csv').expect(200)).text).toContain('Neha (owed)');
    expect((await a.get('/api/v1/admin/export/weekly.csv').expect(200)).text).toContain('2026-11-30,1,1,2,2,950.00,400.00');

    // Deleting an entry removes its feedback too.
    await a.delete(`/api/v1/admin/outreach/${dinners.body.id}`).expect(204);
    expect(await ctx.prisma.feedbackNote.count()).toBe(0);
    await a.delete(`/api/v1/admin/outreach/${dinners.body.id}`).expect(404);
  });
});

describe('phone numbers in the log', () => {
  it('refuses Indian mobile numbers but allows other digits', async () => {
    const a = await admin();
    for (const notes of ['call 9876543210', 'ping +91 98765 43210', 'his no. 098765-43210'])
      await a.post('/api/v1/admin/outreach').send({ label: 'X', channel: 'Other', approachedOn: '2026-12-01', notes }).expect(400);
    await a.post('/api/v1/admin/outreach').send({ label: 'Batch 1797250298651', channel: 'Other', approachedOn: '2026-12-01', notes: 'Spent ₹12000 on the trip, 2024 batch' }).expect(201);
  });
});
