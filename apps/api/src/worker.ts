import 'reflect-metadata';
import 'dotenv/config';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { loadConfig } from './config/config.ts';
import { WorkerModule } from './worker/worker.module.ts';
import { ReminderService } from './reminders/reminder.service.ts';
import { DeliveryService } from './notifications/delivery.service.ts';

/**
 * Background worker: reminder checkpoints + notification outbox.
 * Runs as its own process (e.g. a separate container/service). Safe to run several instances:
 * all claims go through database constraints and SKIP LOCKED.
 */
async function main() {
  const config = loadConfig();
  const ctx = await NestFactory.createApplicationContext(WorkerModule.forRoot(config), { logger: ['log', 'warn', 'error'] });
  ctx.enableShutdownHooks();
  const logger = new Logger('Worker');
  const reminders = ctx.get(ReminderService);
  const deliveries = ctx.get(DeliveryService);

  let stopping = false;
  const stop = () => {
    stopping = true;
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);

  logger.log(`Worker started (every ${config.WORKER_INTERVAL_MS} ms, reminders at ${config.REMINDER_LOCAL_HOUR}:00 ${config.REMINDER_TIMEZONE})`);
  while (!stopping) {
    const started = Date.now();
    try {
      const r = await reminders.runOnce();
      const d = await deliveries.runOnce();
      if (r.sent || r.skipped || d.sent || d.failed || d.retried) logger.log(`reminders ${JSON.stringify(r)} deliveries ${JSON.stringify(d)}`);
    } catch (e) {
      logger.error(`Tick failed: ${(e as Error).stack}`);
    }
    const wait = Math.max(0, config.WORKER_INTERVAL_MS - (Date.now() - started));
    for (let waited = 0; waited < wait && !stopping; waited += 500) await new Promise((r) => setTimeout(r, Math.min(500, wait - waited)));
  }
  await ctx.close();
  logger.log('Worker stopped');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
