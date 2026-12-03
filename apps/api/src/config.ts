import { z } from 'zod';

const ConfigSchema = z.object({
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('debug'),
  DB_URL: z.string().min(1),
});

type ConfigType = z.infer<typeof ConfigSchema>;

export class Config implements ConfigType {
  declare readonly LOG_LEVEL: ConfigType['LOG_LEVEL'];
  declare readonly DB_URL: ConfigType['DB_URL'];

  constructor(env: Record<string, string | undefined> = Bun.env) {
    const clean = Object.fromEntries(Object.entries(env).filter(([_, v]) => v !== undefined && v.trim() !== ''));
    const parsed = ConfigSchema.safeParse(clean);
    if (!parsed.success) throw new Error(`env tidak valid:\n${z.prettifyError(parsed.error)}`);
    Object.assign(this, parsed.data);
  }
}
