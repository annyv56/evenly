import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.ts';
import { APP_CONFIG, type AppConfig } from '../config/config.ts';

/**
 * With a CA certificate, TLS options go in the pool config, and the URL's own ssl parameters are
 * removed: node-postgres lets URL parameters override the config object.
 */
export function poolConfig(
  config: Pick<AppConfig, 'DATABASE_URL' | 'DATABASE_POOL_SIZE' | 'DATABASE_CA_CERT'> & { DATABASE_SSL_NO_VERIFY?: boolean },
) {
  // Platforms often store multi-line secrets with literal "\n"; restore real newlines, then tidy whitespace.
  const ca = config.DATABASE_CA_CERT?.replace(/\\n/g, '\n').trim();
  if (!ca && !config.DATABASE_SSL_NO_VERIFY) return { connectionString: config.DATABASE_URL, max: config.DATABASE_POOL_SIZE };
  const url = new URL(config.DATABASE_URL);
  for (const p of ['sslmode', 'sslrootcert', 'sslcert', 'sslkey', 'uselibpqcompat']) url.searchParams.delete(p);
  return {
    connectionString: url.toString(),
    max: config.DATABASE_POOL_SIZE,
    ssl: ca
      ? { ca: ca + '\n', rejectUnauthorized: true }
      : // Encrypted, but the server's identity is not checked (no CA certificate available).
        { rejectUnauthorized: false },
  };
}

export type Tx = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    super({ adapter: new PrismaPg(poolConfig(config)) });
    if (!config.DATABASE_CA_CERT?.replace(/\\n/g, '\n').trim() && config.DATABASE_SSL_NO_VERIFY) {
      new Logger('Database').warn('TLS without certificate verification (DATABASE_SSL_NO_VERIFY). Set DATABASE_CA_CERT to verify the server.');
    }
  }

  /** Financial state changes run in serializable-safe transactions with explicit row locks. */
  tx<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    return this.$transaction(fn, { isolationLevel: 'ReadCommitted', timeout: 15_000 });
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
