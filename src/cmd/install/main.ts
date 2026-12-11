import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';

import badVpnUdpgwBin from '#assets/badvpn/badvpn-udpgw' with { type: 'file' };
import badVpnUdpgwSvc from '#assets/badvpn/badvpn-udpgw.service' with { type: 'text' };
import dropbearConf from '#assets/dropbear/dropbear' with { type: 'text' };
import dropbear2018 from '#assets/dropbear/tarballs/2018.tar.gz' with { type: 'file' };
import dropbear2019 from '#assets/dropbear/tarballs/2019.tar.gz' with { type: 'file' };
import dropbear2020 from '#assets/dropbear/tarballs/2020.tar.gz' with { type: 'file' };
import dropbear2022 from '#assets/dropbear/tarballs/2022.tar.gz' with { type: 'file' };
import dropbear2024 from '#assets/dropbear/tarballs/2024.tar.gz' with { type: 'file' };
import dropbear2025 from '#assets/dropbear/tarballs/2025.tar.gz' with { type: 'file' };
import dropbear2026 from '#assets/dropbear/tarballs/2026.tar.gz' with { type: 'file' };
import openvpnConf from '#assets/openvpn/openvpn.conf' with { type: 'text' };
import slowDnsBin from '#assets/slowdns/slowdns' with { type: 'file' };
import slowDnsSvc from '#assets/slowdns/slowdns.service' with { type: 'text' };
import envConf from '#assets/sovrin/.env' with { type: 'text' };
import issueNet from '#assets/ssh/issue.net' with { type: 'text' };
import sysctlConf from '#assets/sysctl/99-nekotun.conf' with { type: 'text' };
import udpCustomConf from '#assets/udp-custom/config.json.tpl' with { type: 'text' };
import udpCustomBin from '#assets/udp-custom/udp-custom' with { type: 'file' };
import udpCustomSvc from '#assets/udp-custom/udp-custom.service' with { type: 'text' };
import websocketBin from '#assets/websocket/websocket' with { type: 'file' };
import websocketSvc from '#assets/websocket/websocket.service' with { type: 'text' };
import websocketYml from '#assets/websocket/websocket.yml' with { type: 'text' };
import warpConf from '#assets/wireproxy/warp.conf' with { type: 'text' };
import wgcfBin from '#assets/wireproxy/wgcf' with { type: 'file' };
import wireproxyBin from '#assets/wireproxy/wireproxy' with { type: 'file' };
import wireproxySvc from '#assets/wireproxy/wireproxy.service' with { type: 'text' };
import xrayLogConf from '#assets/xray/000-log.json.tpl' with { type: 'text' };
import xrayApiConf from '#assets/xray/001-api.json.tpl' with { type: 'text' };
import xrayVmessConf from '#assets/xray/002-vmess.json.tpl' with { type: 'text' };
import xrayVlessConf from '#assets/xray/003-vless.json.tpl' with { type: 'text' };
import xrayTrojanConf from '#assets/xray/004-trojan.json.tpl' with { type: 'text' };
import xrayOutboundsConf from '#assets/xray/005-outbounds.json.tpl' with { type: 'text' };
import xrayPolicyConf from '#assets/xray/006-policy.json.tpl' with { type: 'text' };
import xrayRoutingConf from '#assets/xray/007-routing.json.tpl' with { type: 'text' };
import xrayStatsConf from '#assets/xray/008-stats.json.tpl' with { type: 'text' };
import xrayGeoip from '#assets/xray/geoip.dat' with { type: 'file' };
import xrayGeosite from '#assets/xray/geosite.dat' with { type: 'file' };
import xrayBin from '#assets/xray/xray' with { type: 'file' };
import xraySvc from '#assets/xray/xray.service' with { type: 'text' };
import { Config } from '#config';
import { CliLogger } from '#lib/logger';
import { FileManager } from '#utils/file-manager';
import { System } from '#utils/system';
import { Systemctl } from '#utils/systemctl';

class Context {
  private _cfg?: Config;
  set cfg(c: Config) {
    this._cfg = c;
  }
  get cfg(): Config {
    if (!this._cfg) CliLogger.Die('Gagal memuat config');
    return this._cfg;
  }
}

interface Step {
  run(ctx: Context): void | Promise<void>;
}

class CheckRoot implements Step {
  public run(): void {
    CliLogger.Info('Cek akses root');
    if (process.getuid?.() !== 0) CliLogger.Die('Harap jalankan sebagai root');
    CliLogger.Ok('Akses root terverifikasi');
  }
}

