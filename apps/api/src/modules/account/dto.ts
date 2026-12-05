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
  password: z
    .string('password harus berupa teks')
    .trim()
    .toLowerCase()
    .min(3, 'password minimal 3 karakter')
    .max(20, 'password maksimal 20 karakter')
    .refine((val) => /^[a-z0-9]+$/.test(val), { message: 'password hanya boleh berisi huruf kecil dan angka' })
    .optional(),
  limitIp: z.coerce.number('limit ip harus berupa amgka').int().min(0, 'limit ip minimal 0').default(0),
  limitQuota: z.coerce.number('limit kuota harus berupa amgka').int().min(0, 'limit quota minimal 0').optional(),
  expired: z.coerce.number('expired harus berupa angka').int().min(1, 'expired minimal 1 hari'),
});

export const TrialRequestSchema = z.strictObject({
  expired: z.coerce.number('expired harus berupa angka').int().min(1, 'expired minimal 1 menit'),
});

export const SshResponseSchema = OkSchema(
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
    payload: z.strictObject({
      cdn: z.string(),
      withpath: z.string(),
    }),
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

export type CreateRequest = z.infer<typeof CreateRequestSchema>;
export type TrialRequest = z.infer<typeof TrialRequestSchema>;
export type SshResponse = z.infer<typeof SshResponseSchema>;

export type RenewRequest = z.infer<typeof RenewRequestSchema>;
