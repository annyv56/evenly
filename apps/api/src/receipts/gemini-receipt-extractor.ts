import { ApiError, FinishReason, GoogleGenAI } from '@google/genai';
import { Logger } from '@nestjs/common';
import { z } from 'zod';
import type { AppConfig } from '../config/config.ts';
import { AppError } from '../common/errors.ts';
import { RECEIPT_SYSTEM_PROMPT, ReceiptExtractionSchema, type ReceiptExtraction } from './receipt.schema.ts';
import { unavailable, unreadable, type ReceiptExtractor, type ReceiptMediaType } from './receipt-extractor.ts';

// The same schema the Anthropic adapter uses, as JSON Schema for Gemini's structured output.
const RESPONSE_JSON_SCHEMA = (() => {
  const { $schema: _ignored, ...schema } = z.toJSONSchema(ReceiptExtractionSchema) as Record<string, unknown>;
  return schema;
})();

/** Calls the Gemini API with a schema-constrained JSON response, then re-validates it with zod. */
export class GeminiReceiptExtractor implements ReceiptExtractor {
  private readonly client: GoogleGenAI;
  private readonly log = new Logger('ReceiptExtractor');
  readonly model: string;
  private readonly models: string[];

  constructor(config: AppConfig) {
    this.model = config.AI_MODEL;
    this.models = [config.AI_MODEL, config.AI_FALLBACK_MODEL].filter((m, i, all) => m !== 'none' && all.indexOf(m) === i);
    this.client = new GoogleGenAI({
      apiKey: config.AI_API_KEY,
      httpOptions: { timeout: 60_000, retryOptions: { attempts: 2 }, ...(config.AI_BASE_URL ? { baseUrl: config.AI_BASE_URL } : {}) },
    });
  }

  async extract(file: { data: Buffer; mediaType: ReceiptMediaType }): Promise<ReceiptExtraction> {
    for (const [i, model] of this.models.entries()) {
      try {
        return await this.extractWith(model, file);
      } catch (err) {
        // Overloaded or rate-limited: try the next model; anything else is final.
        const busy = err instanceof ApiError && (err.status === 429 || err.status >= 500);
        if (!busy || i === this.models.length - 1) throw this.toAppError(err);
        this.log.warn(`AI model ${model} busy (${(err as ApiError).status}); trying ${this.models[i + 1]}`);
      }
    }
    throw unavailable();
  }

  private toAppError(err: unknown) {
    if (err instanceof AppError) return err; // already a user-facing error (e.g. unreadable output)
    if (!(err instanceof ApiError)) {
      this.log.warn(`AI request failed: ${err instanceof Error ? err.name : 'unknown'}`);
      return unavailable();
    }
    if (err.status === 400) {
      this.log.warn('AI request rejected: 400');
      return unreadable();
    }
    if (err.status === 401 || err.status === 403) {
      this.log.error('AI credentials were rejected; check AI_API_KEY.');
      return unavailable();
    }
    if (err.status === 429) return unavailable('Receipt scanning is busy. Please try again in a minute.');
    this.log.warn(`AI request failed: ${err.status}`);
    return unavailable();
  }

  private async extractWith(model: string, file: { data: Buffer; mediaType: ReceiptMediaType }): Promise<ReceiptExtraction> {
    const response = await this.client.models.generateContent({
      model,
      contents: [
        {
          role: 'user',
          parts: [{ inlineData: { mimeType: file.mediaType, data: file.data.toString('base64') } }, { text: 'Extract the fields from this receipt.' }],
        },
      ],
      config: {
        systemInstruction: RECEIPT_SYSTEM_PROMPT,
        responseMimeType: 'application/json',
        responseJsonSchema: RESPONSE_JSON_SCHEMA,
        temperature: 0,
      },
    });

    const finish = response.candidates?.[0]?.finishReason;
    if (response.promptFeedback?.blockReason || (finish && finish !== FinishReason.STOP)) {
      this.log.warn(`AI returned no usable output (finish=${finish ?? 'none'}, block=${response.promptFeedback?.blockReason ?? 'none'})`);
      throw unreadable();
    }
    let json: unknown;
    try {
      json = JSON.parse(response.text ?? '');
    } catch {
      this.log.warn('AI returned invalid JSON');
      throw unreadable();
    }
    // Never trust the shape blindly: validate against the same schema.
    const parsed = ReceiptExtractionSchema.safeParse(json);
    if (!parsed.success) {
      this.log.warn('AI output did not match the receipt schema');
      throw unreadable();
    }
    return parsed.data;
  }
}
