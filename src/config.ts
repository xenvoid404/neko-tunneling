import fs from 'node:fs';
import util from 'node:util';

import { z } from 'zod';

const ConfigSchema = z.object({
  APP_DOMAIN: z.string().min(1),
  APP_NAMESERVER: z.string().min(1),
  APP_IP: z.string().min(1),
  APP_CITY: z.string().min(1),
  APP_ISP: z.string().min(1),
  API_PORT: z.coerce.number().int().positive().min(1).max(65535),
  API_TOKEN: z.string().min(1),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']),
  DB_DIR: z.string().min(1),
  DB_PATH: z.string().min(1),
  DROPBEAR_PORT_1: z.coerce.number().int().positive().min(1).max(65535),
  DROPBEAR_PORT_2: z.coerce.number().int().positive().min(1).max(65535),
  DROPBEAR_PORT_3: z.coerce.number().int().positive().min(1).max(65535),
  DROPBEAR_TARBALL_DIR: z.string().min(1),
  DROPBEAR_2018_PATH: z.string().min(1),
  DROPBEAR_2019_PATH: z.string().min(1),
  DROPBEAR_2020_PATH: z.string().min(1),
  DROPBEAR_2022_PATH: z.string().min(1),
  DROPBEAR_2024_PATH: z.string().min(1),
  DROPBEAR_2025_PATH: z.string().min(1),
  DROPBEAR_2026_PATH: z.string().min(1),
  BANNER_PATH: z.string().min(1),
  OPENSSH_PORT_1: z.coerce.number().int().positive().min(1).max(65535),
  WEBSOCKET_DROPBEAR_PORT: z.coerce.number().int().positive().min(1).max(65535),
  WEBSOCKET_OPENSSH_PORT: z.coerce.number().int().positive().min(1).max(65535),
});

type ConfigType = z.infer<typeof ConfigSchema>;

export class Config implements ConfigType {
  private readonly regex = /(\\)?\$(?:\{([A-Za-z_][A-Za-z0-9_]*)(?::?-([^}]*))?\}|([A-Za-z_][A-Za-z0-9_]*))/g;

  declare readonly APP_DOMAIN: ConfigType['APP_DOMAIN'];
  declare readonly APP_NAMESERVER: ConfigType['APP_NAMESERVER'];
  declare readonly APP_IP: ConfigType['APP_IP'];
  declare readonly APP_CITY: ConfigType['APP_CITY'];
  declare readonly APP_ISP: ConfigType['APP_ISP'];
  declare readonly API_PORT: ConfigType['API_PORT'];
  declare readonly API_TOKEN: ConfigType['API_TOKEN'];
  declare readonly LOG_LEVEL: ConfigType['LOG_LEVEL'];
  declare readonly DB_DIR: ConfigType['DB_DIR'];
  declare readonly DB_PATH: ConfigType['DB_PATH'];
  declare readonly DROPBEAR_PORT_1: ConfigType['DROPBEAR_PORT_1'];
  declare readonly DROPBEAR_PORT_2: ConfigType['DROPBEAR_PORT_2'];
  declare readonly DROPBEAR_PORT_3: ConfigType['DROPBEAR_PORT_3'];
  declare readonly DROPBEAR_TARBALL_DIR: ConfigType['DROPBEAR_TARBALL_DIR'];
  declare readonly DROPBEAR_2018_PATH: ConfigType['DROPBEAR_2018_PATH'];
  declare readonly DROPBEAR_2019_PATH: ConfigType['DROPBEAR_2019_PATH'];
  declare readonly DROPBEAR_2020_PATH: ConfigType['DROPBEAR_2020_PATH'];
  declare readonly DROPBEAR_2022_PATH: ConfigType['DROPBEAR_2022_PATH'];
  declare readonly DROPBEAR_2024_PATH: ConfigType['DROPBEAR_2024_PATH'];
  declare readonly DROPBEAR_2025_PATH: ConfigType['DROPBEAR_2025_PATH'];
  declare readonly DROPBEAR_2026_PATH: ConfigType['DROPBEAR_2026_PATH'];
  declare readonly BANNER_PATH: ConfigType['BANNER_PATH'];
  declare readonly OPENSSH_PORT_1: ConfigType['OPENSSH_PORT_1'];
  declare readonly WEBSOCKET_DROPBEAR_PORT: ConfigType['WEBSOCKET_DROPBEAR_PORT'];
  declare readonly WEBSOCKET_OPENSSH_PORT: ConfigType['WEBSOCKET_OPENSSH_PORT'];

  constructor(private readonly path: string) {
    const raw = util.parseEnv(fs.readFileSync(this.path, 'utf-8')) as Record<string, string>;
    const vars: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw)) {
      const val = this.expand(v, vars);
      if (val.trim() !== '') vars[k] = val;
    }

    const parsed = ConfigSchema.safeParse(vars);
    if (!parsed.success) throw new Error(`env tidak valid:\n${z.prettifyError(parsed.error)}`);
    Object.assign(this, parsed.data);
  }

  private expand(val: string, vars: Record<string, string>): string {
    return val.replace(this.regex, (m, esc, braced, def, bare) => {
      if (esc) return m.slice(1);
      const v = vars[braced ?? bare];
      return v ? v : def !== undefined ? this.expand(def, vars) : '';
    });
  }
}
