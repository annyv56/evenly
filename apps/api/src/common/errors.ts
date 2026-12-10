import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Every API error has a stable machine-readable `code` and a friendly, non-technical `message`.
 * Details for debugging go to logs, never to the client.
 */
export class AppError extends HttpException {
  constructor(status: HttpStatus, public readonly code: string, message: string, public readonly details?: Record<string, unknown>) {
    super({ code, message, ...(details ? { details } : {}) }, status);
  }
}

export const Errors = {
  badRequest: (code: string, message: string, details?: Record<string, unknown>) => new AppError(HttpStatus.BAD_REQUEST, code, message, details),
  unauthenticated: () => new AppError(HttpStatus.UNAUTHORIZED, 'UNAUTHENTICATED', 'Please sign in to continue.'),
  forbidden: (code = 'FORBIDDEN', message = "You don't have access to this.") => new AppError(HttpStatus.FORBIDDEN, code, message),
  /** Used instead of 403 for resources the caller may not even know exist (prevents IDOR probing). */
  notFound: (what = 'This item') => new AppError(HttpStatus.NOT_FOUND, 'NOT_FOUND', `${what} could not be found.`),
  conflict: (code: string, message: string) => new AppError(HttpStatus.CONFLICT, code, message),
  gone: (code: string, message: string) => new AppError(HttpStatus.GONE, code, message),
  tooMany: (message = 'Too many attempts. Please wait a little and try again.') => new AppError(HttpStatus.TOO_MANY_REQUESTS, 'RATE_LIMITED', message),
};
