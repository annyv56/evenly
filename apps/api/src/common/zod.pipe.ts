import { PipeTransform } from '@nestjs/common';
import type { ZodType } from 'zod';
import { Errors } from './errors.ts';

export class ZodPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}
  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      const first = result.error.issues[0];
      throw Errors.badRequest('VALIDATION_FAILED', first?.message ?? 'Please check the details and try again.', {
        fields: result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return result.data;
  }
}