class CheckArch implements Step {
  public run(): void {
    CliLogger.Info('Cek arsitektur CPU');
    if (process.arch !== 'x64')
      CliLogger.Die(`Arsitektur ${process.arch} tidak didukung. Script ini hanya untuk amd64.`);
    CliLogger.Ok('Arsitektur CPU didukung');
  }
}

class CheckVirt implements Step {
  public async run(): Promise<void> {
    CliLogger.Info('Cek jenis virtualisasi');
    const virt = (await Bun.$`systemd-detect-virt`.nothrow().text()).trim();
    if (virt !== 'kvm') CliLogger.Die(`Terdeteksi virtualisasi ${virt || 'none'}, hanya KVM yang didukung.`);
    CliLogger.Ok('Virtualisasi didukung');
  }
}

class CheckOS implements Step {
  private readonly minOsVersion: Record<string, number> = { debian: 12, ubuntu: 24 };

  public async run(): Promise<void> {
    CliLogger.Info('Cek sistem operasi');

    const file = Bun.file('/etc/os-release');
    if (!(await file.exists())) CliLogger.Die('Tidak bisa mendeteksi sistem operasi');

    const text = await file.text();
    const regex = /^(\w+)=["']?([^"'\n]*)/gm;
    const vars = Object.fromEntries(Array.from(text.matchAll(regex), (m) => [m[1]!, m[2]!] as const));
    const id = vars.ID ?? '';
    const version = vars.VERSION_ID ?? '';

    const min = this.minOsVersion[id];
    if (!min) CliLogger.Die(`OS tidak didukung: ${id}`);
    else if ((parseInt(version, 10) || 0) < min) CliLogger.Die(`Butuh ${id} ${min}+, ini ${version}.`);

    CliLogger.Ok(`${id} ${version} didukung.`);
  }
}

class CheckInternet implements Step {
  public async run(): Promise<void> {
    CliLogger.Info('Cek koneksi internet');
    if (!(await this.isOnline())) {
      CliLogger.Warn('Mencoba memperbaiki resolver');
      FileManager.EnsureLine('/etc/resolv.conf', 'nameserver 1.1.1.1');
      FileManager.EnsureLine('/etc/resolv.conf', 'nameserver 8.8.8.8');
      if (!(await this.isOnline())) CliLogger.Die('Tidak ada koneksi internet. Cek jaringan VPS.');
    }
    CliLogger.Ok('Internet tersedia');
  }

  private async isOnline(): Promise<boolean> {
    try {
      await fetch('https://google.com', { method: 'HEAD', signal: AbortSignal.timeout(5000) });
      return true;
    } catch {
      return false;
    }
  }
}

class BaseSetup implements Step {
  public async run(): Promise<void> {
    CliLogger.Info('Konfigurasi dasar sistem');
    await Bun.$`apt remove --purge -yq nginx apache2`.nothrow();
    await Bun.$`apt update && apt upgrade -yq`.nothrow();
    await Bun.$`apt install -yq curl vnstat wget screen build-essential software-properties-common`.nothrow();
    await Bun.$`apt clean && apt autoremove -yq`.nothrow();
    CliLogger.Ok('Setup dasar selesai');
  }
}

class SwapSetup implements Step {
  private readonly target = 2048;
  private readonly tolerance = 16;

  public async run(): Promise<void> {
    CliLogger.Info('Konfigurasi swap memori');
    const meminfo = await Bun.file('/proc/meminfo').text();
    const currentMb = Math.floor(Number(meminfo.match(/^SwapTotal:\s+(\d+)/m)?.[1] ?? 0) / 1024);
    const deficitMb = this.target - currentMb;
    if (deficitMb > this.tolerance) await this.createSwapFile(deficitMb);
    CliLogger.Ok('Swap memori berhasil diatur.');
  }

  private async createSwapFile(size: number): Promise<void> {
    let file = '/swapfile';
    for (let i = 2; await Bun.file(file).exists(); i++) file = `/swapfile${i}`;

    await Bun.$`dd if=/dev/zero of=${file} bs=1M count=${size}`.nothrow();
    await fsp.chmod(file, 0o600);
    await Bun.$`mkswap ${file}`.nothrow();
    await Bun.$`swapon ${file}`.nothrow();
    await FileManager.EnsureLine('/etc/fstab', `${file} none swap sw 0 0`);
  }
}

class EnvSetup implements Step {
  private readonly path = '/etc/sovrin/.env';

  public async run(ctx: Context): Promise<void> {
    CliLogger.Info('Setup environment');
    const data = await this.getInfo();
    await this.writeFile(data);
    ctx.cfg = new Config(this.path);
    CliLogger.Ok('Setup environment selesai');
  }

