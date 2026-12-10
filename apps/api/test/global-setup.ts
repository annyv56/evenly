import { execSync } from 'node:child_process';

export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://postgres@localhost:5432/evenly_test';

/** Applies migrations to a dedicated test database once per run. */
export default function setup() {
  execSync('npx prisma migrate deploy', { stdio: 'pipe', env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL } });
}
