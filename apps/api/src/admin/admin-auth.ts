import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import type { Request, Response } from 'express';
import { APP_CONFIG, type AppConfig } from '../config/config.ts';
import { Clock } from '../common/clock.ts';
import { hmac, safeEqualHex } from '../common/crypto.ts';
import { AuditService } from '../common/audit.service.ts';
import { Errors } from '../common/errors.ts';
import { PrismaService } from '../prisma/prisma.service.ts';

export const ADMIN_COOKIE = 'evenly_admin';
const ADMIN_SESSION_MS = 12 * 3_600_000;
/** Failed attempts allowed per IP in 15 minutes, and overall in an hour, before logins pause. */
const FAILS_PER_IP = 5;
const FAILS_TOTAL = 30;
/** audit_logs needs an entity id; admin events use this fixed one. */
const ADMIN_ENTITY = '00000000-0000-0000-0000-000000000000';

/**
 * Admin access is a separate password set only on the server, not a phone sign-in, so it never
 * depends on SMS or demo codes. The session is a signed, expiring cookie. Its key includes the
 * password, so changing ADMIN_PASSWORD signs every admin out.
 */
@Injectable()
export class AdminAuthService {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  get enabled() {
    return !!this.config.ADMIN_PASSWORD;
  }

  private key() {
    return hmac(this.config.APP_SECRET, `admin-session-key:${this.config.ADMIN_PASSWORD}`);
  }

  private sign(expiresAt: number) {
    return `${expiresAt}.${hmac(this.key(), `admin:${expiresAt}`)}`;
  }

  isValidSession(cookie: string | undefined): boolean {
    if (!this.enabled || !cookie) return false;
    const [exp, sig] = cookie.split('.');
    const expiresAt = Number(exp);
    if (!Number.isSafeInteger(expiresAt) || !sig || expiresAt <= this.clock.now().getTime()) return false;
    return safeEqualHex(sig, hmac(this.key(), `admin:${expiresAt}`));
  }

  async login(password: string, ip: string | undefined, res: Response) {
    if (!this.enabled) throw Errors.notFound('Page');
    const now = this.clock.now();
    const [byIp, total] = await Promise.all([
      this.prisma.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM audit_logs WHERE action = 'ADMIN_LOGIN_FAILED' AND created_at > ${now}::timestamptz - interval '15 minutes' AND data->>'ip' = ${ip ?? ''}`,
      this.prisma.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM audit_logs WHERE action = 'ADMIN_LOGIN_FAILED' AND created_at > ${now}::timestamptz - interval '1 hour'`,
    ]);
    if (byIp[0]!.n >= FAILS_PER_IP || total[0]!.n >= FAILS_TOTAL) throw Errors.tooMany('Too many wrong passwords. Wait 15 minutes and try again.');

    // Compare fixed-length digests so timing reveals nothing about the password.
    const ok = safeEqualHex(hmac(this.config.APP_SECRET, `pw:${password}`), hmac(this.config.APP_SECRET, `pw:${this.config.ADMIN_PASSWORD}`));
    await this.prisma.tx((tx) =>
      this.audit.log(tx, { actorUserId: null, action: ok ? 'ADMIN_LOGIN_SUCCEEDED' : 'ADMIN_LOGIN_FAILED', entityType: 'admin', entityId: ADMIN_ENTITY, data: { ip: ip ?? null } }),
    );
    if (!ok) throw Errors.badRequest('WRONG_PASSWORD', 'That password is not right.');
    const expiresAt = this.clock.now().getTime() + ADMIN_SESSION_MS;
    res.cookie(ADMIN_COOKIE, this.sign(expiresAt), {
      httpOnly: true,
      secure: this.config.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: ADMIN_SESSION_MS,
    });
    return { expiresAt: new Date(expiresAt).toISOString() };
  }

  logout(res: Response) {
    res.clearCookie(ADMIN_COOKIE, { path: '/' });
  }

  async logExclusion(target: { type: 'user' | 'group'; id: string; excluded: boolean }) {
    await this.prisma.tx((tx) =>
      this.audit.log(tx, { actorUserId: null, action: 'METRICS_EXCLUSION_CHANGED', entityType: target.type, entityId: target.id, data: { excluded: target.excluded } }),
    );
  }
}

/** Admin routes: valid admin cookie required. Pages are reported as missing when admin is off, so its existence isn't advertised. */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly auth: AdminAuthService) {}
  canActivate(ctx: ExecutionContext): boolean {
    if (!this.auth.enabled) throw Errors.notFound('Page');
    const req = ctx.switchToHttp().getRequest<Request>();
    if (!this.auth.isValidSession(req.cookies?.[ADMIN_COOKIE])) throw Errors.unauthenticated();
    return true;
  }
}