  private async getInfo(): Promise<any> {
    const res = await fetch('http://ip-api.com/json/', { method: 'GET', signal: AbortSignal.timeout(5000) });
    if (!res.ok) CliLogger.Die('Setup environment gagal');
    return (await res.json()) as any;
  }
  private async writeFile(data: any): Promise<void> {
    await Bun.write(
      this.path,
      envConf
        .replaceAll('__APP_IP__', data.query)
        .replaceAll('__APP_CITY__', data.city)
        .replaceAll('__APP_ISP__', data.isp)
        .replaceAll('__API_TOKEN__', crypto.randomBytes(16).toString('hex')),
      { createPath: true, mode: 0o600 },
    );
  }
}

class SysctlSetup implements Step {
  public async run(): Promise<void> {
    CliLogger.Info('Konfigurasi sysctl');
    await Bun.write('/etc/sysctl.d/99-nekotun.conf', sysctlConf);
    await Bun.$`sysctl --system`.nothrow().quiet();
    const cc = (await Bun.$`sysctl -n net.ipv4.tcp_congestion_control`.nothrow().quiet().text()).trim();
    if (cc === 'bbr') CliLogger.Ok('BBR aktif');
    else CliLogger.Warn(`BBR tidak aktif (${cc}), kernel VPS mungkin tidak mendukung.`);
  }
}

class DropbearInstaller implements Step {
  public async run(ctx: Context): Promise<void> {
    CliLogger.Info('Instalasi dropbear');
    await Bun.$`apt install -yq dropbear`.nothrow();
    await Systemctl.Stop('dropbear');
    await System.KillPorts([ctx.cfg.DROPBEAR_PORT_1, ctx.cfg.DROPBEAR_PORT_2, ctx.cfg.DROPBEAR_PORT_3]);
    await FileManager.EnsureLine('/etc/shells', '/bin/false');
    await FileManager.EnsureLine('/etc/shells', '/usr/sbin/nologin');
    await Bun.write(ctx.cfg.BANNER_PATH, issueNet, { createPath: true, mode: 0o644 });
    await this.writeConf(ctx);
    await this.writeCache(ctx);
    await this.startSvc();
    CliLogger.Ok('Service dropbear aktif');
  }

  private async writeConf(ctx: Context): Promise<void> {
    await Bun.write(
      '/etc/default/dropbear',
      dropbearConf
        .replaceAll('__DROPBEAR_PORT_1__', String(ctx.cfg.DROPBEAR_PORT_1))
        .replaceAll('__DROPBEAR_PORT_2__', String(ctx.cfg.DROPBEAR_PORT_2))
        .replaceAll('__DROPBEAR_PORT_3__', String(ctx.cfg.DROPBEAR_PORT_3))
        .replaceAll('__BANNER_PATH__', ctx.cfg.BANNER_PATH),
      { createPath: true, mode: 0o644 },
    );
  }
  private async writeCache(ctx: Context): Promise<void> {
    await Bun.write(ctx.cfg.DROPBEAR_2018_PATH, Bun.file(dropbear2018), { createPath: true, mode: 0o600 });
    await Bun.write(ctx.cfg.DROPBEAR_2019_PATH, Bun.file(dropbear2019), { createPath: true, mode: 0o600 });
    await Bun.write(ctx.cfg.DROPBEAR_2020_PATH, Bun.file(dropbear2020), { createPath: true, mode: 0o600 });
    await Bun.write(ctx.cfg.DROPBEAR_2022_PATH, Bun.file(dropbear2022), { createPath: true, mode: 0o600 });
    await Bun.write(ctx.cfg.DROPBEAR_2024_PATH, Bun.file(dropbear2024), { createPath: true, mode: 0o600 });
    await Bun.write(ctx.cfg.DROPBEAR_2025_PATH, Bun.file(dropbear2025), { createPath: true, mode: 0o600 });
    await Bun.write(ctx.cfg.DROPBEAR_2026_PATH, Bun.file(dropbear2026), { createPath: true, mode: 0o600 });
  }
  private async startSvc(): Promise<void> {
    const isActive = await Systemctl.Start('dropbear');
    if (!isActive) {
      await Bun.$`journalctl -u dropbear -n 15 --no-pager`.nothrow();
      CliLogger.Die('Dropbear gagal dijalankan.');
    }
  }
}

class WebsocketInstaller implements Step {
  public async run(ctx: Context): Promise<void> {
    CliLogger.Info('Instalasi proxy websocket');
    await Systemctl.Stop('websocket');
    await System.KillPorts([ctx.cfg.WEBSOCKET_DROPBEAR_PORT, ctx.cfg.WEBSOCKET_OPENSSH_PORT]);
    await Bun.write('/usr/local/sbin/websocket', Bun.file(websocketBin), { createPath: true, mode: 0o755 });
    await this.writeConf(ctx);
    await Bun.write('/etc/systemd/system/websocket.service', websocketSvc);
    await this.startSvc();
    CliLogger.Ok('Service websocket aktif');
  }

