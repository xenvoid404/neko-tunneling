import { Elysia } from 'elysia';
import { z } from 'zod';

import { AppError } from '#lib/error';
import type { Logger } from '#lib/logger';
import type { ErrorResponse } from '#lib/response';

const notFound = new AppError('NOT_FOUND');
const badRequest = new AppError('BAD_REQUEST');
const internalError = new AppError('INTERNAL_SERVER_ERROR');

interface ValidationError {
  validator?: { schema?: z.ZodType };
  value?: unknown;
}

export class RecoveryMiddleware {
  constructor(private readonly log: Logger) {}

  public handle() {
    return new Elysia({ name: 'recovery-middleware' })
      .onError(({ code, error, set }): ErrorResponse => {
        this.log.error({ error }, 'Recovery Error');
        const e = this.resolve(code, error);
        set.status = e.status;
        return e.toResponse();
      })
      .as('global');
  }

  private resolve(code: number | string, error: unknown): AppError {
    if (error instanceof AppError) return error;
    if (code === 'NOT_FOUND') return notFound;
    if (code === 'PARSE') return badRequest;
    if (code === 'VALIDATION') return this.validation(error as ValidationError);
    return internalError;
  }

  private validation({ validator, value }: ValidationError): AppError {
    const parsed = validator?.schema?.safeParse(value);
    const isBadRequest = !parsed || parsed.success || parsed.error.issues.some((i) => i.code === 'unrecognized_keys');
    if (isBadRequest) return badRequest;

    const { formErrors, fieldErrors } = z.flattenError(parsed.error);
    return formErrors.length ? badRequest : new AppError('VALIDATION_ERRORS', { fields: fieldErrors });
  }
}
