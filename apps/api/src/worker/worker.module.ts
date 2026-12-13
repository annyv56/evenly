import { Module, type DynamicModule } from '@nestjs/common';
import type { AppConfig } from '../config/config.ts';
import type { Clock } from '../common/clock.ts';
import { CoreModule } from '../app.module.ts';
import { ReminderService } from '../reminders/reminder.service.ts';
import { DeliveryService } from '../notifications/delivery.service.ts';
import { DevNotificationSender, NOTIFICATION_SENDER, type NotificationSender } from '../notifications/sender.ts';
import type { PushTransport } from '../push/push-transport.ts';

@Module({})
export class WorkerModule {
  static forRoot(config: AppConfig, opts: { clock?: Clock; sender?: NotificationSender; pushTransport?: PushTransport } = {}): DynamicModule {
    return {
      module: WorkerModule,
      imports: [CoreModule.forRoot(config, opts.clock, opts.pushTransport)],
      providers: [
        { provide: NOTIFICATION_SENDER, useValue: opts.sender ?? new DevNotificationSender() },
        ReminderService,
        DeliveryService,
      ],
      exports: [ReminderService, DeliveryService],
    };
  }
}