  private async writeConf(ctx: Context): Promise<void> {
    await Bun.write(
      '/usr/local/sbin/websocket.yml',
      websocketYml
        .replaceAll('__DROPBEAR_PORT_2__', String(ctx.cfg.DROPBEAR_PORT_2))
        .replaceAll('__WEBSOCKET_DROPBEAR_PORT__', String(ctx.cfg.WEBSOCKET_DROPBEAR_PORT))
        .replaceAll('__OPENSSH_PORT_1__', String(ctx.cfg.OPENSSH_PORT_1))
        .replaceAll('__WEBSOCKET_OPENSSH_PORT__', String(ctx.cfg.WEBSOCKET_OPENSSH_PORT)),
      { createPath: true, mode: 0o600 },
    );
  }
  private async startSvc(): Promise<void> {
    const isActive = await Systemctl.Start('websocket');
    if (!isActive) {
      await Bun.$`journalctl -u websocket -n 15 --no-pager`.nothrow();
      CliLogger.Die('Proxy Websocket gagal dijalankan.');
    }
  }
}

class XrayInstaller implements Step {
  public async run(ctx: Context): Promise<void> {
    CliLogger.Info('Instalasi xray');
    await Systemctl.Stop('xray');
    await this.killSvc(ctx);
    await this.resetDir(ctx);
    await this.writeVmessConf(ctx);
    await this.writeVlessConf(ctx);
    await this.writeTrojanConf(ctx);
    await this.writeOtherConf(ctx);
    await Bun.write(`${ctx.cfg.XRAY_ASSETS_DIR}/geoip.dat`, Bun.file(xrayGeoip), { mode: 0o644 });
    await Bun.write(`${ctx.cfg.XRAY_ASSETS_DIR}/geosite.dat`, Bun.file(xrayGeosite), { mode: 0o644 });
    await Bun.write('/usr/local/sbin/xray', Bun.file(xrayBin), { mode: 0o755 });
    await Bun.write('/etc/systemd/system/xray.service', xraySvc.replaceAll('__XRAY_CONF_DIR__', ctx.cfg.XRAY_CONF_DIR));
    await this.startSvc();
    CliLogger.Ok('Service xray aktif');
  }

