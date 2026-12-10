import { z } from 'zod';

const bool = z
  .enum(['true', 'false', '1', '0'])
  .optional()
  .transform((v) => v === 'true' || v === '1');

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().default(4000),
    DATABASE_URL: z.string().url(),
    /** Used to HMAC OTP codes and invitation tokens. Must be long and random in production. */
    APP_SECRET: z.string().min(32),
    FRONTEND_BASE_URL: z.string().url().default('http://localhost:3000'),
    CORS_ORIGINS: z.string().default('http://localhost:3000'),
    SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
    INVITATION_TTL_DAYS: z.coerce.number().int().min(1).max(60).default(14),
    OTP_PROVIDER: z.enum(['dev']).default('dev'),
    /** Dev only: return the OTP in the API response so local/e2e flows work without SMS. */
    EXPOSE_DEV_OTP: bool,
    NOTIFICATION_PROVIDER: z.enum(['dev']).default('dev'),
    REMINDER_TIMEZONE: z.string().default('Asia/Kolkata'),
    REMINDER_LOCAL_HOUR: z.coerce.number().int().min(0).max(23).default(10),
    WORKER_INTERVAL_MS: z.coerce.number().int().min(1000).default(60_000),
    AI_PROVIDER: z.enum(['anthropic', 'none']).default('none'),
    AI_API_KEY: z.string().optional(),
    AI_MODEL: z.string().default('claude-opus-5-5'),
    // Receipt scans per user per rolling 24h (counted from the audit log, so it holds across instances).
    AI_DAILY_LIMIT_PER_USER: z.coerce.number().int().positive().default(30),
    AI_BASE_URL: z.string().url().optional(),
  })
  .superRefine((c, ctx) => {
    if (c.NODE_ENV === 'production') {
      if (c.OTP_PROVIDER === 'dev') ctx.addIssue({ code: 'custom', message: 'The dev OTP provider cannot run in production. Configure a real SMS provider.' });
      if (c.EXPOSE_DEV_OTP) ctx.addIssue({ code: 'custom', message: 'EXPOSE_DEV_OTP must be off in production.' });
      if (c.NOTIFICATION_PROVIDER === 'dev') ctx.addIssue({ code: 'custom', message: 'The dev notification provider cannot run in production.' });
    }
    if (c.AI_PROVIDER === 'anthropic' && !c.AI_API_KEY) ctx.addIssue({ code: 'custom', message: 'AI_API_KEY is required when AI_PROVIDER=anthropic' });
  });

export type AppConfig = z.infer<typeof schema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.') || 'config'}: ${i.message}`).join('\n');
    throw new Error(`Invalid configuration:\n${issues}`);
  }
  return parsed.data;
}

export const APP_CONFIG = Symbol('APP_CONFIG');
