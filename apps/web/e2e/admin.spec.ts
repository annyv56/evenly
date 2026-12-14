import { expect, test } from '@playwright/test';

// Needs ADMIN_PASSWORD in the API's .env (local development value).
const PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? 'local-admin-password';

test('admin signs in, sees the scoreboard, and can mark a test account', async ({ page }) => {
  await page.goto('/admin');
  await page.waitForURL(/\/admin\/login/);
  await page.getByLabel('Admin password').fill('wrong-password-123');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('That password is not right.')).toBeVisible();

  await page.getByLabel('Admin password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((u) => u.pathname === '/admin');
  await expect(page.getByText('Users onboarded')).toBeVisible();
  await expect(page.getByText('Settled within 7 days', { exact: true })).toBeVisible();
  await expect(page.getByText('Guardrails (is it making things worse?)')).toBeVisible();

  await page.getByRole('tab', { name: 'Groups' }).click();
  await expect(page.getByRole('link', { name: /CSV for Google Sheets/ })).toBeVisible();

  await page.getByRole('tab', { name: 'Accounts' }).click();
  const box = page.getByRole('checkbox').first();
  await expect(box).toBeVisible();
  const before = await box.isChecked();
  await box.click();
  await expect(box).toBeChecked({ checked: !before });
  await box.click(); // put it back
  await expect(box).toBeChecked({ checked: before });

  await page.getByRole('tab', { name: 'Sign-in texts' }).click();
  await expect(page.getByText('Sign-in texts today')).toBeVisible();
  await page.getByRole('button', { name: '+5 today' }).click();
  await expect(page.getByText(/\+ 5 extra allowed for today/)).toBeVisible();
  await page.getByRole('button', { name: /^Back to \d+$/ }).click(); // put it back
  await expect(page.getByText(/extra allowed for today/)).toHaveCount(0);

  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL(/\/admin\/login/);
  await page.goto('/admin');
  await page.waitForURL(/\/admin\/login/);
});
