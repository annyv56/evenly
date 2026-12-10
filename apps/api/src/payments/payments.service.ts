import { Injectable } from '@nestjs/common';
import { formatINR, sum } from '@evenly/core';
import type { User } from '../generated/prisma/client.ts';
import { Prisma } from '../generated/prisma/client.ts';
import { AuditService } from '../common/audit.service.ts';
import { Clock } from '../common/clock.ts';
import { Errors } from '../common/errors.ts';
import { dec, money, paise } from '../common/money.ts';
import { PrismaService, type Tx } from '../prisma/prisma.service.ts';
import { MembershipService } from '../groups/membership.service.ts';
import { NotificationsService } from '../notifications/notifications.service.ts';
import { shareStatus } from '../expenses/share-status.ts';

/**
 * Settlement lifecycle per share:  PENDING -> REPORTED -> CONFIRMED | REJECTED(-> PENDING)
 *
 * - Opening a UPI link changes nothing.
 * - "I have paid" creates a REPORTED payment report; the balance does NOT change.
 * - Only the creditor of that share can confirm. Confirmation writes an immutable settlement
 *   row and decrements outstanding_amount in the same transaction, under row locks.
 */
@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly membership: MembershipService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly clock: Clock,
  ) {}

  private async loadShareForDebtor(tx: Tx, shareId: string, userId: string) {
    // Lock the share: concurrent reports/confirmations for it serialise here.
    const [locked] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM expense_shares WHERE id = ${shareId}::uuid FOR UPDATE`;
    if (!locked) throw Errors.notFound('Payment');
    const share = await tx.expenseShare.findUniqueOrThrow({
      where: { id: shareId },
      include: { expense: true, member: true, creditor: true },
    });
    // Only the debtor may report; anyone else gets 404 (the share is private to the two people involved).
    if (share.member.userId !== userId || share.member.status !== 'ACTIVE') throw Errors.notFound('Payment');
    return share;
  }

  /** Debtor: "I have paid" for one share. V1 reports the full outstanding amount. */
  private async reportInTx(tx: Tx, shareId: string, user: User) {
    const share = await this.loadShareForDebtor(tx, shareId, user.id);
    if (share.expense.status !== 'ACTIVE') throw Errors.conflict('EXPENSE_CANCELLED', 'This expense has been cancelled, so there is nothing to pay.');
    if (share.memberId === share.creditorMemberId) throw Errors.badRequest('NOTHING_OWED', 'There is nothing to pay for this share.');
    const outstanding = paise(share.outstandingAmount);
    if (outstanding === 0) throw Errors.conflict('ALREADY_SETTLED', 'This amount has already been settled.');
    const open = await tx.paymentReport.findFirst({ where: { expenseShareId: shareId, status: 'REPORTED' } });
    if (open) throw Errors.conflict('ALREADY_REPORTED', `You've already told ${share.creditor.displayName} about this payment. It's waiting for them to confirm.`);

    const report = await tx.paymentReport.create({
      data: { expenseShareId: shareId, reportedByMemberId: share.memberId, amount: dec(outstanding), reportedAt: this.clock.now() },
    });
    await this.audit.log(tx, {
      actorUserId: user.id,
      action: 'PAYMENT_REPORTED',
      entityType: 'payment_report',
      entityId: report.id,
      groupId: share.expense.groupId,
      data: { shareId, amount: dec(outstanding), creditorMemberId: share.creditorMemberId },
    });
    return { report, share, outstanding };
  }

  private async notifyCreditorOfReports(tx: Tx, reports: { reportId: string; amount: number }[], share: { creditor: { userId: string | null; status: string }; member: { displayName: string }; expense: { groupId: string; title: string } }, count: number) {
    if (!share.creditor.userId || share.creditor.status !== 'ACTIVE') return;
    const total = sum(reports.map((r) => r.amount));
    await this.notifications.notify(tx, {
      userId: share.creditor.userId,
      type: 'PAYMENT_REPORTED',
      title: `${share.member.displayName} says they paid you ${formatINR(total)}`,
      message: count === 1 ? `For “${share.expense.title}”. Please confirm once you've received it.` : `For ${count} expenses. Please confirm once you've received it.`,
      referenceId: reports[0]!.reportId,
      link: `/confirmations`,
      dedupeKey: `payment-reported:${reports.map((r) => r.reportId).sort().join(',')}`.slice(0, 160),
      channels: ['SMS'],
    });
  }

  async report(shareId: string, user: User) {
    try {
      return await this.prisma.tx(async (tx) => {
        const { report, share, outstanding } = await this.reportInTx(tx, shareId, user);
        await this.notifyCreditorOfReports(tx, [{ reportId: report.id, amount: outstanding }], share, 1);
        return { reportId: report.id, status: report.status, amount: money(outstanding) };
      });
    } catch (e) {
      throw this.mapUnique(e);
    }
  }

  /** Debtor: "I have paid <creditor>" for everything currently pending with them in this group. */
  async reportToCreditor(groupId: string, user: User, creditorMemberId: string) {
    const me = await this.membership.requireActive(groupId, user.id);
    try {
      return await this.prisma.tx(async (tx) => {
        const shares = await tx.expenseShare.findMany({
          where: {
            memberId: me.id,
            creditorMemberId,
            outstandingAmount: { gt: 0 },
            expense: { groupId, status: 'ACTIVE' },
            paymentReports: { none: { status: 'REPORTED' } },
          },
          orderBy: { id: 'asc' }, // consistent lock order prevents deadlocks
          select: { id: true },
        });
        if (shares.length === 0) throw Errors.conflict('NOTHING_TO_REPORT', 'There is nothing pending to report for this person.');
        const results = [];
        for (const s of shares) results.push(await this.reportInTx(tx, s.id, user));
        await this.notifyCreditorOfReports(tx, results.map((r) => ({ reportId: r.report.id, amount: r.outstanding })), results[0]!.share, results.length);
        return {
          reports: results.map((r) => ({ reportId: r.report.id, shareId: r.share.id, amount: money(r.outstanding) })),
          total: money(sum(results.map((r) => r.outstanding))),
        };
      });
    } catch (e) {
      throw this.mapUnique(e);
    }
  }

  private mapUnique(e: unknown) {
    // The partial unique index (one open report per share) is the last line of defence against double submits.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      return Errors.conflict('ALREADY_REPORTED', "This payment has already been reported and is waiting for confirmation.");
    }
    return e;
  }

  private async loadReportForCreditor(tx: Tx, reportId: string, userId: string) {
    const [locked] = await tx.$queryRaw<{ expense_share_id: string }[]>`SELECT expense_share_id FROM payment_reports WHERE id = ${reportId}::uuid FOR UPDATE`;
    if (!locked) throw Errors.notFound('Payment');
    await tx.$queryRaw`SELECT id FROM expense_shares WHERE id = ${locked.expense_share_id}::uuid FOR UPDATE`;
    const report = await tx.paymentReport.findUniqueOrThrow({
      where: { id: reportId },
      include: { share: { include: { expense: true, member: true, creditor: true } } },
    });
    const { share } = report;
    if (share.creditor.userId !== userId) {
      // The person who reported can see their report exists, but can never confirm it themselves.
      if (share.member.userId === userId) throw Errors.forbidden('CANNOT_CONFIRM_OWN_PAYMENT', `Only ${share.creditor.displayName} can confirm they received this payment.`);
      throw Errors.notFound('Payment');
    }
    return report;
  }

  /** Creditor: "Confirm received". Idempotent for repeat clicks by the same creditor. */
  async confirm(reportId: string, user: User) {
    return this.prisma.tx(async (tx) => {
      const report = await this.loadReportForCreditor(tx, reportId, user.id);
      const { share } = report;
      if (report.status === 'CONFIRMED') return { reportId, status: 'CONFIRMED' as const, alreadyConfirmed: true };
      if (report.status === 'REJECTED') throw Errors.conflict('ALREADY_REVIEWED', 'You already marked this payment as not received.');
      const amount = paise(report.amount);
      const outstanding = paise(share.outstandingAmount);
      if (amount > outstanding) throw Errors.conflict('AMOUNT_EXCEEDS_OUTSTANDING', 'This payment is more than what is still owed. Please ask them to report it again.');

      const now = this.clock.now();
      await tx.paymentReport.update({ where: { id: reportId }, data: { status: 'CONFIRMED', reviewedByMemberId: share.creditorMemberId, reviewedAt: now } });
      await tx.settlement.create({
        data: { expenseShareId: share.id, paymentReportId: reportId, creditorMemberId: share.creditorMemberId, debtorMemberId: share.memberId, amount: dec(amount), confirmedAt: now },
      });
      await tx.expenseShare.update({ where: { id: share.id }, data: { outstandingAmount: { decrement: dec(amount) } } });
      // Confirmation stops reminders for this share for good.
      await tx.reminderEvent.updateMany({ where: { expenseShareId: share.id, status: 'PENDING' }, data: { status: 'SKIPPED', skipReason: 'payment_confirmed' } });
      await this.audit.log(tx, {
        actorUserId: user.id,
        action: 'PAYMENT_CONFIRMED',
        entityType: 'payment_report',
        entityId: reportId,
        groupId: share.expense.groupId,
        data: { shareId: share.id, amount: dec(amount), debtorMemberId: share.memberId },
      });
      if (share.member.userId) {
        await this.notifications.notify(tx, {
          userId: share.member.userId,
          type: 'PAYMENT_CONFIRMED',
          title: `${share.creditor.displayName} confirmed your payment`,
          message: `${formatINR(amount)} for “${share.expense.title}” is settled. Thank you!`,
          referenceId: reportId,
          link: `/expenses/${share.expenseId}`,
          dedupeKey: `payment-confirmed:${reportId}`,
        });
      }
      return { reportId, status: 'CONFIRMED' as const, alreadyConfirmed: false };
    });
  }

  /** Creditor: "Payment not received". Amount stays outstanding; reminders resume at the next future checkpoint only. */
  async reject(reportId: string, user: User) {
    return this.prisma.tx(async (tx) => {
      const report = await this.loadReportForCreditor(tx, reportId, user.id);
      const { share } = report;
      if (report.status === 'REJECTED') return { reportId, status: 'REJECTED' as const, alreadyRejected: true };
      if (report.status === 'CONFIRMED') throw Errors.conflict('ALREADY_REVIEWED', 'You already confirmed this payment. Confirmed payments are final.');
      const now = this.clock.now();
      await tx.paymentReport.update({ where: { id: reportId }, data: { status: 'REJECTED', reviewedByMemberId: share.creditorMemberId, reviewedAt: now } });
      await tx.expenseShare.update({ where: { id: share.id }, data: { remindersNotBefore: now } });
      await this.audit.log(tx, {
        actorUserId: user.id,
        action: 'PAYMENT_REJECTED',
        entityType: 'payment_report',
        entityId: reportId,
        groupId: share.expense.groupId,
        data: { shareId: share.id, amount: report.amount.toFixed(2) },
      });
      if (share.member.userId) {
        await this.notifications.notify(tx, {
          userId: share.member.userId,
          type: 'PAYMENT_REJECTED',
          title: `${share.creditor.displayName} hasn't received your payment yet`,
          message: `For “${share.expense.title}”. It may still be on its way. Check your payment app, and report it again once it's gone through.`,
          referenceId: reportId,
          link: `/groups/${share.expense.groupId}/balance`,
          dedupeKey: `payment-rejected:${reportId}`,
        });
      }
      return { reportId, status: 'REJECTED' as const, alreadyRejected: false };
    });
  }

  /** Payment reports waiting for the caller to confirm (the payer's confirmation inbox). */
  async awaitingMyConfirmation(user: User) {
    const reports = await this.prisma.paymentReport.findMany({
      where: { status: 'REPORTED', share: { creditor: { userId: user.id }, expense: { status: 'ACTIVE' } } },
      orderBy: { reportedAt: 'asc' },
      include: { share: { include: { expense: { include: { group: { select: { id: true, name: true } } } }, member: { select: { displayName: true } } } } },
    });
    return {
      items: reports.map((r) => ({
        reportId: r.id,
        from: r.share.member.displayName,
        amount: money(paise(r.amount)),
        reportedAt: r.reportedAt.toISOString(),
        expense: { id: r.share.expenseId, title: r.share.expense.title, date: r.share.expense.expenseDate.toISOString() },
        group: r.share.expense.group,
      })),
    };
  }

  async status(shareId: string, user: User) {
    const share = await this.prisma.expenseShare.findUnique({
      where: { id: shareId },
      include: {
        member: true,
        creditor: true,
        expense: { select: { status: true, title: true } },
        paymentReports: { orderBy: { reportedAt: 'desc' }, select: { id: true, status: true, amount: true, reportedAt: true, reviewedAt: true } },
      },
    });
    if (!share || (share.member.userId !== user.id && share.creditor.userId !== user.id)) throw Errors.notFound('Payment');
    const out = paise(share.outstandingAmount);
    return {
      shareId,
      expenseTitle: share.expense.title,
      amount: money(paise(share.shareAmount)),
      outstanding: money(out),
      status: share.expense.status === 'CANCELLED' ? 'CANCELLED' : shareStatus(out, share.paymentReports.some((r) => r.status === 'REPORTED')),
      history: share.paymentReports.map((r) => ({ reportId: r.id, status: r.status, amount: money(paise(r.amount)), reportedAt: r.reportedAt.toISOString(), reviewedAt: r.reviewedAt?.toISOString() ?? null })),
    };
  }
}
