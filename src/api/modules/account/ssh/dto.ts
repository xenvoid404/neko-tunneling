import { z } from 'zod';

import { OkSchema } from '#lib/api-response';

export const CreateRequestSchema = z.strictObject({
  username: z
    .string('username harus berupa teks')
    .trim()
    .toLowerCase()
    .min(3, 'username minimal 3 karakter')
    .max(20, 'username maksimal 20 karakter')
    .refine((val) => /^[a-z_]/.test(val), { message: 'username harus diawali huruf kecil' })
    .refine((val) => /^[a-z0-9_-]+$/.test(val), { message: 'username hanya boleh berisi huruf kecil dan angka' }),
  password: z
    .string('password harus berupa teks')
    .trim()
    .toLowerCase()
    .min(3, 'password minimal 3 karakter')
    .max(20, 'password maksimal 20 karakter')
    .refine((val) => /^[a-z0-9]+$/.test(val), { message: 'password hanya boleh berisi huruf kecil dan angka' }),
  limitIp: z.coerce.number('limit ip harus berupa amgka').int().min(0, 'limit ip minimal 0').default(0),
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
    nameserver: z.string(),
    pubkey: z.string(),
    username: z.string(),
    password: z.string(),
    expired: z.string(),
    port: z.strictObject({
      tls: z.array(z.string()),
      ntls: z.array(z.string()),
      ovpntcp: z.array(z.string()),
      ovpnudp: z.array(z.string()),
      slowdns: z.array(z.string()),
      udpcustom: z.array(z.string()),
      udpgw: z.array(z.string()),
    }),
    payload: z.string(),
  }),
);

export const RenewRequestSchema = z.strictObject({
  username: z
    .string('username harus berupa teks')
    .trim()
    .toLowerCase()
    .min(3, 'username minimal 3 karakter')
    .max(20, 'username maksimal 20 karakter')
    .refine((val) => /^[a-z_]/.test(val), { message: 'username harus diawali huruf kecil' })
    .refine((val) => /^[a-z0-9_-]+$/.test(val), { message: 'username hanya boleh berisi huruf kecil dan angka' }),
  expired: z.coerce.number('expired harus berupa angka').int().min(1, 'expired minimal 1 hari'),
});

export const RenewResponseSchema = OkSchema(
  z.strictObject({
    username: z.string(),
    from: z.string(),
    to: z.string(),
  }),
);

export const DeleteParamSchema = z.strictObject({
  username: z
    .string('username harus berupa teks')
    .trim()
    .toLowerCase()
    .min(3, 'username minimal 3 karakter')
    .max(20, 'username maksimal 20 karakter')
    .refine((val) => /^[a-z_]/.test(val), { message: 'username harus diawali huruf kecil' })
    .refine((val) => /^[a-z0-9_-]+$/.test(val), { message: 'username hanya boleh berisi huruf kecil dan angka' }),
});

export type CreateRequest = z.infer<typeof CreateRequestSchema>;
export type TrialRequest = z.infer<typeof TrialRequestSchema>;
export type CreateResponse = z.infer<typeof CreateResponseSchema>;

export type RenewRequest = z.infer<typeof RenewRequestSchema>;
export type RenewResponse = z.infer<typeof RenewResponseSchema>;

export type DeleteParam = z.infer<typeof DeleteParamSchema>;
