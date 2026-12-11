import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { AppConfig } from '../config/config.ts';
import { DeliveryService } from '../notifications/delivery.service.ts';
import { ReminderService } from '../reminders/reminder.service.ts';
import { WorkerModule } from './worker.module.ts';

/**
 * Reminder checkpoints + notification outbox, on a fixed interval. Used by the standalone worker
 * process, or inside the API when RUN_WORKER_IN_API=true. Safe to run in several processes at once:
 * all claims go through database constraints and SKIP LOCKED.
 * Returns a function that stops the loop after the current tick and closes its resources.
 */
export async function startWorkerLoop(config: AppConfig): Promise<() => Promise<void>> {
  const ctx = await NestFactory.createApplicationContext(WorkerModule.forRoot(config), { logger: ['log', 'warn', 'error'] });
  const logger = new Logger('Worker');
  const reminders = ctx.get(ReminderService);
  const deliveries = ctx.get(DeliveryService);
  let stopping = false;

  logger.log(`Worker started (every ${config.WORKER_INTERVAL_MS} ms, reminders at ${config.REMINDER_LOCAL_HOUR}:00 ${config.REMINDER_TIMEZONE})`);
  const loop = (async () => {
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
  })();

  return async () => {
    stopping = true;
    await loop;
    await ctx.close();
    logger.log('Worker stopped');
  };
}