  private async killSvc(ctx: Context): Promise<void> {
    await System.KillPorts([
      ctx.cfg.XRAY_API_PORT,
      ctx.cfg.VMESS_WS_PORT,
      ctx.cfg.VMESS_HU_PORT,
      ctx.cfg.VMESS_GRPC_PORT,
      ctx.cfg.VLESS_WS_PORT,
      ctx.cfg.VLESS_HU_PORT,
      ctx.cfg.VLESS_GRPC_PORT,
      ctx.cfg.TROJAN_WS_PORT,
      ctx.cfg.TROJAN_HU_PORT,
      ctx.cfg.TROJAN_GRPC_PORT,
    ]);
  }
  private async resetDir(ctx: Context): Promise<void> {
    await FileManager.ResetDir(ctx.cfg.XRAY_CONF_DIR);
    await FileManager.ResetDir(ctx.cfg.XRAY_ASSETS_DIR);
    await FileManager.ResetDir(ctx.cfg.XRAY_LOG_DIR);
  }
  private async writeVmessConf(ctx: Context): Promise<void> {
    await Bun.write(
      ctx.cfg.XRAY_VMESS_PATH,
      xrayVmessConf
        .replaceAll('__UUID__', Bun.randomUUIDv7())
        .replaceAll('__VMESS_WS_PORT__', String(ctx.cfg.VMESS_WS_PORT))
        .replaceAll('__VMESS_WS_PATH__', ctx.cfg.VMESS_WS_PATH)
        .replaceAll('__VMESS_WS_TAG__', ctx.cfg.VMESS_WS_TAG)
        .replaceAll('__VMESS_HU_PORT__', String(ctx.cfg.VMESS_HU_PORT))
        .replaceAll('__VMESS_HU_PATH__', ctx.cfg.VMESS_HU_PATH)
        .replaceAll('__VMESS_HU_TAG__', ctx.cfg.VMESS_HU_TAG)
        .replaceAll('__VMESS_GRPC_PORT__', String(ctx.cfg.VMESS_GRPC_PORT))
        .replaceAll('__VMESS_GRPC_PATH__', ctx.cfg.VMESS_GRPC_PATH)
        .replaceAll('__VMESS_GRPC_TAG__', ctx.cfg.VMESS_GRPC_TAG),
      { mode: 0o640 },
    );
  }
  private async writeVlessConf(ctx: Context): Promise<void> {
    await Bun.write(
      ctx.cfg.XRAY_VLESS_PATH,
      xrayVlessConf
        .replaceAll('__UUID__', Bun.randomUUIDv7())
        .replaceAll('__VLESS_WS_PORT__', String(ctx.cfg.VLESS_WS_PORT))
        .replaceAll('__VLESS_WS_PATH__', ctx.cfg.VLESS_WS_PATH)
        .replaceAll('__VLESS_WS_TAG__', ctx.cfg.VLESS_WS_TAG)
        .replaceAll('__VLESS_HU_PORT__', String(ctx.cfg.VLESS_HU_PORT))
        .replaceAll('__VLESS_HU_PATH__', ctx.cfg.VLESS_HU_PATH)
        .replaceAll('__VLESS_HU_TAG__', ctx.cfg.VLESS_HU_TAG)
        .replaceAll('__VLESS_GRPC_PORT__', String(ctx.cfg.VLESS_GRPC_PORT))
        .replaceAll('__VLESS_GRPC_PATH__', ctx.cfg.VLESS_GRPC_PATH)
        .replaceAll('__VLESS_GRPC_TAG__', ctx.cfg.VLESS_GRPC_TAG),
      { mode: 0o640 },
    );
  }
  private async writeTrojanConf(ctx: Context): Promise<void> {
    await Bun.write(
      ctx.cfg.XRAY_TROJAN_PATH,
      xrayTrojanConf
        .replaceAll('__UUID__', Bun.randomUUIDv7())
        .replaceAll('__TROJAN_WS_PORT__', String(ctx.cfg.TROJAN_WS_PORT))
        .replaceAll('__TROJAN_WS_PATH__', ctx.cfg.TROJAN_WS_PATH)
        .replaceAll('__TROJAN_WS_TAG__', ctx.cfg.TROJAN_WS_TAG)
        .replaceAll('__TROJAN_HU_PORT__', String(ctx.cfg.TROJAN_HU_PORT))
        .replaceAll('__TROJAN_HU_PATH__', ctx.cfg.TROJAN_HU_PATH)
        .replaceAll('__TROJAN_HU_TAG__', ctx.cfg.TROJAN_HU_TAG)
        .replaceAll('__TROJAN_GRPC_PORT__', String(ctx.cfg.TROJAN_GRPC_PORT))
        .replaceAll('__TROJAN_GRPC_PATH__', ctx.cfg.TROJAN_GRPC_PATH)
        .replaceAll('__TROJAN_GRPC_TAG__', ctx.cfg.TROJAN_GRPC_TAG),
      { mode: 0o640 },
    );
  }
  private async writeOtherConf(ctx: Context): Promise<void> {
    await Bun.write(ctx.cfg.XRAY_LOG_PATH, xrayLogConf.replaceAll('__XRAY_LOG_DIR__', ctx.cfg.XRAY_LOG_DIR), {
      mode: 0o640,
    });
    await Bun.write(ctx.cfg.XRAY_API_PATH, xrayApiConf.replaceAll('__XRAY_API_PORT__', String(ctx.cfg.XRAY_API_PORT)), {
      mode: 0o640,
    });
    await Bun.write(
      ctx.cfg.XRAY_OUTBOUNDS_PATH,
      xrayOutboundsConf.replaceAll('__WIREPROXY_PORT__', String(ctx.cfg.WIREPROXY_PORT)),
      { mode: 0o640 },
    );
    await Bun.write(ctx.cfg.XRAY_POLICY_PATH, xrayPolicyConf, { mode: 0o640 });
    await Bun.write(ctx.cfg.XRAY_ROUTING_PATH, xrayRoutingConf, { mode: 0o640 });
    await Bun.write(ctx.cfg.XRAY_STATS_PATH, xrayStatsConf, { mode: 0o640 });
  }
  private async startSvc(): Promise<void> {
    const isActive = await Systemctl.Start('xray');
    if (!isActive) {
      await Bun.$`journalctl -u xray -n 15 --no-pager`.nothrow();
      CliLogger.Die('Xray gagal dijalankan.');
    }
  }
}

class OvpnInstaller implements Step {
  public async run(ctx: Context): Promise<void> {
    CliLogger.Info('Instalasi OpenVPN');
    await Bun.$`apt install -yq openvpn`.nothrow();
    const instances = this.getInstances(ctx);
    for (const { name } of instances) await Systemctl.Stop(`openvpn-server@${name}`);
    await System.KillPorts([ctx.cfg.OVPN_TCP_PORT, ctx.cfg.OVPN_UDP_PORT]);
    await this.generatePki(ctx);
    const plugin = await this.findPamPlugin();
    for (const { name, proto, port, subnet } of instances) {
      await this.writeConf(ctx, name, port, proto, subnet, plugin);
      await this.startSvc(name);
      CliLogger.Ok(`Service openvpn-server@${name} aktif`);
    }
  }

