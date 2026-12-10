import { Inject, Injectable, Logger } from '@nestjs/common';
import { dueCheckpoint, type ReminderDay } from '@evenly/core';
import { APP_CONFIG, type AppConfig } from '../config/config.ts';
import { AuditService } from '../common/audit.service.ts';
import { Clock } from '../common/clock.ts';
import { paise } from '../common/money.ts';
import { PrismaService } from '../prisma/prisma.service.ts';
import { NotificationsService } from '../notifications/notifications.service.ts';
import { reminderCopy } from './reminder-copy.ts';

interface Candidate {
  share_id: string;
  share_created_at: Date;
  reminders_not_before: Date;
  joined_at: Date;
  handled_days: number[];
}

/**
 * Scheduled reminder processing (runs in the worker process, never in a browser).
 *
 * Idempotency: a reminder_event row per (share, day) is inserted with ON CONFLICT DO NOTHING
 * against a unique constraint. Only the inserter proceeds, so overlapping worker runs or
 * multiple worker instances can never send the same checkpoint twice.
 */
@Injectable()
export class ReminderService {
  private readonly logger = new Logger(ReminderService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async runOnce(): Promise<{ sent: number; skipped: number }> {
    const now = this.clock.now();
    // Coarse SQL pre-filter: eligible shares only. Exact checkpoint maths happens in @evenly/core.
    const candidates = await this.prisma.$queryRaw<Candidate[]>`
      SELECT s.id AS share_id, s.created_at AS share_created_at, s.reminders_not_before, d.joined_at,
             COALESCE(ARRAY(SELECT r.reminder_day FROM reminder_events r WHERE r.expense_share_id = s.id), '{}') AS handled_days
      FROM expense_shares s
      JOIN expenses e ON e.id = s.expense_id
      JOIN group_members d ON d.id = s.member_id
      WHERE s.outstanding_amount > 0
        AND s.member_id <> s.creditor_member_id
        AND e.status = 'ACTIVE'
        AND d.status = 'ACTIVE' AND d.user_id IS NOT NULL AND d.joined_at IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM payment_reports p WHERE p.expense_share_id = s.id AND p.status = 'REPORTED')
        AND s.created_at <= ${new Date(now.getTime() - 2 * 86_400_000)}
        AND (SELECT count(*) FROM reminder_events r WHERE r.expense_share_id = s.id) < 3
      ORDER BY s.created_at
      LIMIT 500`;

    let sent = 0;
    let skipped = 0;
    for (const c of candidates) {
      const notBefore = new Date(Math.max(c.reminders_not_before.getTime(), c.joined_at.getTime()));
      const due = dueCheckpoint({
        now,
        shareCreatedAt: c.share_created_at,
        notBefore,
        alreadyHandled: new Set(c.handled_days),
        timeZone: this.config.REMINDER_TIMEZONE,
        localHour: this.config.REMINDER_LOCAL_HOUR,
      });
      if (!due) continue;
      try {
        const outcome = await this.process(c.share_id, due.day, due.dueAt);
        if (outcome === 'SENT') sent++;
        else if (outcome === 'SKIPPED') skipped++;
      } catch (e) {
        this.logger.error(`Reminder for share ${c.share_id} day ${due.day} failed: ${(e as Error).message}`);
      }
    }
    return { sent, skipped };
  }

  private async process(shareId: string, day: ReminderDay, dueAt: Date): Promise<'SENT' | 'SKIPPED' | 'DUPLICATE'> {
    const idempotencyKey = `reminder:${shareId}:${day}`;
    return this.prisma.tx(async (tx) => {
      const inserted = await tx.$queryRaw<{ id: string }[]>`
        INSERT INTO reminder_events (id, expense_share_id, member_id, reminder_day, status, idempotency_key, scheduled_at, created_at, updated_at)
        SELECT gen_random_uuid(), s.id, s.member_id, ${day}, 'PENDING', ${idempotencyKey}, ${dueAt}, now(), now()
        FROM expense_shares s WHERE s.id = ${shareId}::uuid
        ON CONFLICT DO NOTHING
        RETURNING id`;
      const eventId = inserted[0]?.id;
      if (!eventId) return 'DUPLICATE';

      // Revalidate under a row lock immediately before sending: state may have changed since the scan.
      await tx.$queryRaw`SELECT id FROM expense_shares WHERE id = ${shareId}::uuid FOR UPDATE`;
      const share = await tx.expenseShare.findUniqueOrThrow({
        where: { id: shareId },
        include: { expense: true, member: true, creditor: true, paymentReports: { where: { status: 'REPORTED' }, select: { id: true } } },
      });
      const outstanding = paise(share.outstandingAmount);
      const reason =
        outstanding === 0 ? 'settled'
        : share.expense.status !== 'ACTIVE' ? 'expense_cancelled'
        : share.paymentReports.length > 0 ? 'payment_reported'
        : share.member.status !== 'ACTIVE' || !share.member.userId ? 'member_not_active'
        : null;
      if (reason) {
        await tx.reminderEvent.update({ where: { id: eventId }, data: { status: 'SKIPPED', skipReason: reason } });
        return 'SKIPPED';
      }

      const copy = reminderCopy(day, { title: share.expense.title, amount: outstanding, creditorName: share.creditor.displayName });
      const notificationId = await this.notifications.notify(tx, {
        userId: share.member.userId!,
        type: 'REMINDER',
        ...copy,
        referenceId: share.expenseId,
        link: `/groups/${share.expense.groupId}/balance`,
        dedupeKey: idempotencyKey,
        channels: ['SMS'],
      });
      await tx.reminderEvent.update({ where: { id: eventId }, data: { status: 'SENT', sentAt: this.clock.now(), notificationId } });
      await this.audit.log(tx, {
        actorUserId: null,
        action: 'REMINDER_SENT',
        entityType: 'expense_share',
        entityId: shareId,
        groupId: share.expense.groupId,
        data: { day, reminderEventId: eventId },
      });
      return 'SENT';
    });
  }
}
