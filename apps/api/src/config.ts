import { z } from 'zod';

export const ConfigSchema = z.object({
  APP_URL: z.string().min(1),
  APP_PORT: z.coerce.number().int().positive().min(1).max(65535).default(3000),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('debug'),
  DB_URL: z.string().min(1),
});

export type ConfigType = z.infer<typeof ConfigSchema>;

// eslint-disable-next-line @typescript-eslint/no-empty-object-type, @typescript-eslint/no-unsafe-declaration-merging
export interface Config extends ConfigType {}

// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging
export class Config {
  constructor(env: Record<string, string | undefined> = Bun.env) {
    const clean = Object.fromEntries(Object.entries(env).filter(([_, v]) => v !== undefined && v.trim() !== ''));
    const parsed = ConfigSchema.safeParse(clean);
    if (!parsed.success) throw new Error(`env tidak valid:\n${z.prettifyError(parsed.error)}`);
    Object.assign(this, parsed.data);
  }
}
