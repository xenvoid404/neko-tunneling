import { z } from 'zod';

export const ConfigSchema = z.object({
  DB_URL: z.string().min(1),
});

const clean = Object.fromEntries(Object.entries(Bun.env).filter(([_, v]) => v !== undefined && v.trim() !== ''));
const parsed = ConfigSchema.safeParse(clean);
if (!parsed.success) throw new Error(`env tidak valid:\n${z.prettifyError(parsed.error)}`);
const env = parsed.data;

export class Config {
  public static readonly DB_URL = env.DB_URL;
}
