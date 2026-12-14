import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config.ts';
import { Clock } from '../common/clock.ts';
import { AuditService } from '../common/audit.service.ts';
import { Errors } from '../common/errors.ts';
import { PrismaService, type Tx } from '../prisma/prisma.service.ts';

/** Most extra texts the admin can allow on a single day. */
export const MAX_EXTRA_PER_DAY = 1000;
const ADMIN_ENTITY = '00000000-0000-0000-0000-000000000000';

export interface SmsAllowance {
  /** False when codes are not texted (on-screen or dev codes), so nothing is counted against a paid allowance. */
  textsAreSent: boolean;
  /** Today's date in the reminder time zone (India time), YYYY-MM-DD. Resets at local midnight. */
  day: string;
  timeZone: string;
  /** Texts counted today, including any recorded as sent outside the counter. */
  used: number;
  /** Texts sent today that Evenly didn't record itself (e.g. earlier tests), entered by the admin. */
  sentOutside: number;
  /** Standing limit from FIREBASE_DAILY_SMS_LIMIT. */
  dailyLimit: number;
  /** Extra texts the admin allowed for today only. */
  extraToday: number;
  limit: number;
  remaining: number;
}

/**
 * Daily cap on sign-in texts. Firebase has no per-day cap you can set once billing is on, so
 * Evenly stops asking it for texts once today's allowance is used. Extra texts can be allowed
 * from the admin dashboard; they apply to the current day only, so the next day starts back at
 * the standing limit.
 */
@Injectable()
export class SmsAllowanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    private readonly audit: AuditService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /** ADMIN_SMS_TAB: whether the admin can see and change the allowance. The limit itself always applies. */
  get tabShown() {
    return this.config.ADMIN_SMS_TAB;
  }

  assertTabShown() {
    if (!this.tabShown) throw Errors.notFound('Page');
  }

  get textsAreSent() {
    return this.config.OTP_PROVIDER === 'firebase';
  }

  private async read(db: Tx | PrismaService): Promise<SmsAllowance> {
    const tz = this.config.REMINDER_TIMEZONE;
    const [r] = await db.$queryRaw<{ day: string; used: number; extra: number; outside: number }[]>`
      WITH d AS (SELECT (${this.clock.now()}::timestamptz AT TIME ZONE ${tz})::date AS day)
      SELECT d.day::text AS day,
        (SELECT count(*)::int FROM otp_challenges WHERE texted AND created_at >= (d.day::timestamp AT TIME ZONE ${tz})) AS used,
        COALESCE((SELECT s.extra FROM sms_allowance_days s WHERE s.day = d.day), 0)::int AS extra,
        COALESCE((SELECT s.sent_outside FROM sms_allowance_days s WHERE s.day = d.day), 0)::int AS outside
      FROM d`;
    const dailyLimit = this.config.FIREBASE_DAILY_SMS_LIMIT;
    const limit = dailyLimit + r!.extra;
    const used = r!.used + r!.outside;
    return { textsAreSent: this.textsAreSent, day: r!.day, timeZone: tz, used, sentOutside: r!.outside, dailyLimit, extraToday: r!.extra, limit, remaining: Math.max(0, limit - used) };
  }

  status() {
    return this.read(this.prisma);
  }

  /**
   * Call inside the transaction that records the sign-in attempt. A transaction lock makes
   * simultaneous sign-ins take turns, so the count can never overshoot the allowance.
   */
  async reserve(tx: Tx) {
    if (!this.textsAreSent) return;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('evenly:sms-allowance'))`;
    const s = await this.read(tx);
    if (s.used >= s.limit) {
      throw Errors.tooMany("Today's sign-in texts have run out. Please try again tomorrow, or ask a friend who is already signed in to add you.");
    }
  }

  /** Allow `count` more texts today. */
  async allowMoreToday(count: number) {
    return this.prisma.tx(async (tx) => {
      const { day } = await this.read(tx);
      await tx.$executeRaw`
        INSERT INTO sms_allowance_days (day, extra, updated_at) VALUES (${day}::date, LEAST(${count}::int, ${MAX_EXTRA_PER_DAY}::int), now())
        ON CONFLICT (day) DO UPDATE SET extra = LEAST(sms_allowance_days.extra + ${count}::int, ${MAX_EXTRA_PER_DAY}::int), updated_at = now()`;
      const after = await this.read(tx);
      await this.audit.log(tx, { actorUserId: null, action: 'SMS_ALLOWANCE_CHANGED', entityType: 'sms_allowance', entityId: ADMIN_ENTITY, data: { day, added: count, extraToday: after.extraToday } });
      return after;
    });
  }

  /** Record how many texts were sent today without Evenly counting them; they then count as used. */
  async setSentOutsideToday(count: number) {
    return this.prisma.tx(async (tx) => {
      const { day } = await this.read(tx);
      await tx.$executeRaw`
        INSERT INTO sms_allowance_days (day, sent_outside, updated_at) VALUES (${day}::date, ${count}::int, now())
        ON CONFLICT (day) DO UPDATE SET sent_outside = ${count}::int, updated_at = now()`;
      await this.audit.log(tx, { actorUserId: null, action: 'SMS_ALLOWANCE_CHANGED', entityType: 'sms_allowance', entityId: ADMIN_ENTITY, data: { day, sentOutside: count } });
      return this.read(tx);
    });
  }

  /** Back to the standing daily limit for the rest of today (texts recorded as sent outside stay counted). */
  async resetToday() {
    return this.prisma.tx(async (tx) => {
      const { day } = await this.read(tx);
      await tx.$executeRaw`UPDATE sms_allowance_days SET extra = 0, updated_at = now() WHERE day = ${day}::date`;
      await this.audit.log(tx, { actorUserId: null, action: 'SMS_ALLOWANCE_CHANGED', entityType: 'sms_allowance', entityId: ADMIN_ENTITY, data: { day, reset: true } });
      return this.read(tx);
    });
  }
}
