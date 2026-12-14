import { Inject, Injectable } from '@nestjs/common';
import { maskMobile } from '@evenly/core';
import type { User } from '../generated/prisma/client.ts';
import { APP_CONFIG, type AppConfig } from '../config/config.ts';
import { AuditService } from '../common/audit.service.ts';
import { Clock } from '../common/clock.ts';
import { randomToken, sha256 } from '../common/crypto.ts';
import { Errors } from '../common/errors.ts';
import { PrismaService } from '../prisma/prisma.service.ts';
import { OtpService } from '../auth/otp.service.ts';
import { MembershipService } from '../groups/membership.service.ts';
import { NotificationsService } from '../notifications/notifications.service.ts';

type InvitationState = 'VALID' | 'EXPIRED' | 'REVOKED' | 'ACCEPTED';

@Injectable()
export class InvitationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly membership: MembershipService,
    private readonly otp: OtpService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly clock: Clock,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /**
   * Creates (or regenerates) the individual invitation for one invited member.
   * Any earlier unaccepted link for that member is revoked. The raw token is returned once and never stored.
   */
  async create(groupId: string, user: User, memberId: string) {
    await this.membership.requireCreator(groupId, user.id);
    const member = await this.prisma.groupMember.findFirst({ where: { id: memberId, groupId } });
    if (!member) throw Errors.notFound('Member');
    if (member.status !== 'INVITED') throw Errors.conflict('ALREADY_JOINED', `${member.displayName} has already joined this group.`);

    const token = randomToken();
    const now = this.clock.now();
    const invitation = await this.prisma.tx(async (tx) => {
      await tx.invitation.updateMany({ where: { memberId, acceptedAt: null, revokedAt: null }, data: { revokedAt: now } });
      const inv = await tx.invitation.create({
        data: {
          groupId,
          memberId,
          tokenHash: sha256(token),
          createdById: user.id,
          expiresAt: new Date(now.getTime() + this.config.INVITATION_TTL_DAYS * 86_400_000),
          createdAt: now,
        },
      });
      await this.audit.log(tx, { actorUserId: user.id, action: 'INVITATION_CREATED', entityType: 'invitation', entityId: inv.id, groupId, data: { memberId } });
      return inv;
    });
    const group = await this.prisma.group.findUniqueOrThrow({ where: { id: groupId } });
    const url = `${this.config.FRONTEND_BASE_URL}/invite/${token}`;
    return {
      invitationId: invitation.id,
      memberId,
      url,
      expiresAt: invitation.expiresAt.toISOString(),
      // Prefilled message for the device share sheet / WhatsApp. Never contains amounts.
      shareText: `Hi ${member.displayName.split(' ')[0]}, I've added you to "${group.name}" on Evenly so we can keep track of shared expenses. Join here: ${url}`,
    };
  }

  async revoke(invitationId: string, user: User) {
    const inv = await this.prisma.invitation.findUnique({ where: { id: invitationId } });
    if (!inv) throw Errors.notFound('Invitation');
    await this.membership.requireCreator(inv.groupId, user.id);
    if (inv.acceptedAt) throw Errors.conflict('INVITATION_ALREADY_ACCEPTED', 'This invitation has already been accepted.');
    await this.prisma.tx(async (tx) => {
      await tx.invitation.update({ where: { id: invitationId }, data: { revokedAt: inv.revokedAt ?? this.clock.now() } });
      await this.audit.log(tx, { actorUserId: user.id, action: 'INVITATION_REVOKED', entityType: 'invitation', entityId: invitationId, groupId: inv.groupId });
    });
  }

  private async load(token: string) {
    if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) throw Errors.notFound('Invitation');
    const inv = await this.prisma.invitation.findUnique({
      where: { tokenHash: sha256(token) },
      include: { group: true, member: { include: { user: true } } },
    });
    if (!inv) throw Errors.notFound('Invitation');
    const inviter = await this.prisma.user.findUniqueOrThrow({ where: { id: inv.createdById } });
    const state: InvitationState = inv.acceptedAt ? 'ACCEPTED' : inv.revokedAt ? 'REVOKED' : inv.expiresAt <= this.clock.now() ? 'EXPIRED' : 'VALID';
    return { inv, inviter, state };
  }

  private assertUsable(state: InvitationState, inviterName: string) {
    if (state === 'EXPIRED') throw Errors.gone('INVITATION_EXPIRED', `This invitation has expired. Ask ${inviterName} to send you a new one.`);
    if (state === 'REVOKED') throw Errors.gone('INVITATION_REVOKED', `This invitation is no longer active. Ask ${inviterName} for a new link.`);
  }

  /** Public. Never returns amounts or any personal financial information. */
  async preview(token: string) {
    const { inv, inviter, state } = await this.load(token);
    const inviterName = inviter.name ?? 'A friend';
    if (state === 'EXPIRED' || state === 'REVOKED') return { state, inviterName };
    // For the drop-off funnel: the first time the link is opened (nothing about the visitor is kept).
    if (!inv.firstOpenedAt) await this.prisma.invitation.updateMany({ where: { id: inv.id, firstOpenedAt: null }, data: { firstOpenedAt: this.clock.now() } });
    return {
      state,
      groupName: inv.group.name,
      inviterName,
      inviteeFirstName: inv.member.displayName.split(' ')[0],
      // Last 4 digits only, so the right person recognises the number it was meant for.
      intendedMobileHint: maskMobile(inv.member.mobileNumber),
    };
  }

  /** Step 1: the invitee proves which number they hold. It must be the number the inviter entered. */
  async verify(token: string, mobile: string, ip?: string) {
    const { inv, inviter, state } = await this.load(token);
    this.assertUsable(state, inviter.name ?? 'the person who invited you');
    if (state === 'ACCEPTED' && inv.member.user?.mobileNumber !== mobile) {
      throw Errors.conflict('INVITATION_ALREADY_ACCEPTED', 'This invitation has already been used.');
    }
    if (inv.member.mobileNumber !== mobile) {
      throw Errors.forbidden('PHONE_MISMATCH', `This invitation was sent to a different number. Ask ${inviter.name ?? 'the person who invited you'} to invite your number instead.`);
    }
    return this.otp.issue({ mobile, purpose: 'INVITATION', invitationId: inv.id, ip });
  }

  /** Step 2: OTP to the intended number, then the membership is bound to this verified identity. */
  async accept(token: string, mobile: string, proof: { code?: string; firebaseIdToken?: string }) {
    const { inv, inviter, state } = await this.load(token);
    this.assertUsable(state, inviter.name ?? 'the person who invited you');
    if (inv.member.mobileNumber !== mobile) throw Errors.forbidden('PHONE_MISMATCH', 'This invitation was sent to a different number.');
    await this.otp.verify({ mobile, ...proof, purpose: 'INVITATION', invitationId: inv.id });

    const now = this.clock.now();
    const user = await this.prisma.tx(async (tx) => {
      const u = await tx.user.upsert({
        where: { mobileNumber: mobile },
        update: { mobileVerifiedAt: now },
        create: { mobileNumber: mobile, mobileVerifiedAt: now, accountType: 'GUEST' },
      });
      // Lock the membership row so two concurrent accepts can't both bind it.
      const [member] = await tx.$queryRaw<{ id: string; user_id: string | null; status: string }[]>`
        SELECT id, user_id, status FROM group_members WHERE id = ${inv.memberId}::uuid FOR UPDATE`;
      if (!member) throw Errors.notFound('Invitation');
      if (member.user_id && member.user_id !== u.id) throw Errors.conflict('INVITATION_ALREADY_ACCEPTED', 'This invitation has already been used.');
      if (member.status === 'LEFT') throw Errors.gone('INVITATION_REVOKED', 'This invitation is no longer active.');

      if (member.status === 'INVITED') {
        await tx.groupMember.update({
          where: { id: inv.memberId },
          data: {
            userId: u.id,
            status: 'ACTIVE',
            joinedAt: now,
            membershipType: u.accountType === 'REGISTERED' ? 'REGISTERED' : 'GUEST',
            ...(u.name ? { displayName: u.name } : {}),
          },
        });
        await tx.invitation.update({ where: { id: inv.id }, data: { acceptedAt: now } });
        await this.audit.log(tx, { actorUserId: u.id, action: 'INVITATION_ACCEPTED', entityType: 'invitation', entityId: inv.id, groupId: inv.groupId, data: { memberId: inv.memberId } });
        await this.notifications.notify(tx, {
          userId: inv.createdById,
          type: 'INVITATION_ACCEPTED',
          title: `${inv.member.displayName} joined ${inv.group.name}`,
          message: `${inv.member.displayName} accepted your invitation.`,
          referenceId: inv.groupId,
          link: `/groups/${inv.groupId}`,
          dedupeKey: `invitation-accepted:${inv.id}`,
        });
      }
      return u;
    });
    await this.membership.claimPendingForUser(user);
    return { user, groupId: inv.groupId };
  }
}
