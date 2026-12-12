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
import jailLocal from '#assets/fail2ban/jail.local' with { type: 'text' };
import haproxyConf from '#assets/haproxy/haproxy.cfg' with { type: 'text' };
import rulesV4 from '#assets/iptables/rules.v4' with { type: 'text' };
import rulesV6 from '#assets/iptables/rules.v6' with { type: 'text' };
import openvpnConf from '#assets/openvpn/openvpn.conf' with { type: 'text' };
import slowDnsBin from '#assets/slowdns/slowdns' with { type: 'file' };
import slowdnsConf from '#assets/slowdns/slowdns.conf' with { type: 'text' };
import slowDnsSvc from '#assets/slowdns/slowdns.service' with { type: 'text' };
import profile from '#assets/ssh/.profile' with { type: 'text' };
import issueNet from '#assets/ssh/issue.net' with { type: 'text' };
import neofetchBin from '#assets/ssh/neofetch' with { type: 'file' };
import sshdConfig from '#assets/ssh/sshd_config' with { type: 'text' };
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
import { CliLogger } from '#lib/logger';
import { FileManager } from '#utils/file-manager';
import { System } from '#utils/system';
import { Systemctl } from '#utils/systemctl';

interface Step {
  run(): void | Promise<void>;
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
    if (process.arch !== 'x64') {
      CliLogger.Die(`Arsitektur ${process.arch} tidak didukung. Script ini hanya untuk amd64.`);
    }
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
  private readonly cacheDir = '/var/cache/dropbear/tarballs';

  public async run(): Promise<void> {
    CliLogger.Info('Instalasi dropbear');

    await Bun.$`apt install -yq dropbear`.nothrow();
    await Systemctl.Stop('dropbear');
    await System.KillPorts([69, 90, 143]);

    await FileManager.EnsureLine('/etc/shells', '/bin/false');
    await FileManager.EnsureLine('/etc/shells', '/usr/sbin/nologin');

    await Bun.write('/etc/issue.net', issueNet, { createPath: true, mode: 0o644 });
    await Bun.write('/etc/default/dropbear', dropbearConf, { createPath: true, mode: 0o644 });

    await Bun.write(`${this.cacheDir}/2018.tar.gz`, Bun.file(dropbear2018), { createPath: true, mode: 0o600 });
    await Bun.write(`${this.cacheDir}/2019.tar.gz`, Bun.file(dropbear2019), { createPath: true, mode: 0o600 });
    await Bun.write(`${this.cacheDir}/2020.tar.gz`, Bun.file(dropbear2020), { createPath: true, mode: 0o600 });
    await Bun.write(`${this.cacheDir}/2022.tar.gz`, Bun.file(dropbear2022), { createPath: true, mode: 0o600 });
    await Bun.write(`${this.cacheDir}/2024.tar.gz`, Bun.file(dropbear2024), { createPath: true, mode: 0o600 });
    await Bun.write(`${this.cacheDir}/2025.tar.gz`, Bun.file(dropbear2025), { createPath: true, mode: 0o600 });
    await Bun.write(`${this.cacheDir}/2026.tar.gz`, Bun.file(dropbear2026), { createPath: true, mode: 0o600 });

    const isActive = await Systemctl.Start('dropbear');
    if (!isActive) {
      await Bun.$`journalctl -u dropbear -n 15 --no-pager`.nothrow();
      CliLogger.Die('Dropbear gagal dijalankan.');
    }

    CliLogger.Ok('Service dropbear aktif');
  }
}

class WebsocketInstaller implements Step {
  public async run(): Promise<void> {
    CliLogger.Info('Instalasi proxy websocket');

    await Systemctl.Stop('websocket');
    await System.KillPorts([1280, 1288]);

    await Bun.write('/usr/local/sbin/websocket', Bun.file(websocketBin), { createPath: true, mode: 0o755 });
    await Bun.write('/usr/local/sbin/websocket.yml', websocketYml, { createPath: true, mode: 0o600 });
    await Bun.write('/etc/systemd/system/websocket.service', websocketSvc);

    const isActive = await Systemctl.Start('websocket');
    if (!isActive) {
      await Bun.$`journalctl -u websocket -n 15 --no-pager`.nothrow();
      CliLogger.Die('Proxy Websocket gagal dijalankan.');
    }

    CliLogger.Ok('Service websocket aktif');
  }
}

