import { Injectable } from '@nestjs/common';
import type { Tx } from '../prisma/prisma.service.ts';
import type { DeliveryChannel } from '../generated/prisma/client.ts';

export type NotificationType =
  | 'EXPENSE_ADDED'
  | 'EXPENSE_UPDATED'
  | 'EXPENSE_CANCELLED'
  | 'INVITATION_ACCEPTED'
  | 'PAYMENT_REPORTED'
  | 'PAYMENT_CONFIRMED'
  | 'PAYMENT_REJECTED'
  | 'REMINDER';

export interface NotifyInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  referenceId?: string;
  link?: string;
  /** Same key => created at most once (idempotent retries, duplicate worker runs). */
  dedupeKey: string;
  /** External channels to deliver through the outbox, in addition to in-app. */
  channels?: DeliveryChannel[];
}

/**
 * Notifications are always private to one user. They're written inside the caller's
 * transaction (outbox pattern): if the business change rolls back, so does the notification.
 */
@Injectable()
export class NotificationsService {
  /** Returns the notification id, or null if one with this dedupe key already existed. */
  async notify(tx: Tx, n: NotifyInput): Promise<string | null> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      INSERT INTO notifications (id, user_id, type, title, message, reference_id, link, dedupe_key, created_at)
      VALUES (gen_random_uuid(), ${n.userId}::uuid, ${n.type}, ${n.title}, ${n.message}, ${n.referenceId ?? null}::uuid, ${n.link ?? null}, ${n.dedupeKey}, now())
      ON CONFLICT (dedupe_key) DO NOTHING
      RETURNING id`;
    const id = rows[0]?.id ?? null;
    if (id && n.channels?.length) {
      await tx.notificationDelivery.createMany({
        data: n.channels.map((channel) => ({ notificationId: id, channel })),
        skipDuplicates: true,
      });
    }
    return id;
  }
}
