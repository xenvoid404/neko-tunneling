import { z } from 'zod';

export const ERRORS = {
  BAD_REQUEST: { status: 400, message: 'Data permintaan tidak valid' },
  FORBIDDEN: { status: 403, message: 'Akses ditolak' },
  INTERNAL_SERVER_ERROR: { status: 500, message: 'Kesalahan server internal' },
  NOT_FOUND: { status: 404, message: 'Rute tidak ditemukan' },
  UNAUTHORIZED: { status: 401, message: 'Harap login terlebih dahulu' },
  VALIDATION_ERRORS: { status: 422, message: 'Validasi permintaan gagal' },
} as const satisfies Record<string, { status: number; message: string }>;

export type ErrorCode = keyof typeof ERRORS;
type ErrorStatus = (typeof ERRORS)[ErrorCode]['status'];
type CodesOf<S extends ErrorStatus> = {
  [K in ErrorCode]: (typeof ERRORS)[K]['status'] extends S ? K : never;
}[ErrorCode];

const BaseErrorSchema = { success: z.literal(false), message: z.string() };
const ErrorSchema = <S extends ErrorStatus>(status: S) => {
  const codes = (Object.keys(ERRORS) as ErrorCode[]).filter((c) => ERRORS[c].status === status);
  const code = z.enum(codes as [CodesOf<S>, ...CodesOf<S>[]]);

  return status === 422
    ? z.strictObject({ ...BaseErrorSchema, code, errors: z.record(z.string(), z.array(z.string())) })
    : z.strictObject({ ...BaseErrorSchema, code });
};

const statuses = [...new Set(Object.values(ERRORS).map((e) => e.status))] as ErrorStatus[];
export const errorResponses = Object.fromEntries(statuses.map((s) => [s, ErrorSchema(s)])) as unknown as {
  [S in ErrorStatus]: ReturnType<typeof ErrorSchema<S>>;
};

export type ErrorResponse = {
  success: false;
  code: ErrorCode;
  message: string;
  errors?: Record<string, string[]>;
};

const BaseOkSchema = { success: z.literal(true), code: z.literal('OK'), message: z.string() };
export const OkSchema = <T extends z.ZodType>(data: T) => z.strictObject({ ...BaseOkSchema, data });
