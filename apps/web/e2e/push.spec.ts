import { createECDH, randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, devices, expect, test, type BrowserContext, type Page } from '@playwright/test';

const mobile = () => `9${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`;

async function signUp(page: Page, name: string) {
  await page.goto('/login');
  await page.getByLabel('Mobile number').fill(mobile());
  await page.getByRole('button', { name: /send|code|continue/i }).first().click();
  const code = (await page.locator('.font-mono').first().textContent())!.trim();
  await page.locator('input[inputmode="numeric"]').fill(code);
  await page.getByRole('button', { name: /verify/i }).click();
  await page.waitForURL(/onboarding/);
  await page.getByLabel('Your name').fill(name);
  await page.getByRole('button', { name: /continue|save|get started/i }).click();
  await page.waitForURL(/home/);
}

/**
 * Headless browsers can't reach a real push service, so the browser's PushManager is replaced
 * with one that returns a subscription with real-format keys. Everything else is real:
 * permission, service worker, API, database.
 */
async function fakePushService(ctx: BrowserContext) {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  const sub = {
    endpoint: `https://fcm.googleapis.com/fcm/send/e2e-${randomBytes(6).toString('hex')}`,
    p256dh: ecdh.getPublicKey().toString('base64url'),
    auth: randomBytes(16).toString('base64url'),
  };
  await ctx.addInitScript((s) => {
    const make = () => ({
      endpoint: s.endpoint,
      options: { applicationServerKey: null },
      toJSON: () => ({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }),
      unsubscribe: async () => (localStorage.removeItem('e2e-sub'), true),
    });
    PushManager.prototype.subscribe = async function () {
      localStorage.setItem('e2e-sub', '1');
      return make() as unknown as PushSubscription;
    };
    PushManager.prototype.getSubscription = async function () {
      return (localStorage.getItem('e2e-sub') ? make() : null) as unknown as PushSubscription;
    };
  }, sub);
  return sub;
}

test('turn on phone notifications, receive one, and log out cleanly', async ({ baseURL }) => {
  // Private (incognito-style) contexts and the lightweight headless shell always block notifications,
  // so this uses a normal profile in full Chromium.
  const profile = mkdtempSync(join(tmpdir(), 'evenly-push-'));
  const { defaultBrowserType: _browser, ...pixel } = devices['Pixel 7'];
  const ctx = await chromium.launchPersistentContext(profile, { ...pixel, channel: 'chromium', baseURL, permissions: ['notifications'] });
  await fakePushService(ctx);
  const page = ctx.pages()[0] ?? (await ctx.newPage());
  await signUp(page, 'Priya Nair');

  // Prompt on the notifications page.
  await page.goto('/notifications');
  await expect(page.getByText('Get these on your phone')).toBeVisible();

  await page.goto('/profile');
  await page.getByRole('button', { name: 'Turn on notifications' }).click();
  await expect(page.getByText('On for this phone', { exact: true })).toBeVisible();
  const status = await (await page.request.get('/api/v1/push/status')).json();
  expect(status).toMatchObject({ enabled: true, devices: 1 });
  await page.goto('/notifications');
  await expect(page.getByText('Get these on your phone')).toHaveCount(0);

  // The service worker shows what the server pushes (delivered through the browser's own push path).
  const cdp = await ctx.newCDPSession(page);
  const registrationId = new Promise<string>((resolve) =>
    cdp.on('ServiceWorker.workerRegistrationUpdated', (e) => {
      const r = e.registrations.find((x) => x.scopeURL.startsWith(baseURL!) && !x.isDeleted);
      if (r) resolve(r.registrationId);
    }),
  );
  await cdp.send('ServiceWorker.enable');
  await cdp.send('ServiceWorker.deliverPushMessage', {
    origin: new URL(baseURL!).origin,
    registrationId: await registrationId,
    data: JSON.stringify({ title: 'Rahul added “Dinner”', body: 'Your share is ₹400.', link: '//evil.example/x', tag: 't1' }),
  });
  await expect
    .poll(() => ctx.serviceWorkers()[0]!.evaluate(async () => {
          const sw = self as unknown as { registration: ServiceWorkerRegistration };
          return (await sw.registration.getNotifications()).map((n) => ({ title: n.title, body: n.body, link: n.data.link }));
        }))
    .toEqual([{ title: 'Rahul added “Dinner”', body: 'Your share is ₹400.', link: '/notifications' }]); // off-site links are never followed

  // Logging out removes this phone, so the next person to use it doesn't get Priya's notifications.
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('heading', { name: 'Log in or sign up' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('e2e-sub'))).toBeNull();
  await ctx.close();
  rmSync(profile, { recursive: true, force: true });
});

test('iPhone in Safari is told to add Evenly to the home screen first', async ({ browser }) => {
  // iPhone screen and Safari user agent (rendered by Chromium here; the check is on the user agent).
  const { userAgent, viewport, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 15'];
  const ctx = await browser.newContext({ userAgent, viewport, deviceScaleFactor, isMobile, hasTouch });
  const page = await ctx.newPage();
  await signUp(page, 'Kabir Rao');
  await page.goto('/profile');
  await expect(page.getByText('On iPhone, add Evenly to your home screen first:')).toBeVisible();
  await expect(page.getByText('Add to Home Screen')).toBeVisible();
  await ctx.close();
});
