import { createECDH, hkdfSync } from 'node:crypto';
import type { AppConfig } from '../config/config.ts';

export interface VapidKeys {
  publicKey: string;
  privateKey: string;
  subject: string;
}

const b64url = (b: Buffer) => b.toString('base64url');

/**
 * Derives a stable P-256 key pair from APP_SECRET, so a deployment gets push notifications
 * without anyone generating or pasting extra keys. The derivation is one-way: the public key
 * reveals nothing about APP_SECRET.
 */
export function deriveVapidKeys(secret: string): { publicKey: string; privateKey: string } {
  for (let i = 0; i < 16; i++) {
    const d = Buffer.from(hkdfSync('sha256', secret, 'evenly-web-push', `vapid-p256-v1:${i}`, 32));
    const ecdh = createECDH('prime256v1');
    try {
      ecdh.setPrivateKey(d); // throws for the (astronomically rare) value outside the curve order
      return { publicKey: b64url(ecdh.getPublicKey()), privateKey: b64url(d) };
    } catch {
      continue;
    }
  }
  throw new Error('Could not derive push keys');
}

export function resolveVapid(config: Pick<AppConfig, 'APP_SECRET' | 'FRONTEND_BASE_URL' | 'VAPID_PUBLIC_KEY' | 'VAPID_PRIVATE_KEY' | 'VAPID_SUBJECT'>): VapidKeys {
  const keys =
    config.VAPID_PUBLIC_KEY && config.VAPID_PRIVATE_KEY
      ? { publicKey: config.VAPID_PUBLIC_KEY, privateKey: config.VAPID_PRIVATE_KEY }
      : deriveVapidKeys(config.APP_SECRET);
  // Push services want a way to reach the operator: an https page or a mailto: address.
  const subject =
    config.VAPID_SUBJECT ?? (config.FRONTEND_BASE_URL.startsWith('https://') ? config.FRONTEND_BASE_URL : 'mailto:push@evenly.invalid');
  return { ...keys, subject };
}