  private getInstances(ctx: Context): { name: string; proto: string; port: number; subnet: string }[] {
    return [
      { name: 'tcp', proto: 'tcp', port: ctx.cfg.OVPN_TCP_PORT, subnet: ctx.cfg.OVPN_TCP_SUBNET },
      { name: 'udp', proto: 'udp', port: ctx.cfg.OVPN_UDP_PORT, subnet: ctx.cfg.OVPN_UDP_SUBNET },
    ];
  }
  private async generatePki(ctx: Context): Promise<void> {
    await Bun.write(ctx.cfg.OVPN_SERVER_EXT_PATH, 'extendedKeyUsage=serverAuth\n');
    await Bun.$`openssl req -x509 -newkey rsa:2048 -nodes -days 3650 -keyout ${ctx.cfg.OVPN_CA_KEY_PATH} -out ${ctx.cfg.OVPN_CA_CERT_PATH} -subj /C=US/ST=Dragon/L=Butterfly/O=ShadowBan/CN=Nekotun-OVPN-CA`.nothrow();
    await Bun.$`openssl req -newkey rsa:2048 -nodes -keyout ${ctx.cfg.OVPN_SERVER_KEY_PATH} -out ${ctx.cfg.OVPN_SERVER_CSR_PATH} -subj /C=US/ST=Dragon/L=Butterfly/O=ShadowBan/CN=Nekotun-OVPN-Server`.nothrow();
    await Bun.$`openssl x509 -req -in ${ctx.cfg.OVPN_SERVER_CSR_PATH} -CA ${ctx.cfg.OVPN_CA_CERT_PATH} -CAkey ${ctx.cfg.OVPN_CA_KEY_PATH} -CAcreateserial -out ${ctx.cfg.OVPN_SERVER_CERT_PATH} -days 3650 -extfile ${ctx.cfg.OVPN_SERVER_EXT_PATH}`.nothrow();
    await Bun.$`openssl dhparam -out ${ctx.cfg.OVPN_DH_PEM_PATH} 2048`.nothrow();
    for (const file of [ctx.cfg.OVPN_CA_KEY_PATH, ctx.cfg.OVPN_SERVER_KEY_PATH]) await fsp.chmod(file, 0o600);
    for (const file of [ctx.cfg.OVPN_SERVER_CSR_PATH, ctx.cfg.OVPN_SERVER_EXT_PATH])
      await fsp.rm(file, { force: true });
  }
  private async findPamPlugin(): Promise<string> {
    const files = await Bun.$`dpkg -L openvpn`.text();
    const path = files.split('\n').find((file) => file.endsWith('openvpn-plugin-auth-pam.so'));
    if (path) return path;
    return CliLogger.Die('Plugin PAM OpenVPN tidak ditemukan.');
  }
  private async writeConf(
    ctx: Context,
    name: string,
    port: number,
    proto: string,
    subnet: string,
    plugin: string,
  ): Promise<void> {
    await Bun.write(
      `${ctx.cfg.OVPN_SERVER_DIR}/${name}.conf`,
      openvpnConf
        .replaceAll('__PORT__', String(port))
        .replaceAll('__PROTO__', proto)
        .replaceAll('__SUBNET__', subnet)
        .replaceAll('__PLUGIN__', plugin),
    );
  }
  private async startSvc(name: string): Promise<void> {
    const isActive = await Systemctl.Start(`openvpn-server@${name}`);
    if (!isActive) {
      await Bun.$`journalctl -u openvpn-server@${name} -n 15 --no-pager`.nothrow();
      CliLogger.Die(`OpenVPN ${name} gagal dijalankan.`);
    }
  }
}

class WireproxyInstaller implements Step {
  private readonly retries = 3;