class XrayInstaller implements Step {
  private readonly confDir = '/etc/xray/conf.d';
  private readonly assetDir = '/usr/local/share/xray';
  private readonly logDir = '/var/log/xray';

  public async run(): Promise<void> {
    CliLogger.Info('Instalasi xray');

    await Systemctl.Stop('xray');
    await System.KillPorts([62789, 10001, 10011, 10021, 10002, 10012, 10022, 10003, 10013, 10023]);

    await FileManager.ResetDir(this.confDir);
    await FileManager.ResetDir(this.assetDir);
    await FileManager.ResetDir(this.logDir);

    await Bun.write(`${this.confDir}/000-log.json`, xrayLogConf, { mode: 0o640 });
    await Bun.write(`${this.confDir}/001-api.json`, xrayApiConf, { mode: 0o640 });
    await Bun.write(`${this.confDir}/002-vmess.json`, xrayVmessConf.replaceAll('__UUID__', Bun.randomUUIDv7()), {
      mode: 0o640,
    });
    await Bun.write(`${this.confDir}/003-vless.json`, xrayVlessConf.replaceAll('__UUID__', Bun.randomUUIDv7()), {
      mode: 0o640,
    });
    await Bun.write(`${this.confDir}/004-trojan.json`, xrayTrojanConf.replaceAll('__UUID__', Bun.randomUUIDv7()), {
      mode: 0o640,
    });
    await Bun.write(`${this.confDir}/005-outbounds.json`, xrayOutboundsConf, { mode: 0o640 });
    await Bun.write(`${this.confDir}/006-policy.json`, xrayPolicyConf, { mode: 0o640 });
    await Bun.write(`${this.confDir}/007-routing.json`, xrayRoutingConf, { mode: 0o640 });
    await Bun.write(`${this.confDir}/008-stats.jsom`, xrayStatsConf, { mode: 0o640 });

    await Bun.write(`${this.assetDir}/geoip.dat`, Bun.file(xrayGeoip), { mode: 0o644 });
    await Bun.write(`${this.assetDir}/geosite.dat`, Bun.file(xrayGeosite), { mode: 0o644 });
    await Bun.write('/usr/local/sbin/xray', Bun.file(xrayBin), { mode: 0o755 });
    await Bun.write('/etc/systemd/system/xray.service', xraySvc);

    const isActive = await Systemctl.Start('xray');
    if (!isActive) {
      await Bun.$`journalctl -u xray -n 15 --no-pager`.nothrow();
      CliLogger.Die('Xray gagal dijalankan.');
    }

    CliLogger.Ok('Service xray aktif');
  }
}

class OvpnInstaller implements Step {
  private readonly dir = '/etc/openvpn/server';
  private readonly instances = [
    { name: 'tcp', proto: 'tcp', port: 1194, subnet: '10.8.0.0' },
    { name: 'udp', proto: 'udp', port: 25000, subnet: '20.8.0.0' },
  ];

  public async run(): Promise<void> {
    CliLogger.Info('Instalasi OpenVPN');

    await Bun.$`apt install -yq openvpn`.nothrow();
    for (const { name } of this.instances) await Systemctl.Stop(`openvpn-server@${name}`);
    await System.KillPorts([1194, 25000]);

    await this.generatePki();
    const plugin = await this.findPamPlugin();
    for (const { name, proto, port, subnet } of this.instances) {
      await Bun.write(
        `${this.dir}/${name}.conf`,
        openvpnConf
          .replaceAll('__PORT__', String(port))
          .replaceAll('__PROTO__', proto)
          .replaceAll('__SUBNET__', subnet)
          .replaceAll('__PLUGIN__', plugin),
      );

      const isActive = await Systemctl.Start(`openvpn-server@${name}`);
      if (!isActive) {
        await Bun.$`journalctl -u openvpn-server@${name} -n 15 --no-pager`.nothrow();
        CliLogger.Die(`OpenVPN ${name} gagal dijalankan.`);
      }

      CliLogger.Ok(`Service openvpn-server@${name} aktif`);
    }
  }

