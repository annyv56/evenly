import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';

/**
 * Clients get a friendly message and an error id. Stack traces and internals go to logs only.
 * Request bodies are never logged (they can contain phone numbers and amounts).
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('HTTP');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'object' && body && 'code' in body) return res.status(status).json(body);
      const message = status === HttpStatus.TOO_MANY_REQUESTS ? 'Too many requests. Please wait a moment and try again.' : status === HttpStatus.NOT_FOUND ? 'Not found.' : 'Something went wrong with that request.';
      const code = status === HttpStatus.TOO_MANY_REQUESTS ? 'RATE_LIMITED' : status === HttpStatus.NOT_FOUND ? 'NOT_FOUND' : 'BAD_REQUEST';
      return res.status(status).json({ code, message });
    }

    const errorId = randomUUID();
    this.logger.error(`[${errorId}] ${req.method} ${req.route?.path ?? req.path}: ${exception instanceof Error ? exception.stack : String(exception)}`);
    return res.status(500).json({ code: 'INTERNAL', message: 'Something went wrong on our side. Please try again.', errorId });
  }
}
