import { z } from 'zod';

const ConfigSchema = z.object({
  APP_KEY: z.string().min(1),
  APP_DOMAIN: z.string().min(1),
  APP_PORT: z.coerce.number().int().positive().min(1).max(65535).default(3000),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('debug'),
  DB_URL: z.string().min(1),
});

type ConfigType = z.infer<typeof ConfigSchema>;

export class Config implements ConfigType {
  declare readonly APP_KEY: ConfigType['APP_KEY'];
  declare readonly APP_DOMAIN: ConfigType['APP_DOMAIN'];
  declare readonly APP_PORT: ConfigType['APP_PORT'];
  declare readonly LOG_LEVEL: ConfigType['LOG_LEVEL'];
  declare readonly DB_URL: ConfigType['DB_URL'];

  constructor(env: Record<string, string | undefined> = Bun.env) {
    const clean = Object.fromEntries(Object.entries(env).filter(([_, v]) => v !== undefined && v.trim() !== ''));
    const parsed = ConfigSchema.safeParse(clean);
    if (!parsed.success) throw new Error(`env tidak valid:\n${z.prettifyError(parsed.error)}`);
    Object.assign(this, parsed.data);
  }
}
