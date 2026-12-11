import 'reflect-metadata';
import 'dotenv/config';
import { loadConfig } from './config/config.ts';
import { startWorkerLoop } from './worker/run-worker.ts';

/** Standalone background worker process (reminders + notification outbox). */
async function main() {
  const stop = await startWorkerLoop(loadConfig());
  const shutdown = () => void stop().then(() => process.exit(0));
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
