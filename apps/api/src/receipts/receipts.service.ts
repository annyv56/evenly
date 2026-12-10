import { HttpStatus, Inject, Injectable, Optional } from '@nestjs/common';
import type { User } from '../generated/prisma/client.ts';
import { APP_CONFIG, type AppConfig } from '../config/config.ts';
import { AuditService } from '../common/audit.service.ts';
import { Clock } from '../common/clock.ts';
import { AppError, Errors } from '../common/errors.ts';
import { MembershipService } from '../groups/membership.service.ts';
import { PrismaService } from '../prisma/prisma.service.ts';
import { normalizeExtraction, type ReceiptDraft } from './normalize.ts';
import { RECEIPT_EXTRACTOR, type ReceiptExtractor, type ReceiptMediaType } from './receipt-extractor.ts';

export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

/** Identify the file by its bytes, not the client-supplied MIME type or name. */
export function sniffMediaType(b: Buffer): ReceiptMediaType | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.length >= 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (b.length >= 5 && b.toString('ascii', 0, 5) === '%PDF-') return 'application/pdf';
  return null;
}

@Injectable()
export class ReceiptsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly membership: MembershipService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Optional() @Inject(RECEIPT_EXTRACTOR) private readonly extractor: ReceiptExtractor | null,
  ) {}

  get enabled() {
    return this.extractor != null;
  }

  private today(): string {
    // en-CA formats as YYYY-MM-DD.
    return new Intl.DateTimeFormat('en-CA', { timeZone: this.config.REMINDER_TIMEZONE }).format(this.clock.now());
  }

  /**
   * Reads a receipt and returns a draft for the person to review in the normal expense form.
   * Nothing is saved, and the file itself is neither stored nor logged.
   */
  async extract(groupId: string, user: User, file: { buffer: Buffer; size: number } | undefined): Promise<{ draft: ReceiptDraft }> {
    await this.membership.requireActive(groupId, user.id);
    if (!this.extractor) throw new AppError(HttpStatus.SERVICE_UNAVAILABLE, 'AI_UNAVAILABLE', 'Receipt scanning is not set up. You can still enter the expense yourself.');
    if (!file || file.size === 0) throw Errors.badRequest('FILE_REQUIRED', 'Choose a photo or PDF of the receipt.');
    if (file.size > MAX_RECEIPT_BYTES) throw Errors.badRequest('FILE_TOO_LARGE', 'That file is over 5 MB. Try a smaller photo.');
    const mediaType = sniffMediaType(file.buffer);
    if (!mediaType) throw Errors.badRequest('UNSUPPORTED_FILE', 'Use a JPEG, PNG or WebP photo, or a PDF.');

    const since = new Date(this.clock.now().getTime() - 24 * 3600_000);
    const used = await this.prisma.auditLog.count({ where: { actorUserId: user.id, action: 'RECEIPT_EXTRACTED', createdAt: { gte: since } } });
    if (used >= this.config.AI_DAILY_LIMIT_PER_USER) throw Errors.tooMany("You've scanned a lot of receipts today. Please enter this one yourself or try tomorrow.");

    const raw = await this.extractor.extract({ data: file.buffer, mediaType });
    if (!raw.is_receipt) throw new AppError(HttpStatus.UNPROCESSABLE_ENTITY, 'NOT_A_RECEIPT', "This doesn't look like a bill or receipt.");
    const draft = normalizeExtraction(raw, this.today());

    // Counted only on success; records that AI was used, never the receipt contents.
    await this.prisma.tx((tx) =>
      this.audit.log(tx, {
        actorUserId: user.id,
        action: 'RECEIPT_EXTRACTED',
        entityType: 'group',
        entityId: groupId,
        groupId,
        data: { model: this.extractor!.model, mediaType, bytes: file.size, warnings: draft.warnings.length },
      }),
    );
    return { draft };
  }
}
