import { Inject, Injectable, Logger } from '@nestjs/common';
import { Clock } from '../common/clock.ts';
import { PrismaService } from '../prisma/prisma.service.ts';
import { PushService } from '../push/push.service.ts';
import { NOTIFICATION_SENDER, TemporaryDeliveryError, type NotificationSender } from './sender.ts';

export const MAX_DELIVERY_ATTEMPTS = 5;
const LOCK_MS = 120_000;

interface Claimed {
  id: string;
  channel: 'SMS' | 'PUSH' | 'EMAIL';
  attempts: number;
  title: string;
  message: string;
  mobile_number: string;
  notification_id: string;
  user_id: string;
  link: string | null;
}

/**
 * Outbox processor. Rows are claimed with FOR UPDATE SKIP LOCKED and a lease (locked_until),
 * so several workers can run safely and a crashed worker's claims are picked up again.
 */
@Injectable()
export class DeliveryService {
  private readonly logger = new Logger(DeliveryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    @Inject(NOTIFICATION_SENDER) private readonly sender: NotificationSender,
    private readonly push: PushService,
  ) {}

  private async deliver(d: Claimed) {
    if (d.channel !== 'PUSH') return this.sender.send({ channel: d.channel, to: d.mobile_number, title: d.title, message: d.message });
    const r = await this.push.sendToUser(d.user_id, { title: d.title, body: d.message, link: d.link, tag: d.notification_id });
    // Retry only when no device got it and at least one failure looked temporary (retrying would otherwise duplicate).
    if (r.delivered === 0 && r.temporaryFailures > 0) throw new TemporaryDeliveryError('Push service unavailable');
  }

  static backoffMs(attempts: number) {
    return Math.min(2 ** attempts * 60_000, 3_600_000);
  }

  async runOnce(batch = 50): Promise<{ sent: number; failed: number; retried: number }> {
    const now = this.clock.now();
    const claimed = await this.prisma.$queryRaw<Claimed[]>`
      UPDATE notification_deliveries d
      SET status = 'SENDING', attempts = d.attempts + 1, locked_until = ${new Date(now.getTime() + LOCK_MS)}
      FROM notifications n, users u
      WHERE d.id IN (
          SELECT id FROM notification_deliveries
          WHERE (status = 'PENDING' AND next_attempt_at <= ${now}) OR (status = 'SENDING' AND locked_until < ${now})
          ORDER BY next_attempt_at
          LIMIT ${batch}
          FOR UPDATE SKIP LOCKED)
        AND n.id = d.notification_id AND u.id = n.user_id
      RETURNING d.id, d.channel, d.attempts, n.title, n.message, u.mobile_number, d.notification_id, n.user_id, n.link`;

    let sent = 0, failed = 0, retried = 0;
    for (const d of claimed) {
      try {
        await this.deliver(d);
        await this.prisma.notificationDelivery.update({ where: { id: d.id }, data: { status: 'SENT', sentAt: this.clock.now(), lockedUntil: null, lastError: null } });
        sent++;
      } catch (e) {
        const error = (e as Error).message.slice(0, 500);
        if (d.attempts >= MAX_DELIVERY_ATTEMPTS) {
          await this.prisma.tx(async (tx) => {
            await tx.notificationDelivery.update({ where: { id: d.id }, data: { status: 'FAILED', lockedUntil: null, lastError: error } });
            // Record the outcome on the reminder too (the in-app copy still exists).
            await tx.reminderEvent.updateMany({ where: { notificationId: d.notification_id, status: 'SENT' }, data: { status: 'FAILED' } });
          });
          this.logger.error(`Delivery ${d.id} failed permanently after ${d.attempts} attempts: ${error}`);
          failed++;
        } else {
          await this.prisma.notificationDelivery.update({
            where: { id: d.id },
            data: { status: 'PENDING', lockedUntil: null, lastError: error, nextAttemptAt: new Date(this.clock.now().getTime() + DeliveryService.backoffMs(d.attempts)) },
          });
          retried++;
        }
      }
    }
    return { sent, failed, retried };
  }
}
