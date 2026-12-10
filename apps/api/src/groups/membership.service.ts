import { Injectable } from '@nestjs/common';
import type { GroupMember, User } from '../generated/prisma/client.ts';
import { Clock } from '../common/clock.ts';
import { Errors } from '../common/errors.ts';
import { PrismaService } from '../prisma/prisma.service.ts';

/** Central authorisation for group-scoped resources. */
@Injectable()
export class MembershipService {
  constructor(private readonly prisma: PrismaService, private readonly clock: Clock) {}

  /**
   * The caller's active membership in a group. Non-members get 404 (not 403),
   * so group ids can't be probed.
   */
  async requireActive(groupId: string, userId: string): Promise<GroupMember> {
    const member = await this.prisma.groupMember.findFirst({ where: { groupId, userId, status: 'ACTIVE' } });
    if (!member) throw Errors.notFound('Group');
    return member;
  }

  async requireCreator(groupId: string, userId: string): Promise<GroupMember> {
    const member = await this.requireActive(groupId, userId);
    const group = await this.prisma.group.findUniqueOrThrow({ where: { id: groupId } });
    if (group.createdById !== userId) throw Errors.forbidden('NOT_GROUP_ADMIN', 'Only the group creator can do this.');
    return member;
  }

  /**
   * A verified phone number proves the person is the intended invitee, so invited
   * memberships for this number are claimed on login (and accepted invitations recorded).
   */
  async claimPendingForUser(user: User) {
    const now = this.clock.now();
    const pending = await this.prisma.groupMember.findMany({ where: { mobileNumber: user.mobileNumber, status: 'INVITED', userId: null } });
    for (const m of pending) {
      await this.prisma.tx(async (tx) => {
        const claimed = await tx.groupMember.updateMany({
          where: { id: m.id, status: 'INVITED', userId: null },
          data: {
            userId: user.id,
            status: 'ACTIVE',
            joinedAt: now,
            membershipType: user.accountType === 'REGISTERED' ? 'REGISTERED' : 'GUEST',
            ...(user.name ? { displayName: user.name } : {}),
          },
        });
        if (claimed.count === 0) return;
        await tx.invitation.updateMany({ where: { memberId: m.id, acceptedAt: null, revokedAt: null }, data: { acceptedAt: now } });
        await tx.auditLog.create({
          data: { actorUserId: user.id, action: 'MEMBERSHIP_CHANGED', entityType: 'group_member', entityId: m.id, groupId: m.groupId, data: { change: 'claimed_on_login' } },
        });
      });
    }
  }
}
