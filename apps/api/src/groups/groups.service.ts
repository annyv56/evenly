import { Injectable } from '@nestjs/common';
import { maskMobile } from '@evenly/core';
import type { User } from '../generated/prisma/client.ts';
import { Prisma } from '../generated/prisma/client.ts';
import { AuditService } from '../common/audit.service.ts';
import { Clock } from '../common/clock.ts';
import { Errors } from '../common/errors.ts';
import { money, paise } from '../common/money.ts';
import { PrismaService } from '../prisma/prisma.service.ts';
import { BalancesService } from '../expenses/balances.service.ts';
import { MembershipService } from './membership.service.ts';

@Injectable()
export class GroupsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly membership: MembershipService,
    private readonly audit: AuditService,
    private readonly balances: BalancesService,
    private readonly clock: Clock,
  ) {}

  private requireProfile(user: User) {
    if (!user.name) throw Errors.badRequest('PROFILE_INCOMPLETE', 'Add your name to your profile first.');
  }

  async create(user: User, input: { name: string; members: { name: string; mobile: string }[] }) {
    this.requireProfile(user);
    const mobiles = input.members.map((m) => m.mobile);
    if (mobiles.includes(user.mobileNumber)) throw Errors.badRequest('DUPLICATE_MEMBER', "You're added automatically. Remove your own number from the list.");
    if (new Set(mobiles).size !== mobiles.length) throw Errors.badRequest('DUPLICATE_MEMBER', 'The same mobile number is listed twice.');
    const now = this.clock.now();

    const group = await this.prisma.tx(async (tx) => {
      const g = await tx.group.create({ data: { name: input.name, createdById: user.id, createdAt: now } });
      await tx.groupMember.create({
        data: { groupId: g.id, userId: user.id, displayName: user.name!, mobileNumber: user.mobileNumber, membershipType: 'REGISTERED', status: 'ACTIVE', joinedAt: now, createdAt: now },
      });
      if (input.members.length) {
        await tx.groupMember.createMany({
          data: input.members.map((m, i) => ({ groupId: g.id, displayName: m.name, mobileNumber: m.mobile, status: 'INVITED' as const, createdAt: new Date(now.getTime() + i + 1) })),
        });
      }
      await this.audit.log(tx, { actorUserId: user.id, action: 'GROUP_CREATED', entityType: 'group', entityId: g.id, groupId: g.id, data: { memberCount: input.members.length + 1 } });
      return g;
    });
    return this.get(group.id, user);
  }

  /** The caller's groups with only the caller's own net position in each. */
  async list(user: User) {
    await this.membership.claimPendingForUser(user);
    const memberships = await this.prisma.groupMember.findMany({
      where: { userId: user.id, status: 'ACTIVE', group: { status: 'ACTIVE' } },
      include: {
        group: {
          include: {
            members: { where: { status: { not: 'LEFT' } }, select: { id: true, displayName: true, status: true } },
            expenses: { where: { status: 'ACTIVE' }, orderBy: { createdAt: 'desc' }, take: 1, select: { createdAt: true } },
          },
        },
      },
    });
    const nets = await this.balances.netByGroupForUser(user.id);
    return memberships
      .map((m) => ({
        id: m.group.id,
        name: m.group.name,
        memberCount: m.group.members.length,
        members: m.group.members.map((x) => ({ id: x.id, name: x.displayName, status: x.status, isMe: x.id === m.id })),
        myNet: money(nets.get(m.group.id) ?? 0),
        lastActivityAt: (m.group.expenses[0]?.createdAt ?? m.group.createdAt).toISOString(),
        isCreator: m.group.createdById === user.id,
      }))
      .sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
  }

  async get(groupId: string, user: User) {
    const me = await this.membership.requireActive(groupId, user.id);
    const group = await this.prisma.group.findUniqueOrThrow({
      where: { id: groupId },
      include: { members: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] }, createdBy: { select: { name: true } } },
    });
    const totals = await this.prisma.expense.aggregate({ where: { groupId, status: 'ACTIVE' }, _sum: { totalAmount: true }, _count: true });
    const myBalance = await this.balances.myGroupTotals(groupId, me.id);
    const isCreator = group.createdById === user.id;
    return {
      id: group.id,
      name: group.name,
      createdBy: group.createdBy.name,
      isCreator,
      myMemberId: me.id,
      totalRecorded: money(totals._sum.totalAmount ? paise(totals._sum.totalAmount) : 0),
      expenseCount: totals._count,
      myBalance,
      // Members see names and join status. Phone numbers are masked; only the creator (who entered them) sees them in full.
      members: group.members
        .filter((m) => m.status !== 'LEFT')
        .map((m) => ({
          id: m.id,
          name: m.displayName,
          status: m.status,
          membershipType: m.membershipType,
          isMe: m.id === me.id,
          isCreator: m.userId === group.createdById,
          mobile: isCreator || m.id === me.id ? m.mobileNumber : maskMobile(m.mobileNumber),
        })),
    };
  }

  async rename(groupId: string, user: User, name: string) {
    await this.membership.requireCreator(groupId, user.id);
    await this.prisma.tx(async (tx) => {
      await tx.group.update({ where: { id: groupId }, data: { name } });
      await this.audit.log(tx, { actorUserId: user.id, action: 'GROUP_UPDATED', entityType: 'group', entityId: groupId, groupId, data: { name } });
    });
    return this.get(groupId, user);
  }

  async addMember(groupId: string, user: User, input: { name: string; mobile: string }) {
    await this.membership.requireCreator(groupId, user.id);
    try {
      const member = await this.prisma.tx(async (tx) => {
        const existing = await tx.groupMember.findUnique({ where: { groupId_mobileNumber: { groupId, mobileNumber: input.mobile } } });
        if (existing?.status === 'LEFT') {
          // Re-adding someone who left keeps their history attached to the same member row.
          return tx.groupMember.update({ where: { id: existing.id }, data: { status: 'INVITED', userId: null, leftAt: null, displayName: input.name, joinedAt: null } });
        }
        const m = await tx.groupMember.create({ data: { groupId, displayName: input.name, mobileNumber: input.mobile, status: 'INVITED', createdAt: this.clock.now() } });
        await this.audit.log(tx, { actorUserId: user.id, action: 'MEMBERSHIP_CHANGED', entityType: 'group_member', entityId: m.id, groupId, data: { change: 'added' } });
        return m;
      });
      return { id: member.id, name: member.displayName, status: member.status, mobile: member.mobileNumber };
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw Errors.conflict('DUPLICATE_MEMBER', 'Someone with this number is already in the group.');
      }
      throw e;
    }
  }

  /** Creator removes a member, or a member leaves. History is kept; open balances must be settled first. */
  async removeMember(groupId: string, user: User, memberId: string) {
    const me = await this.membership.requireActive(groupId, user.id);
    const group = await this.prisma.group.findUniqueOrThrow({ where: { id: groupId } });
    const target = await this.prisma.groupMember.findFirst({ where: { id: memberId, groupId, status: { not: 'LEFT' } } });
    if (!target) throw Errors.notFound('Member');
    const isSelf = target.id === me.id;
    if (!isSelf && group.createdById !== user.id) throw Errors.forbidden('NOT_GROUP_ADMIN', 'Only the group creator can remove members.');
    if (target.userId === group.createdById) throw Errors.badRequest('CANNOT_REMOVE_CREATOR', "The group creator can't be removed.");

    const open = await this.prisma.expenseShare.count({
      where: {
        OR: [{ memberId }, { creditorMemberId: memberId }],
        outstandingAmount: { gt: 0 },
        expense: { status: 'ACTIVE' },
      },
    });
    if (open > 0) throw Errors.conflict('OPEN_BALANCES', 'This member still has unsettled amounts in the group. Settle those first.');

    await this.prisma.tx(async (tx) => {
      await tx.groupMember.update({ where: { id: memberId }, data: { status: 'LEFT', leftAt: this.clock.now() } });
      await tx.invitation.updateMany({ where: { memberId, acceptedAt: null, revokedAt: null }, data: { revokedAt: this.clock.now() } });
      await this.audit.log(tx, { actorUserId: user.id, action: 'MEMBERSHIP_CHANGED', entityType: 'group_member', entityId: memberId, groupId, data: { change: isSelf ? 'left' : 'removed' } });
    });
  }
}
