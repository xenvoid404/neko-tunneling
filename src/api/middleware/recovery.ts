import { Elysia } from 'elysia';
import { z } from 'zod';

import { ApiError } from '#lib/api-error';
import type { Logger } from '#lib/logger';

const notFound = new ApiError('NOT_FOUND');
const badRequest = new ApiError('BAD_REQUEST');
const internalError = new ApiError('INTERNAL_SERVER_ERROR');

interface ValidationError {
  validator?: { schema?: z.ZodType };
  value?: unknown;
}

export class RecoveryMiddleware {
  constructor(private readonly log: Logger) {}

  public handle() {
    return new Elysia({ name: 'recovery-middleware' })
      .onError(({ code, error, set }) => {
        this.log.error({ error }, 'Recovery Error');
        const e = this.resolve(code, error);
        set.status = e.status;
        return e.toResponse();
      })
      .as('global');
  }

  private resolve(code: number | string, error: unknown): ApiError {
    if (error instanceof ApiError) return error;
    if (code === 'NOT_FOUND') return notFound;
    if (code === 'PARSE') return badRequest;
    if (code === 'VALIDATION') return this.validation(error as ValidationError);
    return internalError;
  }
  private validation({ validator, value }: ValidationError): ApiError {
    const parsed = validator?.schema?.safeParse(value);
    const isBadRequest = !parsed || parsed.success || parsed.error.issues.some((i) => i.code === 'unrecognized_keys');
    if (isBadRequest) return badRequest;

    const { formErrors, fieldErrors } = z.flattenError(parsed.error);
    return formErrors.length ? badRequest : new ApiError('VALIDATION_ERRORS', { fields: fieldErrors });
  }
}