  public async run(ctx: Context): Promise<void> {
    CliLogger.Info('Instalasi WARP (wireproxy)');
    await Systemctl.Stop('wireproxy');
    await System.KillPorts([ctx.cfg.WIREPROXY_PORT]);
    await FileManager.ResetDir(ctx.cfg.WIREPROXY_DIR);
    await Bun.write('/usr/local/bin/wgcf', Bun.file(wgcfBin), { mode: 0o755 });
    await Bun.write('/usr/local/sbin/wireproxy', Bun.file(wireproxyBin), { mode: 0o755 });
    await Bun.write(
      '/etc/systemd/system/wireproxy.service',
      wireproxySvc.replaceAll('__WIREPROXY_CONF_PATH__', ctx.cfg.WIREPROXY_CONF_PATH),
    );
    const profile = await this.registAndMake(ctx);
    await this.writeConf(ctx, profile);
  }

  private async registAndMake(ctx: Context): Promise<string> {
    let registered = false;
    for (let attempt = 1; attempt <= this.retries && !registered; attempt++) {
      registered =
        (await Bun.$`wgcf register --accept-tos --config wgcf-account.toml`.cwd(ctx.cfg.WIREPROXY_DIR).nothrow())
          .exitCode === 0;
      if (!registered) {
        CliLogger.Warn(`Gagal registrasi WARP (${attempt}/${this.retries}). Retry 3 detik...`);
        await Bun.sleep(3000);
      }
    }

    if (!registered) return '';

    await Bun.$`wgcf generate --config wgcf-account.toml --profile wgcf-profile.conf`
      .cwd(ctx.cfg.WIREPROXY_DIR)
      .nothrow();
    const file = Bun.file(`${ctx.cfg.WIREPROXY_DIR}/wgcf-profile.conf`);
    return (await file.exists()) ? await file.text() : '';
  }

  private async writeConf(ctx: Context, profile: string): Promise<void> {
    const field = (key: string): string => profile.match(new RegExp(`^${key}\\s*=\\s*(.+)$`, 'm'))?.[1]?.trim() ?? '';
    const privateKey = field('PrivateKey');
    const publicKey = field('PublicKey');
    const endpoint = field('Endpoint');
    const ready = Boolean(privateKey && publicKey && endpoint);

    await Bun.write(
      ctx.cfg.WIREPROXY_CONF_PATH,
      warpConf
        .replaceAll('__PRIVATE_KEY__', ready ? privateKey : 'ISI_MANUAL_PRIVATE_KEY_DISINI')
        .replaceAll('__PUBLIC_KEY__', ready ? publicKey : 'ISI_MANUAL_PUBLIC_KEY_DISINI')
        .replaceAll('__ENDPOINT__', ready ? endpoint : 'engage.cloudflareclient.com:2408')
        .replaceAll('__WIREPROXY_PORT__', String(ctx.cfg.WIREPROXY_PORT)),
    );

    if (!ready) {
      await Systemctl.Enable('wireproxy');
      CliLogger.Warn('File WARP terpasang, tetapi kredensial kosong.');
      CliLogger.Warn(`Isi manual di ${ctx.cfg.WIREPROXY_CONF_PATH} lalu: systemctl restart wireproxy`);
      return;
    }

    const isActive = await Systemctl.Start('wireproxy');
    if (!isActive) {
      await Bun.$`journalctl -u wireproxy -n 15 --no-pager`.nothrow();
      CliLogger.Die('Wireproxy gagal dijalankan.');
    }
    CliLogger.Ok('Service wireproxy aktif');
  }
}

class SlowDnsInstaller implements Step {
  public async run(ctx: Context): Promise<void> {
    CliLogger.Info('Instalasi SlowDns');
    await Systemctl.Stop('slowdns');
    await System.KillPorts([ctx.cfg.SLOWDNS_PORT]);
    await FileManager.ResetDir(ctx.cfg.SLOWDNS_DIR);
    await Bun.write('/usr/local/sbin/slowdns', Bun.file(slowDnsBin), { createPath: true, mode: 0o755 });
    await Bun.write(
      '/etc/systemd/system/slowdns.service',
      slowDnsSvc
        .replaceAll('__SLOWDNS_KEY_PATH__', String(ctx.cfg.SLOWDNS_KEY_PATH))
        .replaceAll('__DROPBEAR_PORT_2__', String(ctx.cfg.DROPBEAR_PORT_2)),
    );
    await Bun.$`/usr/local/sbin/slowdns -gen-key -privkey-file ${ctx.cfg.SLOWDNS_KEY_PATH} -pubkey-file ${ctx.cfg.SLOWDNS_PUB_PATH}`;
    await fsp.chmod(ctx.cfg.SLOWDNS_KEY_PATH, 0o600);
    await this.startSvc();
    CliLogger.Ok('Service slowdns aktif');
  }

