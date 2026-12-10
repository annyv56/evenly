import { Logger } from '@nestjs/common';
import { maskMobile } from '@evenly/core';
import type { DeliveryChannel } from '../generated/prisma/client.ts';

/** External delivery (SMS / push / email). The provider is swappable; the outbox and retries are not. */
export interface NotificationSender {
  send(input: { channel: DeliveryChannel; to: string; title: string; message: string }): Promise<void>;
}
export const NOTIFICATION_SENDER = Symbol('NOTIFICATION_SENDER');

/** Transient failure: retried with backoff. Anything else thrown is also retried, up to the attempt limit. */
export class TemporaryDeliveryError extends Error {}

/** DEVELOPMENT ONLY: logs instead of sending. Refused in production by config validation. */
export class DevNotificationSender implements NotificationSender {
  private readonly logger = new Logger('DevNotificationSender');
  async send(input: { channel: DeliveryChannel; to: string; title: string; message: string }) {
    this.logger.log(`[DEV ${input.channel}] to ${maskMobile(input.to)}: ${input.title}: ${input.message}`);
  }
}
