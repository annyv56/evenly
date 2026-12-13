import webpush from 'web-push';
import type { VapidKeys } from './vapid.ts';

export interface PushTarget {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/** Thrown with the push service's HTTP status (404/410 = the device unsubscribed). */
export class PushSendError extends Error {
  constructor(message: string, readonly statusCode: number | null) {
    super(message);
  }
}

/** Sends one encrypted message to one device. Swappable so tests never touch real push services. */
export interface PushTransport {
  send(target: PushTarget, payload: string, opts: { ttlSeconds: number; topic?: string }): Promise<void>;
}
export const PUSH_TRANSPORT = Symbol('PUSH_TRANSPORT');

export class WebPushTransport implements PushTransport {
  constructor(private readonly vapid: VapidKeys) {}

  async send(target: PushTarget, payload: string, opts: { ttlSeconds: number; topic?: string }) {
    try {
      await webpush.sendNotification(target, payload, {
        vapidDetails: this.vapid,
        TTL: opts.ttlSeconds,
        urgency: 'normal',
        topic: opts.topic,
        timeout: 15_000,
      });
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode ?? null;
      throw new PushSendError(`Push service answered ${status ?? 'with a network error'}`, status);
    }
  }
}
