import { z } from 'zod';

import { OkSchema } from '#lib/response';

export const CreateRequestSchema = z.strictObject({
  username: z
    .string('username harus berupa teks')
    .trim()
    .toLowerCase()
    .min(3, 'username minimal 3 karakter')
    .max(20, 'username maksimal 20 karakter')
    .refine((val) => /^[a-z_]/.test(val), { message: 'username harus diawali huruf kecil' })
    .refine((val) => /^[a-z0-9_-]+$/.test(val), { message: 'username hanya boleh berisi huruf kecil dan angka' }),
  limitIp: z.coerce.number('limit ip harus berupa amgka').int().min(0, 'limit ip minimal 0'),
  limitQuota: z.coerce.number('limit kuota harus berupa amgka').int().min(0, 'limit quota minimal 0'),
  expired: z.coerce.number('expired harus berupa angka').int().min(1, 'expired minimal 1 hari'),
});

export const TrialRequestSchema = z.strictObject({
  expired: z.coerce.number('expired harus berupa angka').int().min(1, 'expired minimal 1 menit'),
});

export const CreateResponseSchema = OkSchema(
  z.strictObject({
    isp: z.string(),
    city: z.string(),
    hostname: z.string(),
    username: z.string(),
    password: z.string(),
    expired: z.string(),
    port: z.strictObject({
      tls: z.array(z.string()),
      ntls: z.array(z.string()),
    }),
    path: z.strictObject({
      ws: z.string(),
      hu: z.string(),
      grpc: z.string(),
    }),
    link: z.strictObject({
      tls: z.string(),
      ntls: z.string(),
      hutls: z.string(),
      huntls: z.string(),
      grpc: z.string(),
    }),
  }),
);

export type CreateRequest = z.infer<typeof CreateRequestSchema>;
export type TrialRequest = z.infer<typeof TrialRequestSchema>;
export type CreateResponse = z.infer<typeof CreateResponseSchema>;
