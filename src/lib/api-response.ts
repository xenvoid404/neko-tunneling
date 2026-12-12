import { z } from 'zod';

export const ERRORS = {
  BAD_REQUEST: { status: 400, message: 'Data permintaan tidak valid' },
  CONFLICT: { status: 409, message: 'Terjadi konflik internal' },
  INTERNAL_SERVER_ERROR: { status: 500, message: 'Kesalahan server internal' },
  NOT_FOUND: { status: 404, message: 'Rute tidak ditemukan' },
  UNAUTHORIZED: { status: 401, message: 'Tidak terautentikasi' },
  VALIDATION_ERRORS: { status: 422, message: 'Validasi permintaan gagal' },
} as const satisfies Record<string, { status: number; message: string }>;

export type ErrorCode = keyof typeof ERRORS;

const BaseErrorSchema = { success: z.literal(false), message: z.string() };
export const ErrorSchema = {
  400: z.strictObject({ ...BaseErrorSchema, code: z.literal('BAD_REQUEST') }),
  401: z.strictObject({ ...BaseErrorSchema, code: z.literal('UNAUTHORIZED') }),
  404: z.strictObject({ ...BaseErrorSchema, code: z.literal('NOT_FOUND') }),
  409: z.strictObject({ ...BaseErrorSchema, code: z.literal('CONFLICT') }),
  422: z.strictObject({
    ...BaseErrorSchema,
    code: z.literal('VALIDATION_ERRORS'),
    errors: z.record(z.string(), z.array(z.string())),
  }),
  500: z.strictObject({ ...BaseErrorSchema, code: z.literal('INTERNAL_SERVER_ERROR') }),
};

const BaseOkSchema = { success: z.literal(true), code: z.literal('OK'), message: z.string() };
export const OkNoDataSchema = z.strictObject(BaseOkSchema);
export const OkSchema = <T extends z.ZodType>(data: T) => z.strictObject({ ...BaseOkSchema, data });

export type ErrorResponse = {
  success: false;
  code: ErrorCode;
  message: string;
  errors?: Record<string, string[]>;
};
