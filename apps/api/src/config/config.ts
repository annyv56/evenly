import { z } from 'zod';

const bool = z
  .enum(['true', 'false', '1', '0'])
  .optional()
  .transform((v) => v === 'true' || v === '1');

/** Values copied from Firebase's config snippet often carry quotes, a trailing comma or a `key:` label. */
const firebaseValue = z
  .string()
  .transform((v) => v.trim().replace(/^[A-Za-z]+\s*:(?!\/\/)\s*/, '').replace(/,$/, '').trim().replace(/^["'`]|["'`]$/g, '').trim());

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().default(4000),
    DATABASE_URL: z.string().url(),
    /** Max connections per process. Keep low on small hosted poolers (e.g. Supabase free). */
    DATABASE_POOL_SIZE: z.coerce.number().int().min(1).max(50).default(10),
    /**
     * PEM certificate of the database's certificate authority (e.g. Supabase's downloadable root
     * certificate). When set, the server certificate is verified against it.
     */
    DATABASE_CA_CERT: z.string().optional(),
    /**
     * Fallback when no CA certificate is available: keep the connection encrypted but skip
     * certificate verification. Ignored when DATABASE_CA_CERT is set.
     */
    DATABASE_SSL_NO_VERIFY: bool,
    /** Number of reverse proxies in front of the API (e.g. 2 for Vercel rewrite -> Render). Used for client IPs. */
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),
    /** OTP requests allowed per client IP per hour (per-number limits apply regardless). */
    OTP_IP_LIMIT_PER_HOUR: z.coerce.number().int().min(1).default(20),
    /** Run the reminder/notification loop inside the API process (for hosts without background workers). */
    RUN_WORKER_IN_API: bool,
    /** Used to HMAC OTP codes and invitation tokens. Must be long and random in production. */
    APP_SECRET: z.string().min(32),
    // Trailing slashes would make invite links like https://site//invite/... (a 404).
    FRONTEND_BASE_URL: z.string().trim().url().default('http://localhost:3000').transform((s) => s.replace(/\/+$/, '')),
    CORS_ORIGINS: z.string().default('http://localhost:3000'),
    SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
    INVITATION_TTL_DAYS: z.coerce.number().int().min(1).max(60).default(14),
    /**
     * dev: logs the code (local development only).
     * screen: shows the code in the app instead of texting it. No SMS needed, but it does NOT prove the
     *   person owns the number, so it is only allowed in production together with DEMO_MODE=true.
     */
    OTP_PROVIDER: z.enum(['dev', 'screen', 'firebase']).default('dev'),
    /**
     * firebase: Firebase Phone Auth texts the code and checks it on the phone; the API accepts Firebase's
     * signed proof (ID token) that the number was verified. The web config values below are public.
     */
    FIREBASE_PROJECT_ID: firebaseValue.pipe(z.string().regex(/^[a-z0-9-]{4,40}$/, 'FIREBASE_PROJECT_ID looks wrong (e.g. evenly-12345)')).optional(),
    FIREBASE_API_KEY: firebaseValue.pipe(z.string().regex(/^[A-Za-z0-9_-]{20,}$/, 'FIREBASE_API_KEY looks wrong (it starts with AIza)')).optional(),
    FIREBASE_AUTH_DOMAIN: firebaseValue.transform((v) => v.replace(/^https?:\/\//, '').replace(/\/+$/, '')).optional(),
    FIREBASE_APP_ID: firebaseValue.optional(),
    /** Texts allowed per day (local time zone), to stay inside Firebase's free allowance. */
    FIREBASE_DAILY_SMS_LIMIT: z.coerce.number().int().min(1).default(10),
    /** Dev only: return the OTP in the API response so local/e2e flows work without SMS. */
    EXPOSE_DEV_OTP: bool,
    /** dev: logs external messages. inapp: reminders and updates go to the in-app inbox only (no SMS). */
    NOTIFICATION_PROVIDER: z.enum(['dev', 'inapp']).default('dev'),
    /** Explicit acknowledgement that this deployment is a demo: sign-in codes are shown on screen, not texted. */
    DEMO_MODE: bool,
    /**
     * Phone notifications through the browser's Web Push service (free; no SMS needed).
     * Signing keys are derived from APP_SECRET unless VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY are set;
     * changing APP_SECRET then means people turn notifications on again.
     */
    PUSH_ENABLED: z.enum(['true', 'false', '1', '0']).default('true').transform((v) => v === 'true' || v === '1'),
    VAPID_PUBLIC_KEY: z.string().optional(),
    VAPID_PRIVATE_KEY: z.string().optional(),
    /** Contact for push services: an https URL or mailto:. Defaults to FRONTEND_BASE_URL when that is https. */
    VAPID_SUBJECT: z.string().optional(),
    /** Password for the admin dashboard (/admin). Unset: the dashboard is turned off. */
    /** Show the "Sign-in texts" tab in the admin dashboard (default: shown). The daily limit applies either way. */
    ADMIN_SMS_TAB: z.enum(['true', 'false', '1', '0']).optional().transform((v) => v === undefined || v === 'true' || v === '1'),
    ADMIN_PASSWORD: z.string().min(12, 'ADMIN_PASSWORD must be at least 12 characters').optional(),
    REMINDER_TIMEZONE: z.string().default('Asia/Kolkata'),
    REMINDER_LOCAL_HOUR: z.coerce.number().int().min(0).max(23).default(10),
    WORKER_INTERVAL_MS: z.coerce.number().int().min(1000).default(60_000),
    AI_PROVIDER: z.enum(['anthropic', 'gemini', 'none']).default('none'),
    AI_API_KEY: z.string().optional(),
    /** Defaults per provider: claude-opus-5-5 (anthropic), gemini-3.5-flash (gemini). */
    AI_MODEL: z.string().optional(),
    // Receipt scans per user per rolling 24h (counted from the audit log, so it holds across instances).
    AI_DAILY_LIMIT_PER_USER: z.coerce.number().int().positive().default(30),
    AI_BASE_URL: z.string().url().optional(),
    /** Gemini only: tried when the main model is overloaded or rate-limited. Set to "none" to disable. */
    AI_FALLBACK_MODEL: z.string().default('gemini-3.5-flash-lite'),
  })
  .superRefine((c, ctx) => {
    if (c.OTP_PROVIDER === 'firebase' && (!c.FIREBASE_PROJECT_ID || !c.FIREBASE_API_KEY)) {
      ctx.addIssue({ code: 'custom', message: 'OTP_PROVIDER=firebase needs FIREBASE_PROJECT_ID and FIREBASE_API_KEY (Firebase console > Project settings > Your apps).' });
    }
    if (c.NODE_ENV === 'production') {
      if (c.OTP_PROVIDER === 'dev') ctx.addIssue({ code: 'custom', message: 'The dev OTP provider cannot run in production. Use a real SMS provider, or OTP_PROVIDER=screen with DEMO_MODE=true.' });
      if (c.OTP_PROVIDER === 'screen' && !c.DEMO_MODE) ctx.addIssue({ code: 'custom', message: 'OTP_PROVIDER=screen does not verify phone ownership; set DEMO_MODE=true to confirm this is a demo deployment.' });
      if (c.EXPOSE_DEV_OTP) ctx.addIssue({ code: 'custom', message: 'EXPOSE_DEV_OTP must be off in production.' });
      if (c.NOTIFICATION_PROVIDER === 'dev') ctx.addIssue({ code: 'custom', message: 'The dev notification provider cannot run in production. Use NOTIFICATION_PROVIDER=inapp or a real provider.' });
    }
    if (c.AI_PROVIDER !== 'none' && !c.AI_API_KEY) ctx.addIssue({ code: 'custom', message: `AI_API_KEY is required when AI_PROVIDER=${c.AI_PROVIDER}` });
  })
  .transform((c) => ({
    ...c,
    AI_MODEL: c.AI_MODEL ?? (c.AI_PROVIDER === 'gemini' ? 'gemini-3.5-flash' : 'claude-opus-5-5'),
  }));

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
