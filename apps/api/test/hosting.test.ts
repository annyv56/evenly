import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config/config.ts';
import { poolConfig } from '../src/prisma/prisma.service.ts';

const PEM = '-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----\n';

describe('database connection settings', () => {
  it('passes the URL through unchanged when no CA certificate is set', () => {
    const url = 'postgresql://u:p@db.example.com:5432/postgres?sslmode=require';
    expect(poolConfig({ DATABASE_URL: url, DATABASE_POOL_SIZE: 5 })).toEqual({ connectionString: url, max: 5 });
  });

  it('verifies against the CA certificate and drops URL ssl params that would override it', () => {
    const cfg = poolConfig({ DATABASE_URL: 'postgresql://u:p@db.example.com:5432/postgres?sslmode=require&application_name=evenly', DATABASE_POOL_SIZE: 5, DATABASE_CA_CERT: PEM });
    expect(cfg.connectionString).toBe('postgresql://u:p@db.example.com:5432/postgres?application_name=evenly');
    expect(cfg.ssl).toEqual({ ca: PEM, rejectUnauthorized: true });
  });

  it('accepts a certificate pasted as one line with literal \\n', () => {
    const cfg = poolConfig({ DATABASE_URL: 'postgresql://u:p@h/db', DATABASE_POOL_SIZE: 1, DATABASE_CA_CERT: PEM.replace(/\n/g, '\\n') });
    expect(cfg.ssl?.ca).toBe(PEM);
  });
});

describe('database connection without a CA certificate', () => {
  it('stays encrypted but skips verification when DATABASE_SSL_NO_VERIFY is set', () => {
    const cfg = poolConfig({ DATABASE_URL: 'postgresql://u:p@h:5432/db?sslmode=require', DATABASE_POOL_SIZE: 5, DATABASE_SSL_NO_VERIFY: true });
    expect(cfg).toEqual({ connectionString: 'postgresql://u:p@h:5432/db', max: 5, ssl: { rejectUnauthorized: false } });
  });

  it('prefers a CA certificate over the no-verify fallback, and treats a blank one as missing', () => {
    expect(poolConfig({ DATABASE_URL: 'postgresql://u:p@h/db', DATABASE_POOL_SIZE: 1, DATABASE_CA_CERT: PEM, DATABASE_SSL_NO_VERIFY: true }).ssl).toEqual({ ca: PEM, rejectUnauthorized: true });
    expect(poolConfig({ DATABASE_URL: 'postgresql://u:p@h/db', DATABASE_POOL_SIZE: 1, DATABASE_CA_CERT: '  ', DATABASE_SSL_NO_VERIFY: true }).ssl).toEqual({ rejectUnauthorized: false });
  });
});

describe('hosting configuration', () => {
  it('loads the Render demo settings in production', () => {
    const c = loadConfig({
      NODE_ENV: 'production', DATABASE_URL: 'postgresql://u:p@h:5432/db?sslmode=require', APP_SECRET: 'x'.repeat(64),
      OTP_PROVIDER: 'screen', NOTIFICATION_PROVIDER: 'inapp', DEMO_MODE: 'true', RUN_WORKER_IN_API: 'true',
      TRUST_PROXY_HOPS: '2', OTP_IP_LIMIT_PER_HOUR: '100', DATABASE_POOL_SIZE: '5', AI_PROVIDER: 'gemini', AI_API_KEY: 'k',
    } as NodeJS.ProcessEnv);
    expect(c).toMatchObject({ RUN_WORKER_IN_API: true, TRUST_PROXY_HOPS: 2, OTP_IP_LIMIT_PER_HOUR: 100, DATABASE_POOL_SIZE: 5, AI_MODEL: 'gemini-3.5-flash' });
  });
});

describe('site address settings', () => {
  it('drops a trailing slash from FRONTEND_BASE_URL so invite links stay valid', () => {
    const cfg = loadConfig({ NODE_ENV: 'test', DATABASE_URL: 'postgresql://u:p@h/db', APP_SECRET: 'x'.repeat(40), FRONTEND_BASE_URL: 'https://evenly-x.vercel.app/ ' } as NodeJS.ProcessEnv);
    expect(cfg.FRONTEND_BASE_URL).toBe('https://evenly-x.vercel.app');
  });
});
