import 'dotenv/config';
import { loadConfig } from './config/config.ts';
import { createApp } from './bootstrap.ts';
import { startWorkerLoop } from './worker/run-worker.ts';

async function main() {
  const config = loadConfig();
  const app = await createApp(config, undefined, { shutdownHooks: !config.RUN_WORKER_IN_API });
  await app.listen(config.PORT);
  console.log(`Evenly API listening on :${config.PORT}`);
  if (config.RUN_WORKER_IN_API) {
    // For hosts without a separate background-worker service. Stops before the app closes.
    const stop = await startWorkerLoop(config);
    // Finish the current worker tick, then close the HTTP server and database connections.
    const shutdown = () => void stop().finally(() => app.close().finally(() => process.exit(0)));
    process.once('SIGTERM', shutdown);
    process.once('SIGINT', shutdown);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
