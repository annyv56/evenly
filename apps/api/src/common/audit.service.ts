import { Injectable } from '@nestjs/common';
import { Clock } from './clock.ts';
import type { Tx } from '../prisma/prisma.service.ts';

export type AuditAction =
  | 'EXPENSE_CREATED'
  | 'EXPENSE_EDITED'
  | 'EXPENSE_CANCELLED'
  | 'INVITATION_CREATED'
  | 'INVITATION_REVOKED'
  | 'INVITATION_ACCEPTED'
  | 'PAYMENT_REPORTED'
  | 'PAYMENT_CONFIRMED'
  | 'PAYMENT_REJECTED'
  | 'REMINDER_SENT'
  | 'MEMBERSHIP_CHANGED'
  | 'GROUP_CREATED'
  | 'GROUP_UPDATED'
  | 'RECEIPT_EXTRACTED'
  | 'ADMIN_LOGIN_SUCCEEDED'
  | 'ADMIN_LOGIN_FAILED'
  | 'METRICS_EXCLUSION_CHANGED'
  | 'SMS_ALLOWANCE_CHANGED';

/** Append-only audit trail (UPDATE/DELETE are blocked by a DB trigger). Always written inside the business transaction. */
@Injectable()
export class AuditService {
  constructor(private readonly clock: Clock) {}

  async log(
    tx: Tx,
    entry: { actorUserId: string | null; action: AuditAction; entityType: string; entityId: string; groupId?: string | null; data?: Record<string, unknown> },
  ) {
    await tx.auditLog.create({
      data: {
        actorUserId: entry.actorUserId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        groupId: entry.groupId ?? null,
        data: (entry.data ?? {}) as object,
        createdAt: this.clock.now(),
      },
    });
  }
}
