import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/auth.guard.ts';
import { PrismaService } from '../prisma/prisma.service.ts';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async health() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: 'ok' };
  }
}
