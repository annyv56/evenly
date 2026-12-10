import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import type { User } from '../generated/prisma/client.ts';
import { CurrentUser } from '../auth/auth.guard.ts';
import { Clock } from '../common/clock.ts';
import { Errors } from '../common/errors.ts';
import { PrismaService } from '../prisma/prisma.service.ts';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly prisma: PrismaService, private readonly clock: Clock) {}

  @Get()
  async list(@CurrentUser() user: User, @Query('cursor') cursor?: string) {
    const take = 30;
    const items = await this.prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: { id: true, type: true, title: true, message: true, link: true, referenceId: true, readAt: true, createdAt: true },
    });
    return { items: items.slice(0, take), nextCursor: items.length > take ? items[take - 1]!.id : null };
  }

  @Get('unread-count')
  async unread(@CurrentUser() user: User) {
    return { count: await this.prisma.notification.count({ where: { userId: user.id, readAt: null } }) };
  }

  @Post('read-all')
  @HttpCode(204)
  async readAll(@CurrentUser() user: User) {
    await this.prisma.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: this.clock.now() } });
  }

  @Post(':id/read')
  @HttpCode(204)
  async read(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    // Scoped by user_id: another user's notification id simply doesn't match.
    const res = await this.prisma.notification.updateMany({ where: { id, userId: user.id, readAt: null }, data: { readAt: this.clock.now() } });
    if (res.count === 0) {
      const exists = await this.prisma.notification.count({ where: { id, userId: user.id } });
      if (!exists) throw Errors.notFound('Notification');
    }
  }
}
