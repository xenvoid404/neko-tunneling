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
  XRAY_CONF_DIR: z.string().min(1),
  XRAY_ASSETS_DIR: z.string().min(1),
  XRAY_LOG_DIR: z.string().min(1),
  XRAY_API_PORT: z.coerce.number().int().positive().min(1).max(65535),
  XRAY_LOG_PATH: z.string().min(1),
  XRAY_API_PATH: z.string().min(1),
  XRAY_VMESS_PATH: z.string().min(1),
  XRAY_VLESS_PATH: z.string().min(1),
  XRAY_TROJAN_PATH: z.string().min(1),
  XRAY_OUTBOUNDS_PATH: z.string().min(1),
  XRAY_POLICY_PATH: z.string().min(1),
  XRAY_ROUTING_PATH: z.string().min(1),
  XRAY_STATS_PATH: z.string().min(1),
  VMESS_WS_PORT: z.coerce.number().int().positive().min(1).max(65535),
  VMESS_WS_PATH: z.string().min(1),
  VMESS_WS_TAG: z.string().min(1),
  VMESS_HU_PORT: z.coerce.number().int().positive().min(1).max(65535),
  VMESS_HU_PATH: z.string().min(1),
  VMESS_HU_TAG: z.string().min(1),
  VMESS_GRPC_PORT: z.coerce.number().int().positive().min(1).max(65535),
  VMESS_GRPC_PATH: z.string().min(1),
  VMESS_GRPC_TAG: z.string().min(1),
  VLESS_WS_PORT: z.coerce.number().int().positive().min(1).max(65535),
  VLESS_WS_PATH: z.string().min(1),
  VLESS_WS_TAG: z.string().min(1),
  VLESS_HU_PORT: z.coerce.number().int().positive().min(1).max(65535),
  VLESS_HU_PATH: z.string().min(1),
  VLESS_HU_TAG: z.string().min(1),
  VLESS_GRPC_PORT: z.coerce.number().int().positive().min(1).max(65535),
  VLESS_GRPC_PATH: z.string().min(1),
  VLESS_GRPC_TAG: z.string().min(1),
  TROJAN_WS_PORT: z.coerce.number().int().positive().min(1).max(65535),
  TROJAN_WS_PATH: z.string().min(1),
  TROJAN_WS_TAG: z.string().min(1),
  TROJAN_HU_PORT: z.coerce.number().int().positive().min(1).max(65535),
  TROJAN_HU_PATH: z.string().min(1),
  TROJAN_HU_TAG: z.string().min(1),
  TROJAN_GRPC_PORT: z.coerce.number().int().positive().min(1).max(65535),
  TROJAN_GRPC_PATH: z.string().min(1),
  TROJAN_GRPC_TAG: z.string().min(1),
  OVPN_SERVER_DIR: z.string().min(1),
  OVPN_SERVER_EXT_PATH: z.string().min(1),
  OVPN_SERVER_KEY_PATH: z.string().min(1),
  OVPN_SERVER_CSR_PATH: z.string().min(1),
  OVPN_SERVER_CERT_PATH: z.string().min(1),
  OVPN_CA_KEY_PATH: z.string().min(1),
  OVPN_CA_CERT_PATH: z.string().min(1),
  OVPN_DH_PEM_PATH: z.string().min(1),
  OVPN_TCP_PORT: z.coerce.number().int().positive().min(1).max(65535),
  OVPN_UDP_PORT: z.coerce.number().int().positive().min(1).max(65535),
  OVPN_TCP_SUBNET: z.string().min(1),
  OVPN_UDP_SUBNET: z.string().min(1),
  WIREPROXY_DIR: z.string().min(1),
  WIREPROXY_CONF_PATH: z.string().min(1),
  WIREPROXY_PORT: z.coerce.number().int().positive().min(1).max(65535),
  SLOWDNS_DIR: z.string().min(1),
  SLOWDNS_KEY_PATH: z.string().min(1),
  SLOWDNS_PUB_PATH: z.string().min(1),
  SLOWDNS_PORT: z.coerce.number().int().positive().min(1).max(65535),
  UDP_DIR: z.string().min(1),
  UDP_CONF_PATH: z.string().min(1),
  UDP_PORT: z.coerce.number().int().positive().min(1).max(65535),
  UDP_EXCLUDE_PORT: z.string().min(1),
  BADVPN_PORT_1: z.coerce.number().int().positive().min(1).max(65535),
  BADVPN_PORT_2: z.coerce.number().int().positive().min(1).max(65535),
  BADVPN_PORT_3: z.coerce.number().int().positive().min(1).max(65535),
  BADVPN_PORT_4: z.coerce.number().int().positive().min(1).max(65535),
  BADVPN_PORT_5: z.coerce.number().int().positive().min(1).max(65535),
  BADVPN_PORT_6: z.coerce.number().int().positive().min(1).max(65535),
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
  declare readonly XRAY_CONF_DIR: ConfigType['XRAY_CONF_DIR'];
  declare readonly XRAY_ASSETS_DIR: ConfigType['XRAY_ASSETS_DIR'];
  declare readonly XRAY_LOG_DIR: ConfigType['XRAY_LOG_DIR'];
  declare readonly XRAY_API_PORT: ConfigType['XRAY_API_PORT'];
  declare readonly XRAY_LOG_PATH: ConfigType['XRAY_LOG_PATH'];
  declare readonly XRAY_API_PATH: ConfigType['XRAY_API_PATH'];
  declare readonly XRAY_VMESS_PATH: ConfigType['XRAY_VMESS_PATH'];
  declare readonly XRAY_VLESS_PATH: ConfigType['XRAY_VLESS_PATH'];
  declare readonly XRAY_TROJAN_PATH: ConfigType['XRAY_TROJAN_PATH'];
  declare readonly XRAY_OUTBOUNDS_PATH: ConfigType['XRAY_OUTBOUNDS_PATH'];
  declare readonly XRAY_POLICY_PATH: ConfigType['XRAY_POLICY_PATH'];
  declare readonly XRAY_ROUTING_PATH: ConfigType['XRAY_ROUTING_PATH'];
  declare readonly XRAY_STATS_PATH: ConfigType['XRAY_STATS_PATH'];
  declare readonly VMESS_WS_PORT: ConfigType['VMESS_WS_PORT'];
  declare readonly VMESS_WS_PATH: ConfigType['VMESS_WS_PATH'];
  declare readonly VMESS_WS_TAG: ConfigType['VMESS_WS_TAG'];
  declare readonly VMESS_HU_PORT: ConfigType['VMESS_HU_PORT'];
  declare readonly VMESS_HU_PATH: ConfigType['VMESS_HU_PATH'];
  declare readonly VMESS_HU_TAG: ConfigType['VMESS_HU_TAG'];
  declare readonly VMESS_GRPC_PORT: ConfigType['VMESS_GRPC_PORT'];
  declare readonly VMESS_GRPC_PATH: ConfigType['VMESS_GRPC_PATH'];
  declare readonly VMESS_GRPC_TAG: ConfigType['VMESS_GRPC_TAG'];
  declare readonly VLESS_WS_PORT: ConfigType['VLESS_WS_PORT'];
  declare readonly VLESS_WS_PATH: ConfigType['VLESS_WS_PATH'];
  declare readonly VLESS_WS_TAG: ConfigType['VLESS_WS_TAG'];
  declare readonly VLESS_HU_PORT: ConfigType['VLESS_HU_PORT'];
  declare readonly VLESS_HU_PATH: ConfigType['VLESS_HU_PATH'];
  declare readonly VLESS_HU_TAG: ConfigType['VLESS_HU_TAG'];
  declare readonly VLESS_GRPC_PORT: ConfigType['VLESS_GRPC_PORT'];
  declare readonly VLESS_GRPC_PATH: ConfigType['VLESS_GRPC_PATH'];
  declare readonly VLESS_GRPC_TAG: ConfigType['VLESS_GRPC_TAG'];
  declare readonly TROJAN_WS_PORT: ConfigType['TROJAN_WS_PORT'];
  declare readonly TROJAN_WS_PATH: ConfigType['TROJAN_WS_PATH'];
  declare readonly TROJAN_WS_TAG: ConfigType['TROJAN_WS_TAG'];
  declare readonly TROJAN_HU_PORT: ConfigType['TROJAN_HU_PORT'];
  declare readonly TROJAN_HU_PATH: ConfigType['TROJAN_HU_PATH'];
  declare readonly TROJAN_HU_TAG: ConfigType['TROJAN_HU_TAG'];
  declare readonly TROJAN_GRPC_PORT: ConfigType['TROJAN_GRPC_PORT'];
  declare readonly TROJAN_GRPC_PATH: ConfigType['TROJAN_GRPC_PATH'];
  declare readonly TROJAN_GRPC_TAG: ConfigType['TROJAN_GRPC_TAG'];
  declare readonly OVPN_SERVER_DIR: ConfigType['OVPN_SERVER_DIR'];
  declare readonly OVPN_SERVER_EXT_PATH: ConfigType['OVPN_SERVER_EXT_PATH'];
  declare readonly OVPN_SERVER_KEY_PATH: ConfigType['OVPN_SERVER_KEY_PATH'];
  declare readonly OVPN_SERVER_CSR_PATH: ConfigType['OVPN_SERVER_CSR_PATH'];
  declare readonly OVPN_SERVER_CERT_PATH: ConfigType['OVPN_SERVER_CERT_PATH'];
  declare readonly OVPN_CA_KEY_PATH: ConfigType['OVPN_CA_KEY_PATH'];
  declare readonly OVPN_CA_CERT_PATH: ConfigType['OVPN_CA_CERT_PATH'];
  declare readonly OVPN_DH_PEM_PATH: ConfigType['OVPN_CA_CERT_PATH'];
  declare readonly OVPN_TCP_PORT: ConfigType['OVPN_TCP_PORT'];
  declare readonly OVPN_UDP_PORT: ConfigType['OVPN_UDP_PORT'];
  declare readonly OVPN_TCP_SUBNET: ConfigType['OVPN_TCP_SUBNET'];
  declare readonly OVPN_UDP_SUBNET: ConfigType['OVPN_UDP_SUBNET'];
  declare readonly WIREPROXY_DIR: ConfigType['WIREPROXY_DIR'];
  declare readonly WIREPROXY_CONF_PATH: ConfigType['WIREPROXY_CONF_PATH'];
  declare readonly WIREPROXY_PORT: ConfigType['WIREPROXY_PORT'];
  declare readonly SLOWDNS_DIR: ConfigType['SLOWDNS_DIR'];
  declare readonly SLOWDNS_KEY_PATH: ConfigType['SLOWDNS_KEY_PATH'];
  declare readonly SLOWDNS_PUB_PATH: ConfigType['SLOWDNS_PUB_PATH'];
  declare readonly SLOWDNS_PORT: ConfigType['SLOWDNS_PORT'];
  declare readonly UDP_DIR: ConfigType['UDP_DIR'];
  declare readonly UDP_CONF_PATH: ConfigType['UDP_CONF_PATH'];
  declare readonly UDP_PORT: ConfigType['UDP_PORT'];
  declare readonly UDP_EXCLUDE_PORT: ConfigType['UDP_EXCLUDE_PORT'];
  declare readonly BADVPN_PORT_1: ConfigType['BADVPN_PORT_1'];
  declare readonly BADVPN_PORT_2: ConfigType['BADVPN_PORT_2'];
  declare readonly BADVPN_PORT_3: ConfigType['BADVPN_PORT_3'];
  declare readonly BADVPN_PORT_4: ConfigType['BADVPN_PORT_4'];
  declare readonly BADVPN_PORT_5: ConfigType['BADVPN_PORT_5'];
  declare readonly BADVPN_PORT_6: ConfigType['BADVPN_PORT_6'];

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
