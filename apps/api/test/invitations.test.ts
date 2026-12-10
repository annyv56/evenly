import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { acceptInvite, login, phone, resetDb, setupApp, tokenOf, type TestContext } from './helpers.ts';
import { equalExpense, friendsGroup } from './scenario.ts';

let ctx: TestContext;
beforeAll(async () => (ctx = await setupApp()));
afterAll(async () => ctx.app.close());
beforeEach(async () => resetDb(ctx.prisma));

const api = () => request(ctx.app.getHttpServer());

describe('invitations', () => {
  it('stores only a hash of the token', async () => {
    const s = await friendsGroup(ctx);
    const token = tokenOf(s.amanInviteUrl);
    const rows = await ctx.prisma.invitation.findMany();
    expect(rows.some((r) => r.tokenHash === token)).toBe(false);
    expect(token.length).toBeGreaterThanOrEqual(43);
  });

  it('preview shows group and inviter but never amounts', async () => {
    const s = await friendsGroup(ctx);
    await s.rahul.post(`/api/v1/groups/${s.groupId}/expenses`).send(equalExpense(s, '900', 'rahul', ['rahul', 'neha', 'aman'])).expect(201);
    const p = await api().get(`/api/v1/invitations/${tokenOf(s.amanInviteUrl)}/preview`).expect(200);
    expect(p.body).toMatchObject({ state: 'VALID', groupName: 'Friday Dinners', inviterName: 'Rahul Sharma', inviteeFirstName: 'Aman' });
    const text = JSON.stringify(p.body);
    expect(text).not.toMatch(/₹|amount|balance|owe|share/i);
  });

  it('a forwarded link is useless to anyone with a different number', async () => {
    const s = await friendsGroup(ctx);
    const token = tokenOf(s.amanInviteUrl);
    const intruder = phone();
    const r = await api().post(`/api/v1/invitations/${token}/verify`).send({ mobile: intruder }).expect(403);
    expect(r.body.code).toBe('PHONE_MISMATCH');
    // Even with an OTP for their own number (from a normal login), accept refuses.
    const sent = await api().post('/api/v1/auth/send-otp').send({ mobile: intruder }).expect(200);
    const acc = await api().post(`/api/v1/invitations/${token}/accept`).send({ mobile: intruder, code: sent.body.displayCode }).expect(403);
    expect(acc.body.code).toBe('PHONE_MISMATCH');
    expect((await ctx.prisma.groupMember.findUniqueOrThrow({ where: { id: s.ids.aman } })).status).toBe('INVITED');
  });

  it('the intended person verifies and sees only their own balance', async () => {
    const s = await friendsGroup(ctx);
    await s.rahul.post(`/api/v1/groups/${s.groupId}/expenses`).send(equalExpense(s, '900', 'rahul', ['rahul', 'neha', 'aman'])).expect(201);
    const aman = await acceptInvite(ctx, s.amanInviteUrl, s.phones.aman);
    const bal = await aman.get(`/api/v1/groups/${s.groupId}/my-balance`).expect(200);
    expect(bal.body.totals.youOwe.amount).toBe('300.00');
    expect(bal.body.iOwe).toHaveLength(1);
    expect(bal.body.iOwe[0].counterparty.name).toBe('Rahul Sharma');
    expect(bal.body.owedToMe).toHaveLength(0);
    // Neha's debt to Rahul is not part of Aman's view.
    expect(JSON.stringify(bal.body)).not.toContain('Neha');
    const me = await aman.get('/api/v1/auth/me').expect(200);
    expect(me.body.user.accountType).toBe('GUEST');
  });

  it('rejects expired, revoked and reused links', async () => {
    const s = await friendsGroup(ctx);
    const token = tokenOf(s.amanInviteUrl);

    // Regenerating revokes the old link.
    const fresh = await s.rahul.post(`/api/v1/groups/${s.groupId}/invitations`).send({ memberId: s.ids.aman }).expect(201);
    const old = await api().post(`/api/v1/invitations/${token}/verify`).send({ mobile: s.phones.aman }).expect(410);
    expect(old.body.code).toBe('INVITATION_REVOKED');
    expect((await api().get(`/api/v1/invitations/${token}/preview`).expect(200)).body).not.toHaveProperty('groupName');

    // Expiry (14 days by default).
    ctx.clock.advanceDays(15);
    const exp = await api().post(`/api/v1/invitations/${tokenOf(fresh.body.url)}/verify`).send({ mobile: s.phones.aman }).expect(410);
    expect(exp.body.code).toBe('INVITATION_EXPIRED');

    // Unknown token.
    await api().get('/api/v1/invitations/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/preview').expect(404);
  });

  it('explicit revocation by the creator, not by others', async () => {
    const s = await friendsGroup(ctx);
    const inv = await ctx.prisma.invitation.findFirstOrThrow({ where: { memberId: s.ids.aman, revokedAt: null } });
    await s.neha.post(`/api/v1/invitations/${inv.id}/revoke`).expect(403);
    await s.rahul.post(`/api/v1/invitations/${inv.id}/revoke`).expect(204);
    await api().post(`/api/v1/invitations/${tokenOf(s.amanInviteUrl)}/verify`).send({ mobile: s.phones.aman }).expect(410);
  });

  it('accepting twice is idempotent for the same person', async () => {
    const s = await friendsGroup(ctx);
    await acceptInvite(ctx, s.amanInviteUrl, s.phones.aman);
    const again = await acceptInvite(ctx, s.amanInviteUrl, s.phones.aman);
    await again.get(`/api/v1/groups/${s.groupId}`).expect(200);
    expect(await ctx.prisma.groupMember.count({ where: { groupId: s.groupId, status: 'ACTIVE' } })).toBe(3);
  });

  it('notifies the inviter when someone joins', async () => {
    const s = await friendsGroup(ctx);
    const n = await s.rahul.get('/api/v1/notifications').expect(200);
    expect(n.body.items.map((i: { type: string }) => i.type)).toContain('INVITATION_ACCEPTED');
  });

  it('logging in with an invited number claims the membership', async () => {
    const s = await friendsGroup(ctx);
    const aman = await login(ctx, s.phones.aman);
    const groups = await aman.get('/api/v1/groups').expect(200);
    expect(groups.body.items.map((g: { id: string }) => g.id)).toContain(s.groupId);
  });

  it('non-members cannot see the group (404, not 403)', async () => {
    const s = await friendsGroup(ctx);
    const stranger = await login(ctx, phone(), 'Stranger');
    await stranger.get(`/api/v1/groups/${s.groupId}`).expect(404);
    await stranger.get(`/api/v1/groups/${s.groupId}/my-balance`).expect(404);
    await stranger.get(`/api/v1/groups/${s.groupId}/expenses`).expect(404);
  });
});
