import { Global, Module, type DynamicModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { APP_CONFIG, type AppConfig } from './config/config.ts';
import { Clock } from './common/clock.ts';
import { AuditService } from './common/audit.service.ts';
import { AllExceptionsFilter } from './common/http-exception.filter.ts';
import { PrismaService } from './prisma/prisma.service.ts';
import { AuthController } from './auth/auth.controller.ts';
import { AuthGuard } from './auth/auth.guard.ts';
import { DevOtpProvider, ScreenOtpProvider, OTP_PROVIDER } from './auth/otp.provider.ts';
import { OtpService } from './auth/otp.service.ts';
import { SessionService } from './auth/session.service.ts';
import { UsersController } from './users/users.controller.ts';
import { GroupsController } from './groups/groups.controller.ts';
import { GroupsService } from './groups/groups.service.ts';
import { MembershipService } from './groups/membership.service.ts';
import { InvitationsController } from './invitations/invitations.controller.ts';
import { InvitationsService } from './invitations/invitations.service.ts';
import { ExpensesController } from './expenses/expenses.controller.ts';
import { ExpensesService } from './expenses/expenses.service.ts';
import { BalancesService } from './expenses/balances.service.ts';
import { PaymentsController } from './payments/payments.controller.ts';
import { PaymentsService } from './payments/payments.service.ts';
import { NotificationsController } from './notifications/notifications.controller.ts';
import { NotificationsService } from './notifications/notifications.service.ts';
import { HealthController } from './health/health.controller.ts';
import { AnthropicReceiptExtractor, RECEIPT_EXTRACTOR } from './receipts/receipt-extractor.ts';
import { GeminiReceiptExtractor } from './receipts/gemini-receipt-extractor.ts';
import { ReceiptsController } from './receipts/receipts.controller.ts';
import { ReceiptsService } from './receipts/receipts.service.ts';

/** Infrastructure shared by the HTTP app and the worker process. */
@Global()
@Module({})
export class CoreModule {
  static forRoot(config: AppConfig, clock: Clock = new Clock()): DynamicModule {
    return {
      module: CoreModule,
      providers: [
        { provide: APP_CONFIG, useValue: config },
        { provide: Clock, useValue: clock },
        PrismaService,
        AuditService,
        NotificationsService,
      ],
      exports: [APP_CONFIG, Clock, PrismaService, AuditService, NotificationsService],
    };
  }
}

@Module({})
export class AppModule {
  static forRoot(config: AppConfig, clock?: Clock): DynamicModule {
    return {
      module: AppModule,
      imports: [
        CoreModule.forRoot(config, clock),
        // In-memory per-instance limit as a first line; OTP limits are enforced in Postgres.
        ThrottlerModule.forRoot({ throttlers: [{ name: 'default', ttl: 60_000, limit: 120 }], skipIf: () => config.NODE_ENV === 'test' }),
      ],
      controllers: [
        HealthController,
        AuthController,
        UsersController,
        GroupsController,
        InvitationsController,
        ExpensesController,
        PaymentsController,
        NotificationsController,
        ReceiptsController,
      ],
      providers: [
        {
          provide: RECEIPT_EXTRACTOR,
          useFactory: () =>
            config.AI_PROVIDER === 'anthropic' ? new AnthropicReceiptExtractor(config) : config.AI_PROVIDER === 'gemini' ? new GeminiReceiptExtractor(config) : null,
        },
        ReceiptsService,
        { provide: OTP_PROVIDER, useFactory: () => (config.OTP_PROVIDER === 'screen' ? new ScreenOtpProvider() : new DevOtpProvider()) },
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        { provide: APP_GUARD, useClass: AuthGuard },
        { provide: APP_FILTER, useClass: AllExceptionsFilter },
        OtpService,
        SessionService,
        MembershipService,
        GroupsService,
        InvitationsService,
        ExpensesService,
        BalancesService,
        PaymentsService,
      ],
    };
  }
}
