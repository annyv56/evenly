import { Logger } from '@nestjs/common';
import { maskMobile } from '@evenly/core';

/** SMS OTP delivery. Swap DevOtpProvider for a real provider (MSG91, Twilio…) in production. */
export interface OtpProvider {
  readonly name: string;
  send(mobileE164: string, code: string): Promise<void>;
}
export const OTP_PROVIDER = Symbol('OTP_PROVIDER');

/**
 * DEVELOPMENT ONLY. Logs the code instead of sending an SMS.
 * Config validation refuses to start the app with this provider when NODE_ENV=production.
 */
export class DevOtpProvider implements OtpProvider {
  readonly name = 'dev';
  private readonly logger = new Logger('DevOtpProvider');
  async send(mobileE164: string, code: string) {
    this.logger.warn(`[DEV ONLY] OTP for ${maskMobile(mobileE164)}: ${code}`);
  }
}