  private async generatePki(): Promise<void> {
    await Bun.write(`${this.dir}/server.ext`, 'extendedKeyUsage=serverAuth\n');
    await Bun.$`openssl req -x509 -newkey rsa:2048 -nodes -days 3650 -keyout ${this.dir}/ca.key -out ${this.dir}/ca.crt -subj /C=US/ST=Dragon/L=Butterfly/O=ShadowBan/CN=Nekotun-OVPN-CA`.nothrow();
    await Bun.$`openssl req -newkey rsa:2048 -nodes -keyout ${this.dir}/server.key -out ${this.dir}/server.csr -subj /C=US/ST=Dragon/L=Butterfly/O=ShadowBan/CN=Nekotun-OVPN-Server`.nothrow();
    await Bun.$`openssl x509 -req -in ${this.dir}/server.csr -CA ${this.dir}/ca.crt -CAkey ${this.dir}/ca.key -CAcreateserial -out ${this.dir}/server.crt -days 3650 -extfile ${this.dir}/server.ext`.nothrow();
    await Bun.$`openssl dhparam -out ${this.dir}/dh.pem 2048`.nothrow();

    for (const file of ['ca.key', 'server.key']) await fsp.chmod(`${this.dir}/${file}`, 0o600);
    for (const file of ['server.csr', 'server.ext']) await fsp.rm(`${this.dir}/${file}`, { force: true });
  }
  private async findPamPlugin(): Promise<string> {
    const files = await Bun.$`dpkg -L openvpn`.text();
    const path = files.split('\n').find((file) => file.endsWith('openvpn-plugin-auth-pam.so'));
    if (path) return path;
    return CliLogger.Die('Plugin PAM OpenVPN tidak ditemukan.');
  }
}

class WireproxyInstaller implements Step {
  private readonly dir = '/etc/wireproxy';
  private readonly confPath = `${this.dir}/warp.conf`;
  private readonly retries = 3;

  public async run(): Promise<void> {
    CliLogger.Info('Instalasi WARP (wireproxy)');

    await Systemctl.Stop('wireproxy');
    await System.KillPorts([40000]);
    await FileManager.ResetDir(this.dir);

    await Bun.write('/usr/local/bin/wgcf', Bun.file(wgcfBin), { mode: 0o755 });
    await Bun.write('/usr/local/sbin/wireproxy', Bun.file(wireproxyBin), { mode: 0o755 });
    await Bun.write('/etc/systemd/system/wireproxy.service', wireproxySvc);

    const profile = await this.registAndMake();
    await this.writeConf(profile);
  }

  private async registAndMake(): Promise<string> {
    let registered = false;
    for (let attempt = 1; attempt <= this.retries && !registered; attempt++) {
      registered =
        (await Bun.$`wgcf register --accept-tos --config wgcf-account.toml`.cwd(this.dir).nothrow()).exitCode === 0;
      if (!registered) {
        CliLogger.Warn(`Gagal registrasi WARP (${attempt}/${this.retries}). Retry 3 detik...`);
        await Bun.sleep(3000);
      }
    }

    if (!registered) return '';

    await Bun.$`wgcf generate --config wgcf-account.toml --profile wgcf-profile.conf`.cwd(this.dir).nothrow();
    const file = Bun.file(`${this.dir}/wgcf-profile.conf`);
    return (await file.exists()) ? await file.text() : '';
  }

