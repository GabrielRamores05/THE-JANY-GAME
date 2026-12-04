import { ZodError } from 'zod';
import { ConflictError, NotFoundError } from './repositories/projectRepository.ts';

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/** Convert any thrown error into a safe, user-readable API error (no stack traces or paths). */
export function toHttpError(e: unknown): HttpError {
  if (e instanceof HttpError) return e;
  if (e instanceof ConflictError) return new HttpError(409, 'CONFLICT', e.message, { currentRevision: e.current });
  if (e instanceof NotFoundError) return new HttpError(404, 'NOT_FOUND', e.message);
  if (e instanceof ZodError)
    return new HttpError(
      422,
      'VALIDATION',
      'Some fields are not valid.',
      e.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    );
  const msg = e instanceof Error ? e.message : String(e);
  if (/FOREIGN KEY constraint failed/i.test(msg))
    return new HttpError(409, 'IN_USE_OR_BROKEN_REFERENCE', 'This item is still used elsewhere, or refers to something that does not exist. Remove or replace the reference first.');
  if (/UNIQUE constraint failed/i.test(msg)) return new HttpError(409, 'DUPLICATE', 'An item with this ID or position already exists.');
  if (/CHECK constraint failed/i.test(msg)) return new HttpError(422, 'VALIDATION', 'A value is outside the allowed range.');
  // Framework-level client errors (malformed/empty JSON body, wrong content type, body too large…) keep their 4xx status.
  const sc = (e as { statusCode?: unknown })?.statusCode;
  if (typeof sc === 'number' && sc >= 400 && sc < 500) return new HttpError(sc, 'BAD_REQUEST', msg);
  return new HttpError(500, 'INTERNAL', 'Unexpected error. Your previous saved version is unchanged.');
}
