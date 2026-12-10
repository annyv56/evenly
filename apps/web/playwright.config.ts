import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against the real stack: Next.js + API + Postgres.
 * Needs a migrated database and an API .env with EXPOSE_DEV_OTP=true (development only),
 * because the tests read the one-time code the dev OTP provider returns.
 * Reuses servers that are already running on :3000 / :4000.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: 0,
  reporter: 'list',
  use: { baseURL: 'http://localhost:3000', ...devices['Pixel 7'], trace: 'off' },
  webServer: [
    { command: 'npm run start -w @evenly/api', cwd: '../..', url: 'http://localhost:4000/api/v1/health', reuseExistingServer: true, timeout: 60_000 },
    { command: 'npm run start', url: 'http://localhost:3000', reuseExistingServer: true, timeout: 120_000 },
  ],
});