  private async startSvc(): Promise<void> {
    const isActive = await Systemctl.Start('slowdns');
    if (!isActive) {
      await Bun.$`journalctl -u slowdns -n 15 --no-pager`.nothrow();
      CliLogger.Die('SlowDNS gagal dijalankan.');
    }
  }
}

class UdpCustomInstaller implements Step {
  public async run(ctx: Context): Promise<void> {
    CliLogger.Info('Instalasi udp custom');
    await Systemctl.Stop('udp-custom');
    await System.KillPorts([ctx.cfg.UDP_PORT]);
    await FileManager.ResetDir(ctx.cfg.UDP_DIR);
    await Bun.write('/usr/local/sbin/udp-custom', Bun.file(udpCustomBin), { createPath: true, mode: 0o755 });
    await Bun.write(ctx.cfg.UDP_CONF_PATH, udpCustomConf.replaceAll('__UDP_PORT__', String(ctx.cfg.UDP_PORT)), {
      createPath: true,
      mode: 0o644,
    });
    await Bun.write(
      '/etc/systemd/system/udp-custom.service',
      udpCustomSvc
        .replaceAll('__UDP_CONF_PATH__', ctx.cfg.UDP_CONF_PATH)
        .replaceAll('__UDP_EXCLUDE_PORT__', ctx.cfg.UDP_EXCLUDE_PORT),
    );
    await this.startSvc();
    CliLogger.Ok('Service udp-custom aktif');
  }

  private async startSvc(): Promise<void> {
    const isActive = await Systemctl.Start('udp-custom');
    if (!isActive) {
      await Bun.$`journalctl -u udp-custom -n 15 --no-pager`.nothrow();
      CliLogger.Die('UDP Custom gagal dijalankan.');
    }
  }
}

class BadvpnInstaller implements Step {
  public async run(ctx: Context): Promise<void> {
    CliLogger.Info('Instalasi badvpn udpgw');

    await Systemctl.Stop('badvpn-udpgw');
    await System.KillPorts([
      ctx.cfg.BADVPN_PORT_1,
      ctx.cfg.BADVPN_PORT_2,
      ctx.cfg.BADVPN_PORT_3,
      ctx.cfg.BADVPN_PORT_4,
      ctx.cfg.BADVPN_PORT_5,
      ctx.cfg.BADVPN_PORT_6,
    ]);

    await Bun.write('/usr/local/sbin/badvpn-udpgw', Bun.file(badVpnUdpgwBin), { createPath: true, mode: 0o755 });
    await Bun.write('/etc/systemd/system/badvpn-udpgw.service', badVpnUdpgwSvc);

    const isActive = await Systemctl.Start('badvpn-udpgw');
    if (!isActive) {
      await Bun.$`journalctl -u badvpn-udpgw -n 15 --no-pager`.nothrow();
      CliLogger.Die('Badvpn UDPGW gagal dijalankan.');
    }
    CliLogger.Ok('Service badvpn-udpgw aktif');
  }
}

class Installer implements Step {
  constructor() {
    Bun.$.env({ ...Bun.env, DEBIAN_FRONTEND: 'noninteractive' });
  }

  public async run(): Promise<void> {
    this.shutdown();
    const ctx = new Context();
    const steps: Step[] = [
      new CheckRoot(),
      new CheckArch(),
      new CheckVirt(),
      new CheckOS(),
      new CheckInternet(),
      new BaseSetup(),
      new SwapSetup(),
      new EnvSetup(),
      new SysctlSetup(),
      new DropbearInstaller(),
      new WebsocketInstaller(),
      new XrayInstaller(),
      new OvpnInstaller(),
      new WireproxyInstaller(),
      new SlowDnsInstaller(),
      new UdpCustomInstaller(),
      new BadvpnInstaller(),
    ];

    for (const step of steps) await step.run(ctx);
  }

  private shutdown(): void {
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
      process.once(signal, () => {
        CliLogger.Warn(`Menerima sinyal ${signal}, instalasi dihentikan.`);
        process.exit(128 + os.constants.signals[signal]);
      });
    }
    process.on('exit', () => this.cleanup());
  }
  private cleanup(): void {
    fs.unlinkSync(process.execPath);
  }
}

await new Installer().run().catch((err) => CliLogger.Die(`Instalasi gagal: ${err}`));
