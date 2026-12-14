import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { z } from 'zod';
import type { User } from '../generated/prisma/client.ts';
import { CurrentUser, Public } from '../auth/auth.guard.ts';
import { mobileSchema, otpProofSchema } from '../auth/schemas.ts';
import { SessionService } from '../auth/session.service.ts';
import { ZodPipe } from '../common/zod.pipe.ts';
import { userView } from '../users/user.view.ts';
import { InvitationsService } from './invitations.service.ts';

const createSchema = z.object({ memberId: z.string().uuid() });
const verifySchema = z.object({ mobile: mobileSchema });
const acceptSchema = z.object({ mobile: mobileSchema, ...otpProofSchema }).refine((v) => !!v.code !== !!v.firebaseIdToken, { message: 'Enter the 6-digit code' });

@Controller()
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService, private readonly sessions: SessionService) {}

  @Post('groups/:groupId/invitations')
  create(@CurrentUser() user: User, @Param('groupId', ParseUUIDPipe) groupId: string, @Body(new ZodPipe(createSchema)) body: z.infer<typeof createSchema>) {
    return this.invitations.create(groupId, user, body.memberId);
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('invitations/:token/preview')
  preview(@Param('token') token: string) {
    return this.invitations.preview(token);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('invitations/:token/verify')
  @HttpCode(200)
  verify(@Param('token') token: string, @Body(new ZodPipe(verifySchema)) body: z.infer<typeof verifySchema>, @Req() req: Request) {
    return this.invitations.verify(token, body.mobile, req.ip);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('invitations/:token/accept')
  @HttpCode(200)
  async accept(@Param('token') token: string, @Body(new ZodPipe(acceptSchema)) body: z.infer<typeof acceptSchema>, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const { user, groupId } = await this.invitations.accept(token, body.mobile, { code: body.code, firebaseIdToken: body.firebaseIdToken });
    this.sessions.setCookie(res, await this.sessions.create(user.id, req.headers['user-agent']));
    return { user: userView(user), groupId };
  }

  @Post('invitations/:invitationId/revoke')
  @HttpCode(204)
  revoke(@CurrentUser() user: User, @Param('invitationId', ParseUUIDPipe) id: string) {
    return this.invitations.revoke(id, user);
  }
}
