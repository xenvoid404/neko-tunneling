import { ERRORS } from './api-response';
import type { ErrorCode, ErrorResponse } from './api-response';

interface Options {
  message?: string;
  fields?: ErrorResponse['errors'];
  cause?: unknown;
}

export class AppError extends Error {
  public readonly status: number;
  public readonly fields?: Options['fields'];

  constructor(
    public readonly code: ErrorCode,
    options: Options = {},
  ) {
    super(options.message ?? ERRORS[code].message, { cause: options.cause });
    this.name = 'AppError';
    this.status = ERRORS[code].status;
    this.fields = options.fields;
  }

  public toResponse(): ErrorResponse {
    return {
      success: false,
      code: this.code,
      message: this.message,
      ...(this.fields && { errors: this.fields }),
    };
  }
}
