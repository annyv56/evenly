'use client';
import { api } from './api';

/** Phone notifications via the browser's Web Push. Nothing here sends money data anywhere but the user's own devices. */

export type PushSupport =
  | 'supported'
  /** iPhone/iPad in Safari: push only works after "Add to Home Screen". */
  | 'needs-install'
  | 'unsupported';

export interface PushStatus {
  enabled: boolean;
  publicKey: string | null;
  devices: number;
  thisDevice: boolean;
}

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export function pushSupport(): PushSupport {
  if (typeof window === 'undefined') return 'unsupported';
  if (isIos() && !isStandalone()) return 'needs-install';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  return 'supported';
}

export const permission = (): NotificationPermission => ('Notification' in window ? Notification.permission : 'default');

export function registerServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return Promise.resolve(null);
  return navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => null);
}

async function currentSubscription() {
  const reg = await registerServiceWorker();
  return reg ? reg.pushManager.getSubscription() : null;
}

export async function loadPushStatus(): Promise<PushStatus> {
  const sub = pushSupport() === 'supported' ? await currentSubscription() : null;
  return api.get<PushStatus>(`/push/status${sub ? `?endpoint=${encodeURIComponent(sub.endpoint)}` : ''}`);
}

function keyBytes(base64url: string) {
  const b64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0));
}

/** Must be called from a tap: browsers only show the permission prompt in response to one. */
export async function enablePush(publicKey: string): Promise<'on' | 'denied'> {
  const result = await Notification.requestPermission();
  if (result !== 'granted') return 'denied';
  const reg = await registerServiceWorker();
  if (!reg) throw new Error('Could not start notifications on this device.');
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  // A subscription made with another key (e.g. after the server's key changed) can't be reused.
  const existingKey = sub?.options.applicationServerKey;
  if (sub && existingKey && btoa(String.fromCharCode(...new Uint8Array(existingKey))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') !== publicKey) {
    await sub.unsubscribe();
    sub = null;
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
  const json = sub.toJSON();
  await api.post('/push/subscriptions', { endpoint: json.endpoint, keys: json.keys });
  return 'on';
}

/** Turns notifications off for this device only. Also used on log out, so the next person doesn't get them. */
export async function disablePush() {
  if (pushSupport() !== 'supported') return;
  const sub = await currentSubscription();
  if (!sub) return;
  await api.post('/push/subscriptions/remove', { endpoint: sub.endpoint }).catch(() => undefined);
  await sub.unsubscribe().catch(() => undefined);
}
