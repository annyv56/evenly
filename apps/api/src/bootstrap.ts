import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module.ts';
import type { AppConfig } from './config/config.ts';
import type { Clock } from './common/clock.ts';
import type { PushTransport } from './push/push-transport.ts';
import type { JWTVerifyGetKey } from 'jose';

/** Shared by main.ts and the integration tests so both run the exact same app. */
export async function createApp(config: AppConfig, clock?: Clock, opts: { shutdownHooks?: boolean; pushTransport?: PushTransport; firebaseKeys?: JWTVerifyGetKey } = {}) {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.forRoot(config, clock, { pushTransport: opts.pushTransport, firebaseKeys: opts.firebaseKeys }), {
    logger: config.NODE_ENV === 'test' ? ['error'] : ['log', 'warn', 'error'],
  });
  app.set('trust proxy', config.TRUST_PROXY_HOPS);
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({ origin: config.CORS_ORIGINS.split(',').map((s) => s.trim().replace(/\/+$/, '')), credentials: true });
  app.setGlobalPrefix('api/v1');
  // main.ts turns this off when it coordinates shutdown itself (API + in-process worker).
  if (opts.shutdownHooks !== false) app.enableShutdownHooks();
  return app;
}
