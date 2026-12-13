import { Body, Controller, Get, HttpCode, Post, Query, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { z } from 'zod';
import type { User } from '../generated/prisma/client.ts';
import { CurrentUser } from '../auth/auth.guard.ts';
import { ZodPipe } from '../common/zod.pipe.ts';
import { PushService } from './push.service.ts';

const b64url = z.string().regex(/^[A-Za-z0-9_-]+=*$/, 'Invalid key');
const subscriptionSchema = z.object({
  endpoint: z.string().max(1024),
  keys: z.object({ p256dh: b64url.max(200), auth: b64url.max(100) }),
});
const endpointSchema = z.object({ endpoint: z.string().max(1024) });

@Controller('push')
export class PushController {
  constructor(private readonly push: PushService) {}

  /** Whether phone notifications are on for this person, and on this device. */
  @Get('status')
  status(@CurrentUser() user: User, @Query('endpoint') endpoint?: string) {
    return this.push.status(user.id, endpoint?.slice(0, 1024));
  }

  @Post('subscriptions')
  subscribe(@CurrentUser() user: User, @Body(new ZodPipe(subscriptionSchema)) body: z.infer<typeof subscriptionSchema>, @Req() req: Request) {
    return this.push.subscribe(user.id, body, req.headers['user-agent']);
  }

  @Post('subscriptions/remove')
  @HttpCode(200)
  unsubscribe(@CurrentUser() user: User, @Body(new ZodPipe(endpointSchema)) body: z.infer<typeof endpointSchema>) {
    return this.push.unsubscribe(user.id, body.endpoint);
  }

  /** "Send a test notification", so people can check it works on their phone. */
  @Post('test')
  @HttpCode(200)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  async test(@CurrentUser() user: User) {
    const r = await this.push.sendToUser(user.id, { title: 'Evenly notifications are on', body: "You'll get reminders and payment updates here.", link: '/notifications', tag: 'test' });
    return { delivered: r.delivered, devices: r.devices - r.removed };
  }
}
