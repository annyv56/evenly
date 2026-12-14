import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { APP_CONFIG, type AppConfig } from '../config/config.ts';
import { Clock } from '../common/clock.ts';
import { otpCode, hmac, safeEqualHex } from '../common/crypto.ts';
import { Errors } from '../common/errors.ts';
import { PrismaService } from '../prisma/prisma.service.ts';
import { OTP_PROVIDER, type OtpProvider } from './otp.provider.ts';
import { FirebaseTokenVerifier } from './firebase-token.ts';
import type { OtpPurpose } from '../generated/prisma/client.ts';

const OTP_TTL_MS = 5 * 60_000;
const MAX_VERIFY_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 30_000;
const LIMITS = {
  perPhone10Min: 3,
  perPhoneDay: 10,
};

@Injectable()
export class OtpService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    @Inject(OTP_PROVIDER) private readonly provider: OtpProvider,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly firebase: FirebaseTokenVerifier,
  ) {}

  private get usesFirebase() {
    return this.config.OTP_PROVIDER === 'firebase';
  }

  /** Public Firebase web settings the browser needs to send the text. */
  private firebaseWebConfig() {
    const c = this.config;
    return { apiKey: c.FIREBASE_API_KEY!, authDomain: c.FIREBASE_AUTH_DOMAIN ?? `${c.FIREBASE_PROJECT_ID}.firebaseapp.com`, projectId: c.FIREBASE_PROJECT_ID!, ...(c.FIREBASE_APP_ID ? { appId: c.FIREBASE_APP_ID } : {}) };
  }

  /** Texts used today (local time zone). Every allowed request counts, so the free daily allowance is never exceeded. */
  private async textsToday(now: Date) {
    const [r] = await this.prisma.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM otp_challenges
      WHERE created_at >= (date_trunc('day', ${now}::timestamptz AT TIME ZONE ${this.config.REMINDER_TIMEZONE}) AT TIME ZONE ${this.config.REMINDER_TIMEZONE})`;
    return r!.n;
  }

  private hash(challengeId: string, code: string) {
    return hmac(this.config.APP_SECRET, `otp:${challengeId}:${code}`);
  }

  /** Rate-limited per phone and per IP, stored in Postgres so limits survive restarts and span instances. */
  async issue(input: { mobile: string; purpose: OtpPurpose; invitationId?: string; ip?: string }) {
    const now = this.clock.now();
    const since = (ms: number) => new Date(now.getTime() - ms);
    const [last, phone10, phoneDay, ipHour] = await Promise.all([
      this.prisma.otpChallenge.findFirst({ where: { mobileNumber: input.mobile }, orderBy: { createdAt: 'desc' } }),
      this.prisma.otpChallenge.count({ where: { mobileNumber: input.mobile, createdAt: { gte: since(10 * 60_000) } } }),
      this.prisma.otpChallenge.count({ where: { mobileNumber: input.mobile, createdAt: { gte: since(86_400_000) } } }),
      input.ip ? this.prisma.otpChallenge.count({ where: { requestIp: input.ip, createdAt: { gte: since(3_600_000) } } }) : 0,
    ]);
    if (last && now.getTime() - last.createdAt.getTime() < RESEND_COOLDOWN_MS) {
      throw Errors.tooMany('Please wait 30 seconds before requesting another code.');
    }
    if (phone10 >= LIMITS.perPhone10Min || phoneDay >= LIMITS.perPhoneDay || ipHour >= this.config.OTP_IP_LIMIT_PER_HOUR) {
      throw Errors.tooMany();
    }
    if (this.usesFirebase && (await this.textsToday(now)) >= this.config.FIREBASE_DAILY_SMS_LIMIT) {
      throw Errors.tooMany("Today's sign-in texts have run out. Please try again tomorrow, or ask a friend who is already signed in to add you.");
    }

    const code = otpCode();
    const id = randomUUID();
    await this.prisma.otpChallenge.create({
      data: {
        id,
        codeHash: this.hash(id, code),
        mobileNumber: input.mobile,
        purpose: input.purpose,
        invitationId: input.invitationId ?? null,
        expiresAt: new Date(now.getTime() + OTP_TTL_MS),
        requestIp: input.ip ?? null,
        createdAt: now,
      },
    });
    // With Firebase, the browser asks Firebase to text the code; this challenge only carries our limits.
    if (this.usesFirebase) return { expiresInSeconds: OTP_TTL_MS / 1000, provider: 'firebase' as const, firebase: this.firebaseWebConfig() };
    await this.provider.send(input.mobile, code);

    // Shown in the app: always for the on-screen (demo) provider; for the dev provider only when asked to.
    const show =
      this.config.OTP_PROVIDER === 'screen' || (this.config.OTP_PROVIDER === 'dev' && this.config.EXPOSE_DEV_OTP && this.config.NODE_ENV !== 'production');
    return { expiresInSeconds: OTP_TTL_MS / 1000, provider: 'code' as const, ...(show ? { displayCode: code } : {}) };
  }

  /**
   * Verifies the latest live challenge for this phone/purpose (and invitation, if any).
   * Attempts are counted atomically; a challenge is single-use.
   */
  async verify(input: { mobile: string; code?: string; firebaseIdToken?: string; purpose: OtpPurpose; invitationId?: string }): Promise<void> {
    const now = this.clock.now();
    if (this.usesFirebase) {
      if (!input.firebaseIdToken) throw Errors.badRequest('OTP_INVALID', 'Please verify your number with the code sent by text.');
      // Firebase checked the code; its signed token must be for this very number.
      const verified = await this.firebase.verifiedMobile(input.firebaseIdToken);
      if (verified !== input.mobile) throw Errors.forbidden('PHONE_MISMATCH', 'The number you verified is different from the one you entered.');
    } else if (!input.code) {
      throw Errors.badRequest('OTP_INVALID', 'Enter the 6-digit code.');
    }
    const challenge = await this.prisma.otpChallenge.findFirst({
      where: {
        mobileNumber: input.mobile,
        purpose: input.purpose,
        invitationId: input.invitationId ?? null,
        consumedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!challenge || challenge.expiresAt <= now) {
      throw Errors.badRequest('OTP_EXPIRED', 'That code has expired. Please request a new one.');
    }
    // Atomically claim an attempt; fails once the limit is reached even under concurrent requests.
    const claimed = await this.prisma.otpChallenge.updateMany({
      where: { id: challenge.id, attempts: { lt: MAX_VERIFY_ATTEMPTS }, consumedAt: null },
      data: { attempts: { increment: 1 } },
    });
    if (claimed.count === 0) throw Errors.tooMany('Too many incorrect attempts. Please request a new code.');

    if (!this.usesFirebase && (!/^\d{6}$/.test(input.code!) || !safeEqualHex(this.hash(challenge.id, input.code!), challenge.codeHash))) {
      throw Errors.badRequest('OTP_INVALID', "That code isn't right. Please check and try again.");
    }
    const consumed = await this.prisma.otpChallenge.updateMany({
      where: { id: challenge.id, consumedAt: null },
      data: { consumedAt: now },
    });
    if (consumed.count === 0) throw Errors.badRequest('OTP_EXPIRED', 'That code has already been used. Please request a new one.');
  }
}
