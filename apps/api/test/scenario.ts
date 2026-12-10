import type TestAgent from 'supertest/lib/agent';
import { acceptInvite, login, phone, type TestContext } from './helpers.ts';

export interface Scenario {
  groupId: string;
  rahul: TestAgent;
  neha: TestAgent;
  ids: { rahul: string; neha: string; aman: string };
  phones: { rahul: string; neha: string; aman: string };
  amanInviteUrl: string;
}

/** Rahul creates "Friday Dinners" with Neha and Aman. Neha joins via her invitation; Aman hasn't yet. */
export async function friendsGroup(ctx: TestContext): Promise<Scenario> {
  const phones = { rahul: phone(), neha: phone(), aman: phone() };
  const rahul = await login(ctx, phones.rahul, 'Rahul Sharma');
  const g = await rahul
    .post('/api/v1/groups')
    .send({ name: 'Friday Dinners', members: [{ name: 'Neha Gupta', mobile: phones.neha }, { name: 'Aman Verma', mobile: phones.aman }] })
    .expect(201);
  const id = (n: string) => g.body.members.find((m: { name: string }) => m.name.startsWith(n)).id as string;
  const ids = { rahul: id('Rahul'), neha: id('Neha'), aman: id('Aman') };
  const nehaInvite = await rahul.post(`/api/v1/groups/${g.body.id}/invitations`).send({ memberId: ids.neha }).expect(201);
  const amanInvite = await rahul.post(`/api/v1/groups/${g.body.id}/invitations`).send({ memberId: ids.aman }).expect(201);
  const neha = await acceptInvite(ctx, nehaInvite.body.url, phones.neha);
  return { groupId: g.body.id, rahul, neha, ids, phones, amanInviteUrl: amanInvite.body.url };
}

export function equalExpense(s: Scenario, amount: string, payer: keyof Scenario['ids'], participants: (keyof Scenario['ids'])[], title = 'Dinner') {
  return {
    title,
    amount,
    expenseDate: '2026-12-01',
    splitType: 'EQUAL',
    payers: [{ memberId: s.ids[payer], amount }],
    participants: participants.map((p) => s.ids[p]),
  };
}
