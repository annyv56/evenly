import { expect, test, type Browser, type Page } from '@playwright/test';

// Fresh numbers each run, so the test never collides with existing data.
const mobile = () => `9${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`;

async function verifyOtp(page: Page, number: string, submit: RegExp | string) {
  await page.getByLabel('Mobile number').fill(number);
  await page.getByRole('button', { name: /send|code|continue/i }).first().click();
  // Development-only: the dev OTP provider shows the code instead of sending an SMS.
  const code = (await page.locator('.font-mono').first().textContent())!.trim();
  await page.locator('input[inputmode="numeric"]').fill(code);
  await page.getByRole('button', { name: submit }).click();
}

const newPage = async (browser: Browser) => (await browser.newContext()).newPage();

test('create group → invite → guest verifies → expense → report payment → creditor confirms', async ({ browser }) => {
  const rahulNo = mobile();
  const amanNo = mobile();

  // Rahul signs up and creates a group with Aman.
  const rahul = await newPage(browser);
  await rahul.goto('/login');
  await verifyOtp(rahul, rahulNo, /verify/i);
  await rahul.waitForURL(/onboarding/);
  await rahul.getByLabel('Your name').fill('Rahul Sharma');
  await rahul.getByLabel(/UPI ID/).fill('rahul@okaxis');
  await rahul.getByRole('button', { name: /continue|save|get started/i }).click();
  await rahul.waitForURL(/home/);

  await rahul.goto('/groups/new');
  await rahul.getByLabel('Group name').fill('Goa trip');
  await rahul.getByLabel('Name', { exact: true }).fill('Aman Gupta');
  await rahul.getByLabel('Mobile number').fill(amanNo);
  await rahul.getByRole('button', { name: 'Create group' }).click();
  await rahul.waitForURL(/\/invite/);
  const groupId = rahul.url().match(/groups\/([^/?]+)/)![1];
  await rahul.getByRole('button', { name: 'Get link' }).first().click();
  const inviteUrl = (await rahul.locator('text=/\\/invite\\//').first().textContent())!.match(/\/invite\/\S+/)![0];

  // An expense of ₹1,500.50 split equally: Aman owes ₹750.25 (exact paise, no rounding drift).
  await rahul.goto(`/groups/${groupId}/expenses/new`);
  await rahul.getByLabel('What was it for?').fill('Beach shack dinner');
  await rahul.getByLabel('Amount').fill('1500.50');
  await rahul.getByRole('button', { name: 'Save expense' }).click();
  await rahul.waitForURL(/\/expenses\/[^/]+$/);
  await expect(rahul.getByText('owes you')).toBeVisible();

  // Aman opens the invite: no amounts before verification, and the wrong number is refused.
  const aman = await newPage(browser);
  await aman.goto(inviteUrl);
  await expect(aman.getByRole('button', { name: 'Continue securely' })).toBeVisible();
  expect(await aman.locator('body').innerText()).not.toContain('₹');
  await aman.getByRole('button', { name: 'Continue securely' }).click();
  await aman.getByLabel('Mobile number').fill(mobile());
  await aman.getByRole('button', { name: /send|code|continue/i }).first().click();
  await expect(aman.getByRole('alert').first()).toContainText(/different number/i);

  await aman.reload();
  await aman.getByRole('button', { name: 'Continue securely' }).click();
  await verifyOtp(aman, amanNo, 'Verify and join');
  await aman.waitForURL(/\/balance/);
  await expect(aman.getByText('₹750.25').first()).toBeVisible();

  // Paying opens UPI with the exact amount. Aman first pays part of it.
  await aman.getByRole('button', { name: /^Pay / }).click();
  await expect(aman.locator('a[href^="upi://pay"]')).toHaveAttribute('href', /pa=rahul%40okaxis.*am=750\.25.*cu=INR/);
  await aman.getByRole('button', { name: 'Pay a different amount' }).click();
  await aman.getByLabel("Amount you're paying").fill('800');
  await expect(aman.getByText('You only owe ₹750.25')).toBeVisible();
  await expect(aman.getByRole('button', { name: /I have paid/ })).toBeDisabled();
  await aman.getByLabel("Amount you're paying").fill('250.25');
  await expect(aman.locator('a[href^="upi://pay"]')).toHaveAttribute('href', /am=250\.25/);
  await aman.getByRole('button', { name: 'I have paid ₹250.25' }).click();
  await expect(aman.getByText(/remaining ₹500 stays owed/)).toBeVisible();
  await aman.getByRole('button', { name: 'Yes, I paid' }).click();
  await expect(aman.getByText('Waiting for Rahul to confirm your payment')).toBeVisible();
  const owed = await aman.request.get(`/api/v1/groups/${groupId}/my-balance`);
  expect(owed.ok()).toBe(true);
  expect((await owed.json()).totals.youOwe.amount).toBe('750.25'); // still owed while awaiting confirmation

  // Only Rahul (the creditor) can confirm; the rest stays owed.
  await rahul.goto('/confirmations');
  await expect(rahul.getByText(/says they paid you ₹250\.25/)).toBeVisible();
  await rahul.getByRole('button', { name: 'Confirm received' }).click();
  await expect(rahul.getByText('Nothing to confirm')).toBeVisible();

  await aman.goto(`/groups/${groupId}/balance`);
  await aman.getByRole('button', { name: 'Pay Rahul ₹500' }).click();
  await expect(aman.locator('a[href^="upi://pay"]')).toHaveAttribute('href', /am=500\.00/);
  await aman.getByRole('button', { name: /I have paid/ }).click();
  await aman.getByRole('button', { name: 'Yes, I paid' }).click();
  await rahul.goto('/confirmations');
  await expect(rahul.getByText(/says they paid you ₹500/)).toBeVisible();
  await rahul.getByRole('button', { name: 'Confirm received' }).click();
  await expect(rahul.getByText('Nothing to confirm')).toBeVisible();

  await aman.goto(`/groups/${groupId}/balance`);
  await expect(aman.getByText("You don't owe anyone here")).toBeVisible();
});
