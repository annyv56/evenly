import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { HttpStatus, Logger } from '@nestjs/common';
import type { AppConfig } from '../config/config.ts';
import { AppError } from '../common/errors.ts';
import { RECEIPT_SYSTEM_PROMPT, ReceiptExtractionSchema, type ReceiptExtraction } from './receipt.schema.ts';

export type ReceiptMediaType = 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';

export interface ReceiptExtractor {
  readonly model: string;
  extract(file: { data: Buffer; mediaType: ReceiptMediaType }): Promise<ReceiptExtraction>;
}

export const RECEIPT_EXTRACTOR = Symbol('RECEIPT_EXTRACTOR');

export const unavailable = (message = 'Receipt scanning is unavailable right now. You can still enter the expense yourself.') =>
  new AppError(HttpStatus.SERVICE_UNAVAILABLE, 'AI_UNAVAILABLE', message);
export const unreadable = (message = "We couldn't read this receipt. Try a sharper photo, or enter the details yourself.") =>
  new AppError(HttpStatus.UNPROCESSABLE_ENTITY, 'RECEIPT_UNREADABLE', message);

/** Calls the Claude API with a schema-constrained output. Returns raw (unnormalized) fields only. */
export class AnthropicReceiptExtractor implements ReceiptExtractor {
  private readonly client: Anthropic;
  private readonly log = new Logger('ReceiptExtractor');
  readonly model: string;

  constructor(config: AppConfig) {
    this.model = config.AI_MODEL;
    this.client = new Anthropic({
      apiKey: config.AI_API_KEY,
      baseURL: config.AI_BASE_URL,
      timeout: 60_000,
      maxRetries: 2,
    });
  }

  async extract(file: { data: Buffer; mediaType: ReceiptMediaType }): Promise<ReceiptExtraction> {
    const data = file.data.toString('base64');
    const source =
      file.mediaType === 'application/pdf'
        ? ({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data } } as const)
        : ({ type: 'image', source: { type: 'base64', media_type: file.mediaType, data } } as const);

    let response;
    try {
      response = await this.client.beta.messages.parse({
        model: this.model,
        max_tokens: 16000,
        system: RECEIPT_SYSTEM_PROMPT,
        // If the model declines, the API retries on a suitable fallback model within the same call.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'medium', format: betaZodOutputFormat(ReceiptExtractionSchema) },
        messages: [{ role: 'user', content: [source, { type: 'text', text: 'Extract the fields from this receipt.' }] }],
      });
    } catch (err) {
      if (err instanceof Anthropic.BadRequestError) {
        // e.g. image too large or corrupt after our own checks.
        this.log.warn(`AI request rejected: ${err.status}`);
        throw unreadable();
      }
      if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
        this.log.error('AI credentials were rejected; check AI_API_KEY.');
        throw unavailable();
      }
      if (err instanceof Anthropic.RateLimitError) throw unavailable('Receipt scanning is busy. Please try again in a minute.');
      if (err instanceof Anthropic.APIError || err instanceof Anthropic.APIConnectionError) {
        this.log.warn(`AI request failed: ${err instanceof Anthropic.APIError ? err.status : 'connection'}`);
        throw unavailable();
      }
      throw err;
    }

    if (response.stop_reason === 'refusal' || response.stop_reason === 'max_tokens' || !response.parsed_output) {
      this.log.warn(`AI returned no usable output (stop_reason=${response.stop_reason})`);
      throw unreadable();
    }
    return response.parsed_output;
  }
}
