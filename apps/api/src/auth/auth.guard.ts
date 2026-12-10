import { CanActivate, createParamDecorator, ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { User } from '../generated/prisma/client.ts';
import { Errors } from '../common/errors.ts';
import { SESSION_COOKIE, SessionService } from './session.service.ts';

const PUBLIC = 'isPublic';
export const Public = () => SetMetadata(PUBLIC, true);

export type AuthedRequest = Request & { user?: User; sessionToken?: string };

/** Global guard: every route requires a valid session unless marked @Public(). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly sessions: SessionService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const token: string | undefined = req.cookies?.[SESSION_COOKIE];
    if (token) {
      const session = await this.sessions.resolve(token);
      if (session) {
        req.user = session.user;
        req.sessionToken = token;
      }
    }
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    if (!isPublic && !req.user) throw Errors.unauthenticated();
    return true;
  }
}

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): User => {
  const user = ctx.switchToHttp().getRequest<AuthedRequest>().user;
  if (!user) throw Errors.unauthenticated();
  return user;
});
