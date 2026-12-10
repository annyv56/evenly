import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { memoryStorage } from 'multer';
import type { User } from '../generated/prisma/client.ts';
import { CurrentUser } from '../auth/auth.guard.ts';
import { MAX_RECEIPT_BYTES, ReceiptsService } from './receipts.service.ts';

@Controller()
export class ReceiptsController {
  constructor(private readonly receipts: ReceiptsService) {}

  @Get('receipts/availability')
  availability() {
    return { enabled: this.receipts.enabled };
  }

  @Post('groups/:groupId/receipts/extract')
  @HttpCode(200)
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  // Multer's hard cap is above the real limit so moderately oversized files get the friendly error from the service.
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: 2 * MAX_RECEIPT_BYTES, files: 1 } }))
  extract(@CurrentUser() user: User, @Param('groupId', ParseUUIDPipe) groupId: string, @UploadedFile() file?: Express.Multer.File) {
    return this.receipts.extract(groupId, user, file);
  }
}
