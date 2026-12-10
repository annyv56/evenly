import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import type { z } from 'zod';
import type { User } from '../generated/prisma/client.ts';
import { CurrentUser } from '../auth/auth.guard.ts';
import { ZodPipe } from '../common/zod.pipe.ts';
import { GroupsService } from './groups.service.ts';
import { createGroupSchema, memberInputSchema, updateGroupSchema } from './schemas.ts';

@Controller('groups')
export class GroupsController {
  constructor(private readonly groups: GroupsService) {}

  @Post()
  create(@CurrentUser() user: User, @Body(new ZodPipe(createGroupSchema)) body: z.infer<typeof createGroupSchema>) {
    return this.groups.create(user, body);
  }

  @Get()
  async list(@CurrentUser() user: User) {
    return { items: await this.groups.list(user) };
  }

  @Get(':groupId')
  get(@CurrentUser() user: User, @Param('groupId', ParseUUIDPipe) groupId: string) {
    return this.groups.get(groupId, user);
  }

  @Patch(':groupId')
  rename(@CurrentUser() user: User, @Param('groupId', ParseUUIDPipe) groupId: string, @Body(new ZodPipe(updateGroupSchema)) body: z.infer<typeof updateGroupSchema>) {
    return this.groups.rename(groupId, user, body.name);
  }

  @Get(':groupId/members')
  async members(@CurrentUser() user: User, @Param('groupId', ParseUUIDPipe) groupId: string) {
    return { items: (await this.groups.get(groupId, user)).members };
  }

  @Post(':groupId/members')
  addMember(@CurrentUser() user: User, @Param('groupId', ParseUUIDPipe) groupId: string, @Body(new ZodPipe(memberInputSchema)) body: z.infer<typeof memberInputSchema>) {
    return this.groups.addMember(groupId, user, body);
  }

  @Delete(':groupId/members/:memberId')
  @HttpCode(204)
  removeMember(@CurrentUser() user: User, @Param('groupId', ParseUUIDPipe) groupId: string, @Param('memberId', ParseUUIDPipe) memberId: string) {
    return this.groups.removeMember(groupId, user, memberId);
  }
}
