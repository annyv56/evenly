import { Inject, Injectable } from '@nestjs/common';
import type { Response } from 'express';
import { APP_CONFIG, type AppConfig } from '../config/config.ts';
import { Clock } from '../common/clock.ts';
import { randomToken, sha256 } from '../common/crypto.ts';
import { PrismaService } from '../prisma/prisma.service.ts';

export const SESSION_COOKIE = 'evenly_session';

/** Opaque, revocable sessions. Only the SHA-256 of the token is stored. */
@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  private ttlMs() {
    return this.config.SESSION_TTL_DAYS * 86_400_000;
  }

  async create(userId: string, userAgent?: string) {
    const token = randomToken();
    const now = this.clock.now();
    await this.prisma.session.create({
      data: { userId, tokenHash: sha256(token), expiresAt: new Date(now.getTime() + this.ttlMs()), userAgent: userAgent?.slice(0, 256) ?? null, createdAt: now, lastUsedAt: now },
    });
    return token;
  }

  async resolve(token: string) {
    const session = await this.prisma.session.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
    const now = this.clock.now();
    if (!session || session.revokedAt || session.expiresAt <= now) return null;
    // Touch at most every 10 minutes to avoid a write per request.
    if (now.getTime() - session.lastUsedAt.getTime() > 600_000) {
      await this.prisma.session.update({ where: { id: session.id }, data: { lastUsedAt: now } });
    }
    return session;
  }

  /** Rotates the token: the old one stops working immediately. */
  async rotate(token: string) {
    const session = await this.resolve(token);
    if (!session) return null;
    await this.prisma.session.update({ where: { id: session.id }, data: { revokedAt: this.clock.now() } });
    return { token: await this.create(session.userId, session.userAgent ?? undefined), user: session.user };
  }

  async revoke(token: string) {
    await this.prisma.session.updateMany({ where: { tokenHash: sha256(token), revokedAt: null }, data: { revokedAt: this.clock.now() } });
  }

  setCookie(res: Response, token: string) {
    res.cookie(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: this.config.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: this.ttlMs(),
    });
  }

  clearCookie(res: Response) {
    res.clearCookie(SESSION_COOKIE, { path: '/' });
  }
}
