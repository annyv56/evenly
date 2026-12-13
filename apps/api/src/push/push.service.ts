import { Inject, Injectable, Logger } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config.ts';
import { Clock } from '../common/clock.ts';
import { Errors } from '../common/errors.ts';
import { PrismaService } from '../prisma/prisma.service.ts';
import { PUSH_TRANSPORT, PushSendError, type PushTransport } from './push-transport.ts';
import { resolveVapid } from './vapid.ts';

/**
 * Only real browser push services are accepted as endpoints. The server POSTs to whatever endpoint
 * is stored, so allowing any URL would let someone point it at internal addresses.
 */
const PUSH_HOSTS = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'];
const PUSH_HOST_SUFFIXES = ['.push.apple.com', '.notify.windows.com'];
export function isAllowedPushEndpoint(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.port !== '' || url.username || url.password) return false;
  const host = url.hostname.toLowerCase();
  return PUSH_HOSTS.includes(host) || PUSH_HOST_SUFFIXES.some((s) => host.endsWith(s));
}

export const MAX_DEVICES_PER_USER = 10;
/** Reminders and updates go stale; push services drop undelivered messages after this. */
const TTL_SECONDS = 3 * 86_400;

export interface PushMessage {
  title: string;
  body: string;
  /** Path inside the app to open when tapped. */
  link?: string | null;
  /** Same tag replaces an older notification on the device instead of stacking. */
  tag?: string;
}

@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);
  readonly publicKey: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(PUSH_TRANSPORT) private readonly transport: PushTransport,
  ) {
    this.publicKey = resolveVapid(config).publicKey;
  }

  get enabled() {
    return this.config.PUSH_ENABLED;
  }

  settings() {
    return { enabled: this.enabled, publicKey: this.enabled ? this.publicKey : null };
  }

  async subscribe(userId: string, sub: { endpoint: string; keys: { p256dh: string; auth: string } }, userAgent?: string) {
    if (!this.enabled) throw Errors.conflict('PUSH_DISABLED', 'Phone notifications are turned off for this app.');
    if (!isAllowedPushEndpoint(sub.endpoint)) throw Errors.badRequest('PUSH_ENDPOINT_NOT_ALLOWED', "This browser's notification service isn't supported.");
    const now = this.clock.now();
    await this.prisma.tx(async (tx) => {
      // Same device signing in as someone else: it now belongs to the new person only.
      await tx.pushSubscription.upsert({
        where: { endpoint: sub.endpoint },
        create: { userId, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, userAgent: userAgent?.slice(0, 256) ?? null, createdAt: now },
        update: { userId, p256dh: sub.keys.p256dh, auth: sub.keys.auth, userAgent: userAgent?.slice(0, 256) ?? null, createdAt: now },
      });
      const extra = await tx.pushSubscription.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, skip: MAX_DEVICES_PER_USER, select: { id: true } });
      if (extra.length) await tx.pushSubscription.deleteMany({ where: { id: { in: extra.map((e) => e.id) } } });
    });
    return { subscribed: true };
  }

  async unsubscribe(userId: string, endpoint: string) {
    await this.prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
    return { subscribed: false };
  }

  async status(userId: string, endpoint?: string) {
    const devices = await this.prisma.pushSubscription.count({ where: { userId } });
    const thisDevice = endpoint ? (await this.prisma.pushSubscription.count({ where: { userId, endpoint } })) > 0 : false;
    return { ...this.settings(), devices, thisDevice };
  }

  /**
   * Sends to every device the person turned notifications on for.
   * Devices the push service says are gone (404/410) are removed.
   */
  async sendToUser(userId: string, msg: PushMessage): Promise<{ delivered: number; removed: number; temporaryFailures: number; devices: number }> {
    if (!this.enabled) return { delivered: 0, removed: 0, temporaryFailures: 0, devices: 0 };
    const subs = await this.prisma.pushSubscription.findMany({ where: { userId } });
    const link = msg.link && msg.link.startsWith('/') && !msg.link.startsWith('//') ? msg.link : '/notifications';
    const payload = JSON.stringify({ title: msg.title, body: msg.body, link, tag: msg.tag });
    let delivered = 0, removed = 0, temporaryFailures = 0;
    for (const s of subs) {
      try {
        await this.transport.send({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { ttlSeconds: TTL_SECONDS });
        delivered++;
        await this.prisma.pushSubscription.update({ where: { id: s.id }, data: { lastUsedAt: this.clock.now() } }).catch(() => undefined);
      } catch (e) {
        const status = e instanceof PushSendError ? e.statusCode : null;
        if (status === 404 || status === 410) {
          await this.prisma.pushSubscription.deleteMany({ where: { id: s.id } });
          removed++;
        } else if (status !== null && status >= 400 && status < 500 && status !== 429) {
          // Bad keys or a rejected request: retrying the same message won't help. Keep the device; log without content.
          this.logger.warn(`Push to a device failed with ${status}`);
        } else {
          temporaryFailures++;
        }
      }
    }
    return { delivered, removed, temporaryFailures, devices: subs.length };
  }
}