  private async writeConf(profile: string): Promise<void> {
    const field = (key: string): string => profile.match(new RegExp(`^${key}\\s*=\\s*(.+)$`, 'm'))?.[1]?.trim() ?? '';
    const privateKey = field('PrivateKey');
    const publicKey = field('PublicKey');
    const endpoint = field('Endpoint');
    const ready = Boolean(privateKey && publicKey && endpoint);

    await Bun.write(
      this.confPath,
      warpConf
        .replaceAll('__PRIVATE_KEY__', ready ? privateKey : 'ISI_MANUAL_PRIVATE_KEY_DISINI')
        .replaceAll('__PUBLIC_KEY__', ready ? publicKey : 'ISI_MANUAL_PUBLIC_KEY_DISINI')
        .replaceAll('__ENDPOINT__', ready ? endpoint : 'engage.cloudflareclient.com:2408'),
    );

    if (!ready) {
      await Systemctl.Enable('wireproxy');
      CliLogger.Warn('File WARP terpasang, tetapi kredensial kosong.');
      CliLogger.Warn(`Isi manual di ${this.confPath} lalu: systemctl restart wireproxy`);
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
  private readonly dir = '/etc/slowdns';

  public async run(): Promise<void> {
    CliLogger.Info('Instalasi SlowDns');

    await Systemctl.Stop('slowdns');
    await System.KillPorts([5300]);
    await FileManager.ResetDir(this.dir);

    await Bun.write('/usr/local/sbin/slowdns', Bun.file(slowDnsBin), { createPath: true, mode: 0o755 });
    await Bun.write(`${this.dir}/slowdns.conf`, slowdnsConf);
    await Bun.write('/etc/systemd/system/slowdns.service', slowDnsSvc);

    await Bun.$`/usr/local/sbin/slowdns -gen-key -privkey-file ${this.dir}/server.key -pubkey-file ${this.dir}/server.pub`;
    await fsp.chmod(`${this.dir}/server.key`, 0o600);

    const isActive = await Systemctl.Start('slowdns');
    if (!isActive) {
      await Bun.$`journalctl -u slowdns -n 15 --no-pager`.nothrow();
      CliLogger.Die('SlowDNS gagal dijalankan.');
    }

    CliLogger.Ok('Service slowdns aktif');
  }
}

class UdpCustomInstaller implements Step {
  private readonly dir = '/etc/udp-custom';
  private readonly confPath = `${this.dir}/config.json`;

  public async run(): Promise<void> {
    CliLogger.Info('Instalasi udp custom');

    await Systemctl.Stop('udp-custom');
    await System.KillPorts([36712]);
    await FileManager.ResetDir(this.dir);

    await Bun.write('/usr/local/sbin/udp-custom', Bun.file(udpCustomBin), { createPath: true, mode: 0o755 });
    await Bun.write(this.confPath, udpCustomConf, { createPath: true, mode: 0o644 });
    await Bun.write('/etc/systemd/system/udp-custom.service', udpCustomSvc);

    const isActive = await Systemctl.Start('udp-custom');
    if (!isActive) {
      await Bun.$`journalctl -u udp-custom -n 15 --no-pager`.nothrow();
      CliLogger.Die('UDP Custom gagal dijalankan.');
    }

    CliLogger.Ok('Service udp-custom aktif');
  }
}

class BadvpnInstaller implements Step {
  public async run(): Promise<void> {
    CliLogger.Info('Instalasi badvpn udpgw');

    await Systemctl.Stop('badvpn-udpgw');
    await System.KillPorts([7100, 7200, 7300, 7400, 7500, 7600]);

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

class HaproxyInstaller implements Step {
  private readonly dir = '/etc/haproxy';
  private readonly certDir = `${this.dir}/certs`;
  private readonly confPath = `${this.dir}/haproxy.cfg`;

  public async run(): Promise<void> {
    CliLogger.Info('Instalasi HAProxy');

    await Bun.$`apt install -yq haproxy`;
    await Systemctl.Stop('haproxy');
    await System.KillPorts([80, 8080, 443, 8443]);
    await FileManager.ResetDir(this.dir);

    await Bun.write(this.confPath, haproxyConf);
    await this.createSelfSignedCert();

    await Bun.$`haproxy -c -f ${this.confPath}`;
    const isActive = await Systemctl.Start('haproxy');
    if (!isActive) {
      await Bun.$`journalctl -u haproxy -n 15 --no-pager`.nothrow();
      CliLogger.Die('HAProxy gagal dijalankan.');
    }

    CliLogger.Ok('Service haproxy aktif');
  }

  private async createSelfSignedCert(): Promise<void> {
    const key = `${this.certDir}/key.pem`;
    const crt = `${this.certDir}/crt.pem`;
    const pem = `${this.certDir}/haproxy.pem`;

    await fsp.mkdir(this.certDir, { recursive: true });
    await Bun.$`openssl req -x509 -newkey rsa:2048 -nodes -days 3650 -keyout ${key} -out ${crt} -subj /C=US/ST=Dragon/L=Butterfly/O=ShadowBan/CN=Nekotun-Domain`.nothrow();
    await Bun.write(pem, (await Bun.file(crt).text()) + (await Bun.file(key).text()), { mode: 0o600 });
  }
}

class IptablesInstaller implements Step {
  public async run(): Promise<void> {
    CliLogger.Info('Instalasi iptables');
    await Bun.$`apt install -yq iptables iptables-persistent`.nothrow();
    await Bun.write('/etc/iptables/rules.v4', rulesV4);
    await Bun.write('/etc/iptables/rules.v6', rulesV6);
    const isActive = await Systemctl.Start('netfilter-persistent');
    if (!isActive) {
      await Bun.$`journalctl -u netfilter-persistent -n 15 --no-pager`.nothrow();
      CliLogger.Die('Iptables gagal dijalankan.');
    }
    CliLogger.Ok('Service netfilter-persistent aktif');
  }
}

class Fail2banInstaller implements Step {
  public async run(): Promise<void> {
    CliLogger.Info('Instalasi Fail2ban');
    await Bun.$`apt install -yq fail2ban`;
    await Bun.write('/etc/fail2ban/jail.local', jailLocal);
    const isActive = await Systemctl.Start('fail2ban');
    if (!isActive) {
      await Bun.$`journalctl -u fail2ban -n 15 --no-pager`.nothrow();
      CliLogger.Die('Fail2ban gagal dijalankan.');
    }
    CliLogger.Ok('Service fail2ban aktif');
  }
}

class FinalInstaller implements Step {
  public async run(): Promise<void> {
    CliLogger.Info('Instalasi final');
    await this.configureSshd();
    await Bun.write('/usr/local/bin/neofetch', Bun.file(neofetchBin), { mode: 0o755 });
    await Bun.write('/root/.profile', profile);
    CliLogger.Ok('Instalasi selesai');
  }

  private async configureSshd(): Promise<void> {
    const conf = '/etc/ssh/sshd_config';
    const bak = `${conf}.bak`;

    await fsp.rename(conf, bak);
    await Bun.write(conf, sshdConfig);

    if ((await Bun.$`sshd -t`.nothrow()).exitCode !== 0) {
      CliLogger.Err('Konfigurasi sshd tidak valid, melakukan rollback...');
      await fsp.rename(bak, conf);
      CliLogger.Die('Rollback sshd_config berhasil, instalasi dihentikan.');
    }
    await fsp.rm(bak, { force: true });
  }
}

class Installer implements Step {
  constructor() {
    Bun.$.env({ ...Bun.env, DEBIAN_FRONTEND: 'noninteractive' });
  }

  public async run(): Promise<void> {
    this.shutdown();
    const steps: Step[] = [
      new CheckRoot(),
      new CheckArch(),
      new CheckVirt(),
      new CheckOS(),
      new CheckInternet(),
      new BaseSetup(),
      new SwapSetup(),
      new SysctlSetup(),
      new DropbearInstaller(),
      new WebsocketInstaller(),
      new XrayInstaller(),
      new OvpnInstaller(),
      new WireproxyInstaller(),
      new SlowDnsInstaller(),
      new UdpCustomInstaller(),
      new BadvpnInstaller(),
      new HaproxyInstaller(),
      new IptablesInstaller(),
      new Fail2banInstaller(),
      new FinalInstaller(),
    ];

    for (const step of steps) await step.run();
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
