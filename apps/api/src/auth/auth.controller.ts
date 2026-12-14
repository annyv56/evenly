import { Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Throttle } from '@nestjs/throttler';
import { PrismaService } from '../prisma/prisma.service.ts';
import { Clock } from '../common/clock.ts';
import { ZodPipe } from '../common/zod.pipe.ts';
import { Errors } from '../common/errors.ts';
import { MembershipService } from '../groups/membership.service.ts';
import { userView } from '../users/user.view.ts';
import { CurrentUser, Public, type AuthedRequest } from './auth.guard.ts';
import { OtpService } from './otp.service.ts';
import { SESSION_COOKIE, SessionService } from './session.service.ts';
import { sendOtpSchema, verifyOtpSchema } from './schemas.ts';
import type { User } from '../generated/prisma/client.ts';
import type { z } from 'zod';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly otp: OtpService,
    private readonly sessions: SessionService,
    private readonly prisma: PrismaService,
    private readonly membership: MembershipService,
    private readonly clock: Clock,
  ) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('send-otp')
  @HttpCode(200)
  sendOtp(@Body(new ZodPipe(sendOtpSchema)) body: z.infer<typeof sendOtpSchema>, @Req() req: Request) {
    return this.otp.issue({ mobile: body.mobile, purpose: 'LOGIN', ip: req.ip });
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('verify-otp')
  @HttpCode(200)
  async verifyOtp(@Body(new ZodPipe(verifyOtpSchema)) body: z.infer<typeof verifyOtpSchema>, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.otp.verify({ mobile: body.mobile, code: body.code, firebaseIdToken: body.firebaseIdToken, purpose: 'LOGIN' });
    const now = this.clock.now();
    // One identity per verified number: upsert by unique mobile_number.
    const user = await this.prisma.user.upsert({
      where: { mobileNumber: body.mobile },
      update: { mobileVerifiedAt: now },
      create: { mobileNumber: body.mobile, mobileVerifiedAt: now, accountType: 'GUEST' },
    });
    await this.membership.claimPendingForUser(user);
    const token = await this.sessions.create(user.id, req.headers['user-agent']);
    this.sessions.setCookie(res, token);
    return { user: userView(user) };
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = req.cookies?.[SESSION_COOKIE];
    const rotated = token ? await this.sessions.rotate(token) : null;
    if (!rotated) throw Errors.unauthenticated();
    this.sessions.setCookie(res, rotated.token);
    return { user: userView(rotated.user) };
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: AuthedRequest, @Res({ passthrough: true }) res: Response) {
    const token = req.cookies?.[SESSION_COOKIE];
    if (token) await this.sessions.revoke(token);
    this.sessions.clearCookie(res);
  }

  @Get('me')
  me(@CurrentUser() user: User) {
    return { user: userView(user) };
  }
}
