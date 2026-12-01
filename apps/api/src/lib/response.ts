export const ERRORS = {
  BAD_REQUEST: { status: 400, message: 'Data permintaan tidak valid' },
  INTERNAL_SERVER_ERROR: { status: 500, message: 'Kesalahan server internal' },
  NOT_FOUND: { status: 404, message: 'Rute tidak ditemukan' },
  UNAUTHORIZED: { status: 401, message: 'Tidak terautentikasi' },
  VALIDATION_ERRORS: { status: 422, message: 'Validasi permintaan gagal' },
} as const satisfies Record<string, { status: number; message: string }>;

export type ErrorCode = keyof typeof ERRORS;

export type ErrorResponse = {
  success: false;
  code: ErrorCode;
  message: string;
  errors?: Record<string, string[]>;
};
