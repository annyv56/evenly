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
import { SmsAllowanceService } from './auth/sms-allowance.ts';
import { OutreachService } from './admin/outreach.service.ts';
import { FIREBASE_KEYS, FirebaseTokenVerifier, remoteFirebaseKeys } from './auth/firebase-token.ts';
import type { JWTVerifyGetKey } from 'jose';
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
import { PushController } from './push/push.controller.ts';
import { AdminController } from './admin/admin.controller.ts';
import { AdminAuthService } from './admin/admin-auth.ts';
import { MetricsService } from './admin/metrics.service.ts';
import { PushService } from './push/push.service.ts';
import { PUSH_TRANSPORT, WebPushTransport, type PushTransport } from './push/push-transport.ts';
import { resolveVapid } from './push/vapid.ts';

/** Infrastructure shared by the HTTP app and the worker process. */
@Global()
@Module({})
export class CoreModule {
  static forRoot(config: AppConfig, clock: Clock = new Clock(), pushTransport?: PushTransport): DynamicModule {
    return {
      module: CoreModule,
      providers: [
        { provide: APP_CONFIG, useValue: config },
        { provide: Clock, useValue: clock },
        { provide: PUSH_TRANSPORT, useFactory: () => pushTransport ?? new WebPushTransport(resolveVapid(config)) },
        PrismaService,
        AuditService,
        NotificationsService,
        PushService,
      ],
      exports: [APP_CONFIG, Clock, PrismaService, AuditService, NotificationsService, PushService],
    };
  }
}

@Module({})
export class AppModule {
  static forRoot(config: AppConfig, clock?: Clock, opts: { pushTransport?: PushTransport; firebaseKeys?: JWTVerifyGetKey } = {}): DynamicModule {
    const { pushTransport } = opts;
    return {
      module: AppModule,
      imports: [
        CoreModule.forRoot(config, clock, pushTransport),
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
        PushController,
        AdminController,
      ],
      providers: [
        {
          provide: RECEIPT_EXTRACTOR,
          useFactory: () =>
            config.AI_PROVIDER === 'anthropic' ? new AnthropicReceiptExtractor(config) : config.AI_PROVIDER === 'gemini' ? new GeminiReceiptExtractor(config) : null,
        },
        ReceiptsService,
        // firebase: Firebase texts the code from the browser, so the server sends nothing.
        { provide: OTP_PROVIDER, useFactory: () => (config.OTP_PROVIDER === 'dev' ? new DevOtpProvider() : new ScreenOtpProvider()) },
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        { provide: APP_GUARD, useClass: AuthGuard },
        { provide: APP_FILTER, useClass: AllExceptionsFilter },
        OtpService,
        SmsAllowanceService,
        OutreachService,
        { provide: FIREBASE_KEYS, useFactory: () => opts.firebaseKeys ?? remoteFirebaseKeys() },
        FirebaseTokenVerifier,
        SessionService,
        MembershipService,
        GroupsService,
        InvitationsService,
        ExpensesService,
        BalancesService,
        PaymentsService,
        AdminAuthService,
        MetricsService,
      ],
    };
  }
}
