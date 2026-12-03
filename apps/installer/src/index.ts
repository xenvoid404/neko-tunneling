import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';

import badVpnBin from '#assets/bin/badvpn' with { type: 'file' };
import neofetchBin from '#assets/bin/neofetch' with { type: 'file' };
import slowDnsBin from '#assets/bin/slowdns' with { type: 'file' };
import websocketBin from '#assets/bin/websocket' with { type: 'file' };
import wgcfBin from '#assets/bin/wgcf' with { type: 'file' };
import wireproxyBin from '#assets/bin/wireproxy' with { type: 'file' };
import xrayBin from '#assets/bin/xray' with { type: 'file' };
import profile from '#assets/config/.profile' with { type: 'text' };
import sysctlNekotun from '#assets/config/99-nekotun.conf' with { type: 'text' };
import dropbearConf from '#assets/config/dropbear' with { type: 'text' };
import envConf from '#assets/config/env.conf' with { type: 'text' };
import haproxyConf from '#assets/config/haproxy.cfg' with { type: 'text' };
import issueNet from '#assets/config/issue.net' with { type: 'text' };
import jailLocal from '#assets/config/jail.local' with { type: 'text' };
import openvpnConf from '#assets/config/openvpn.conf' with { type: 'text' };
import rulesV4 from '#assets/config/rules.v4' with { type: 'text' };
import rulesV6 from '#assets/config/rules.v6' with { type: 'text' };
import sshdConfig from '#assets/config/sshd_config' with { type: 'text' };
import warpConf from '#assets/config/warp.conf' with { type: 'text' };
import websocketYml from '#assets/config/websocket.yml' with { type: 'text' };
import badVpnSvc from '#assets/systemd/badvpn.service' with { type: 'text' };
import slowDnsSvc from '#assets/systemd/slowdns.service' with { type: 'text' };
import websocketSvc from '#assets/systemd/websocket.service' with { type: 'text' };
import wireproxySvc from '#assets/systemd/wireproxy.service' with { type: 'text' };
import xraySvc from '#assets/systemd/xray.service' with { type: 'text' };
import xrayLogConf from '#assets/xray/000-log.json' with { type: 'text' };
import xrayApiConf from '#assets/xray/001-api.json' with { type: 'text' };
import xrayVmessConf from '#assets/xray/002-vmess.json' with { type: 'text' };
import xrayVlessConf from '#assets/xray/003-vless.json' with { type: 'text' };
import xrayTrojanConf from '#assets/xray/004-trojan.json' with { type: 'text' };
import xrayOutboundsConf from '#assets/xray/005-outbounds.json' with { type: 'text' };
import xrayPolicyConf from '#assets/xray/006-policy.json' with { type: 'text' };
import xrayRoutingConf from '#assets/xray/007-routing.json' with { type: 'text' };
import xrayStatsConf from '#assets/xray/008-stats.json' with { type: 'text' };
import xrayGeoip from '#assets/xray/geoip.dat' with { type: 'file' };
import xrayGeosite from '#assets/xray/geosite.dat' with { type: 'file' };

class Logger {
  public static ok(msg: string): void {
    console.log(`${this.tag('OK', '#00ff00')} ${msg}`);
  }
  public static info(msg: string): void {
    console.log(`${this.tag('INFO', '#0087ff')} ${msg}`);
  }
  public static warn(msg: string): void {
    console.warn(`${this.tag('WARN', '#ffff00')} ${msg}`);
  }
  public static err(msg: string): void {
    console.error(`${this.tag('ERR', '#ff0000')} ${msg}`);
  }
  public static die(msg: string): never {
    this.err(msg);
    process.exit(1);
  }

  private static tag(label: string, color: string): string {
    return `${Bun.color(color, 'ansi')}[${label}]\x1b[0m`;
  }
}

class FileClient {
  public static async ensureLine(dest: string, line: string): Promise<void> {
    const file = Bun.file(dest);
    const text = (await file.exists()) ? await file.text() : '';
    if (text.split('\n').includes(line)) return;
    await fsp.appendFile(dest, `${text === '' || text.endsWith('\n') ? '' : '\n'}${line}\n`);
  }
  public static async resetDir(dir: string): Promise<void> {
    await fsp.rm(dir, { recursive: true, force: true });
    await fsp.mkdir(dir, { recursive: true });
  }
}

class Systemctl {
  public static async stop(svc: string): Promise<void> {
    await Bun.$`systemctl disable --now ${svc}`.nothrow();
  }
  public static async enable(svc: string): Promise<void> {
    await Bun.$`systemctl daemon-reload`;
    await Bun.$`systemctl enable ${svc}`.nothrow();
  }
  public static async start(svc: string): Promise<boolean> {
    await this.enable(svc);
    await Bun.$`systemctl restart ${svc}`.nothrow();

    if ((await Bun.$`systemctl is-active --quiet ${svc}`.nothrow()).exitCode === 0) {
      Logger.ok(`Service ${svc} aktif.`);
      return true;
    }

    Logger.err(`Service ${svc} gagal jalan. Log terakhir:`);
    await Bun.$`journalctl -u ${svc} -n 15 --no-pager`.nothrow();
    return false;
  }
  public static async killPorts(ports: number[]): Promise<void> {
    const out = await Bun.$`ss -tulnpH`.nothrow().text();

    for (const line of out.split('\n')) {
      const local = line.trim().split(/\s+/)[4] ?? '';
      const port = Number(local.slice(local.lastIndexOf(':') + 1));
      if (!ports.includes(port)) continue;

      for (const [, pid] of line.matchAll(/pid=(\d+)/g)) {
        try {
          process.kill(Number(pid), 'SIGKILL');
        } catch {
          // proses sudah tidak ada
        }
      }
    }
  }
}

class Shutdown {
  public register(): void {
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
      process.once(signal, () => {
        Logger.warn(`Menerima ${signal}, menghentikan instalasi...`);
        process.exit(128 + os.constants.signals[signal]);
      });
    }
    process.on('exit', () => this.cleanup());
  }

  private cleanup(): void {
    fs.rmSync(Bun.main, { force: true });
    Logger.info('Instalasi dihentikan');
  }
}

interface Step {
  run(): Promise<void>;
}

class Preflight implements Step {
  private readonly minOsVersion: Record<string, number> = { debian: 12, ubuntu: 24 };

  public async run(): Promise<void> {
    this.checkRoot();
    this.checkArch();
    await this.checkVirt();
    await this.checkOs();
    await this.checkInternet();
  }

  private checkRoot(): void {
    Logger.info('Cek root..');
    if (process.getuid?.() !== 0) Logger.die('Jalankan sebagai root (sudo atau login root langsung).');
    Logger.ok('Akses root');
  }
  private checkArch(): void {
    Logger.info('Cek arsitektur CPU..');
    if (process.arch !== 'x64') {
      Logger.die(`Arsitektur ${process.arch} tidak didukung. Script ini hanya untuk amd64 (x86_64).`);
    }
    Logger.ok('Arsitektur CPU didukung');
  }
  private async checkVirt(): Promise<void> {
    Logger.info('Cek jenis virtualisasi..');
    const virt = (await Bun.$`systemd-detect-virt`.nothrow().quiet().text()).trim();
    if (virt !== 'kvm') Logger.die(`Terdeteksi virtualisasi ${virt || 'none'}, hanya KVM yang didukung.`);
    Logger.ok('Virtualisasi didukung');
  }
  private async checkOs(): Promise<void> {
    Logger.info('Cek sistem operasi..');

    const file = Bun.file('/etc/os-release');
    if (!(await file.exists())) Logger.die('Tidak bisa mendeteksi OS (/etc/os-release tidak ada).');

    const text = await file.text();
    const vars = Object.fromEntries(
      Array.from(text.matchAll(/^(\w+)=["']?([^"'\n]*)/gm), (m) => [m[1]!, m[2]!] as const),
    );
    const id = vars.ID ?? '';
    const version = vars.VERSION_ID ?? '';

    const min = this.minOsVersion[id];
    if (min === undefined) Logger.die(`OS tidak didukung: ${id}`);
    else if ((parseInt(version, 10) || 0) < min) Logger.die(`Butuh ${id} ${min}+, ini ${version}.`);

    Logger.ok(`${id} ${version} didukung.`);
  }
  private async checkInternet(): Promise<void> {
    Logger.info('Cek koneksi internet...');

    if (!(await this.isOnline())) {
      Logger.warn('Mencoba memperbaiki resolver...');
      FileClient.ensureLine('/etc/resolv.conf', 'nameserver 1.1.1.1');
      FileClient.ensureLine('/etc/resolv.conf', 'nameserver 8.8.8.8');
      if (!(await this.isOnline())) Logger.die('Tidak ada koneksi internet. Cek jaringan VPS.');
    }

    Logger.ok('Internet tersedia');
  }

  private isOnline(): Promise<boolean> {
    return fetch('https://google.com', { method: 'HEAD', signal: AbortSignal.timeout(5000) }).then(
      () => true,
      () => false,
    );
  }
}

class BaseSetup implements Step {
  public async run(): Promise<void> {
    Logger.info('Konfigurasi dasar sistem');
    await Bun.$`apt remove --purge -yq nginx apache2`.nothrow();
    await Bun.$`apt update && apt upgrade -yq`.nothrow();
    await Bun.$`apt clean && apt autoremove -yq`.nothrow();
    await Bun.$`apt install -yq curl vnstat wget screen build-essential software-properties-common`.nothrow();
    Logger.ok('Setup dasar selesai');
  }
}

class SwapManager implements Step {
  private readonly swapTargetMb = 2048;
  private readonly swapToleranceMb = 16;

  public async run(): Promise<void> {
    Logger.info('Konfigurasi swap memori');
    const meminfo = await Bun.file('/proc/meminfo').text();
    const currentMb = Math.floor(Number(meminfo.match(/^SwapTotal:\s+(\d+)/m)?.[1] ?? 0) / 1024);
    const deficitMb = this.swapTargetMb - currentMb;
    if (deficitMb > this.swapToleranceMb) await this.createSwapFile(deficitMb);
    Logger.ok('Swap memori berhasil diatur.');
  }

  private async createSwapFile(sizeMb: number): Promise<void> {
    let file = '/swapfile';
    for (let i = 2; await Bun.file(file).exists(); i++) file = `/swapfile${i}`;

    await Bun.$`dd if=/dev/zero of=${file} bs=1M count=${sizeMb}`;
    await fsp.chmod(file, 0o600);
    await Bun.$`mkswap ${file}`;
    await Bun.$`swapon ${file}`;
    await FileClient.ensureLine('/etc/fstab', `${file} none swap sw 0 0`);
  }
}

class SysctlSetup implements Step {
  public async run(): Promise<void> {
    Logger.info('Konfigurasi sysctl');
    await Bun.write('/etc/sysctl.d/99-nekotun.conf', sysctlNekotun);
    await Bun.$`sysctl --system`.nothrow();
    const cc = (await Bun.$`sysctl -n net.ipv4.tcp_congestion_control`.nothrow().text()).trim();
    if (cc === 'bbr') Logger.ok('BBR aktif');
    else Logger.warn(`BBR tidak aktif (${cc}), kernel VPS mungkin tidak mendukung.`);
  }
}

class EnvSetup implements Step {
  private readonly dir = '/etc/nekotun';
  private readonly dbDir = '/var/lib/nekotun';

  public async run(): Promise<void> {
    Logger.info('Setup environment');

    await FileClient.resetDir(this.dir);
    await FileClient.resetDir(this.dbDir);

    const res = await fetch('http://ip-api.com/json/', { method: 'GET', signal: AbortSignal.timeout(5000) });
    if (!res.ok) Logger.die('Setup environment gagal');
    const data = (await res.json()) as any;
    await Bun.write(
      '/etc/nekotun/env.conf',
      envConf
        .replaceAll('__APP_KEY__', crypto.randomBytes(16).toString('hex'))
        .replaceAll('__APP_IP__', data.query)
        .replaceAll('__APP_CITY__', data.city)
        .replaceAll('__APP_ISP__', data.isp)
        .replaceAll('__DB_URL__', `${this.dbDir}/sqlite.db`),
    );

    Logger.ok('Setup environment selesai');
  }
}

class DropbearInstaller implements Step {
  public async run(): Promise<void> {
    Logger.info('Instalasi dropbear');

    await Bun.$`apt install -yq dropbear`.nothrow();
    await Systemctl.stop('dropbear');
    await Systemctl.killPorts([90, 143, 69]);

    await FileClient.ensureLine('/etc/shells', '/bin/false');
    await FileClient.ensureLine('/etc/shells', '/usr/sbin/nologin');

    await Bun.write('/etc/issue.net', issueNet);
    await Bun.write('/etc/default/dropbear', dropbearConf);

    if (!(await Systemctl.start('dropbear'))) Logger.die('Dropbear gagal dijalankan.');
  }
}

class SlowDnsInstaller implements Step {
  private readonly dir = '/etc/slowdns';
  private readonly keyPath = `${this.dir}/server.key`;
  private readonly pubPath = `${this.dir}/server.pub`;

  public async run(): Promise<void> {
    Logger.info('Instalasi SlowDns');

    await Systemctl.stop('slowdns');
    await Systemctl.killPorts([5300]);
    await FileClient.resetDir(this.dir);

    await Bun.write('/usr/local/sbin/slowdns', Bun.file(slowDnsBin));
    await fsp.chmod('/usr/local/sbin/slowdns', 0o755);
    await Bun.write('/etc/systemd/system/slowdns.service', slowDnsSvc);

    await Bun.$`/usr/local/sbin/slowdns -gen-key -privkey-file ${this.keyPath} -pubkey-file ${this.pubPath}`;
    await fsp.chmod(this.keyPath, 0o600);

    if (!(await Systemctl.start('slowdns'))) Logger.die('SlowDns gagal dijalankan.');
  }
}

class WebsocketInstaller implements Step {
  public async run(): Promise<void> {
    Logger.info('Instalasi proxy websocket');

    await Systemctl.stop('websocket');
    await Systemctl.killPorts([1230]);

    await Bun.write('/usr/local/sbin/websocket', Bun.file(websocketBin));
    await fsp.chmod('/usr/local/sbin/websocket', 0o755);
    await Bun.write('/usr/local/sbin/websocket.yml', websocketYml);
    await Bun.write('/etc/systemd/system/websocket.service', websocketSvc);

    if (!(await Systemctl.start('websocket'))) Logger.die('Websocket gagal dijalankan.');
  }
}

class WireproxyInstaller implements Step {
  private readonly dir = '/etc/wireproxy';
  private readonly confPath = `${this.dir}/warp.conf`;
  private readonly retries = 3;

  public async run(): Promise<void> {
    Logger.info('Instalasi WARP (wireproxy)');

    await Systemctl.stop('wireproxy');
    await Systemctl.killPorts([40000]);
    await FileClient.resetDir(this.dir);

    await Bun.write('/usr/local/bin/wgcf', Bun.file(wgcfBin));
    await fsp.chmod('/usr/local/bin/wgcf', 0o755);
    await Bun.write('/usr/local/sbin/wireproxy', Bun.file(wireproxyBin));
    await fsp.chmod('/usr/local/sbin/wireproxy', 0o755);
    await Bun.write(this.confPath, warpConf);
    await Bun.write('/etc/systemd/system/wireproxy.service', wireproxySvc);

    const profile = await this.registerAndGenerate();
    await this.renderConf(profile);
  }

  private async registerAndGenerate(): Promise<string> {
    let registered = false;
    for (let attempt = 1; attempt <= this.retries && !registered; attempt++) {
      registered =
        (await Bun.$`wgcf register --accept-tos --config wgcf-account.toml`.cwd(this.dir).nothrow()).exitCode === 0;
      if (!registered) {
        Logger.warn(`Gagal registrasi WARP (${attempt}/${this.retries}). Retry 3 detik...`);
        await Bun.sleep(3000);
      }
    }

    if (!registered) return '';

    await Bun.$`wgcf generate --config wgcf-account.toml --profile wgcf-profile.conf`.cwd(this.dir).nothrow();
    const file = Bun.file(`${this.dir}/wgcf-profile.conf`);
    return (await file.exists()) ? await file.text() : '';
  }

  private async renderConf(profile: string): Promise<void> {
    const field = (key: string): string => profile.match(new RegExp(`^${key}\\s*=\\s*(.+)$`, 'm'))?.[1]?.trim() ?? '';
    const privateKey = field('PrivateKey');
    const publicKey = field('PublicKey');
    const endpoint = field('Endpoint');
    const ready = Boolean(privateKey && publicKey && endpoint);

    const conf = (await Bun.file(this.confPath).text())
      .replaceAll('__PRIVATE_KEY__', ready ? privateKey : 'ISI_MANUAL_PRIVATE_KEY_DISINI')
      .replaceAll('__PUBLIC_KEY__', ready ? publicKey : 'ISI_MANUAL_PUBLIC_KEY_DISINI')
      .replaceAll('__ENDPOINT__', ready ? endpoint : 'engage.cloudflareclient.com:2408');
    await Bun.write(this.confPath, conf);

    if (!ready) {
      await Systemctl.enable('wireproxy');
      Logger.warn('File WARP terpasang, tetapi kredensial kosong.');
      Logger.warn(`Isi manual di ${this.confPath} lalu: systemctl restart wireproxy`);
      return;
    }

    await Systemctl.start('wireproxy');
  }
}

class XrayInstaller implements Step {
  private readonly confDir = '/etc/xray/conf.d';
  private readonly assetDir = '/usr/local/share/xray';
  private readonly logDir = '/var/log/xray';

  public async run(): Promise<void> {
    Logger.info('Instalasi xray');

    await Systemctl.stop('xray');
    await Systemctl.killPorts([62789, 10001, 10011, 10021, 10002, 10012, 10022, 10003, 10013, 10023]);

    await FileClient.resetDir(this.confDir);
    await FileClient.resetDir(this.assetDir);
    await FileClient.resetDir(this.logDir);

    await Bun.write(`${this.confDir}/000-log.json`, xrayLogConf);
    await Bun.write(`${this.confDir}/001-api.json`, xrayApiConf);
    await Bun.write(`${this.confDir}/002-vmess.json`, xrayVmessConf.replaceAll('__UUID__', Bun.randomUUIDv7()));
    await Bun.write(`${this.confDir}/003-vless.json`, xrayVlessConf.replaceAll('__UUID__', Bun.randomUUIDv7()));
    await Bun.write(`${this.confDir}/004-trojan.json`, xrayTrojanConf.replaceAll('__UUID__', Bun.randomUUIDv7()));
    await Bun.write(`${this.confDir}/005-outbounds.json`, xrayOutboundsConf);
    await Bun.write(`${this.confDir}/006-policy.json`, xrayPolicyConf);
    await Bun.write(`${this.confDir}/007-routing.json`, xrayRoutingConf);
    await Bun.write(`${this.confDir}/008-stats.json`, xrayStatsConf);

    await Bun.write(`${this.assetDir}/geoip.dat`, Bun.file(xrayGeoip));
    await Bun.write(`${this.assetDir}/geosite.dat`, Bun.file(xrayGeosite));

    await Bun.write('/usr/local/sbin/xray', Bun.file(xrayBin));
    await fsp.chmod('/usr/local/sbin/xray', 0o755);
    await Bun.write('/etc/systemd/system/xray.service', xraySvc);

    if (!(await Systemctl.start('xray'))) Logger.die('Xray gagal dijalankan.');
  }
}

class OvpnInstaller implements Step {
  private readonly dir = '/etc/openvpn/server';
  private readonly instances = [
    { name: 'tcp', proto: 'tcp', port: 1194, subnet: '10.8.0.0' },
    { name: 'udp', proto: 'udp', port: 25000, subnet: '20.8.0.0' },
  ];

  public async run(): Promise<void> {
    Logger.info('Instalasi OpenVPN');

    await Bun.$`apt install -yq openvpn`.nothrow();
    for (const { name } of this.instances) await Systemctl.stop(`openvpn-server@${name}`);
    await Systemctl.killPorts([1194, 25000]);

    await this.generatePki();
    const plugin = await this.findPamPlugin();
    for (const { name, proto, port, subnet } of this.instances) {
      const conf = openvpnConf
        .replaceAll('__PORT__', String(port))
        .replaceAll('__PROTO__', proto)
        .replaceAll('__SUBNET__', subnet)
        .replaceAll('__PLUGIN__', plugin);
      await Bun.write(`${this.dir}/${name}.conf`, conf);

      if (!(await Systemctl.start(`openvpn-server@${name}`))) Logger.die(`OpenVPN ${name} gagal dijalankan.`);
    }
  }

  private async generatePki(): Promise<void> {
    await Bun.write(`${this.dir}/server.ext`, 'extendedKeyUsage=serverAuth\n');

    const caSubj = '/C=US/ST=Dragon/L=Butterfly/O=ShadowBan/CN=Nekotun-CA';
    const srvSubj = '/C=US/ST=Dragon/L=Butterfly/O=ShadowBan/CN=Nekotun-Server';

    await Bun.$`openssl req -x509 -newkey rsa:2048 -nodes -days 3650 -keyout ${this.dir}/ca.key -out ${this.dir}/ca.crt -subj ${caSubj}`.nothrow();
    await Bun.$`openssl req -newkey rsa:2048 -nodes -keyout ${this.dir}/server.key -out ${this.dir}/server.csr -subj ${srvSubj}`.nothrow();
    await Bun.$`openssl x509 -req -in ${this.dir}/server.csr -CA ${this.dir}/ca.crt -CAkey ${this.dir}/ca.key -CAcreateserial -out ${this.dir}/server.crt -days 3650 -extfile ${this.dir}/server.ext`.nothrow();
    await Bun.$`openssl dhparam -out ${this.dir}/dh.pem 2048`.nothrow();

    for (const key of ['ca.key', 'server.key']) await fsp.chmod(`${this.dir}/${key}`, 0o600);
    for (const tmp of ['server.csr', 'server.ext', 'ca.srl']) await fsp.rm(`${this.dir}/${tmp}`, { force: true });
  }
  private async findPamPlugin(): Promise<string> {
    const files = await Bun.$`dpkg -L openvpn`.text();
    const path = files.split('\n').find((file) => file.endsWith('openvpn-plugin-auth-pam.so'));

    if (path) return path;
    return Logger.die('Plugin PAM OpenVPN tidak ditemukan.');
  }
}

class BadvpnInstaller implements Step {
  public async run(): Promise<void> {
    Logger.info('Instalasi badvpn');

    await Systemctl.stop('badvpn');
    await Systemctl.killPorts([36712]);

    await Bun.write('/usr/local/sbin/badvpn', Bun.file(badVpnBin));
    await fsp.chmod('/usr/local/sbin/badvpn', 0o755);
    await Bun.write('/etc/systemd/system/badvpn.service', badVpnSvc);

    if (!(await Systemctl.start('badvpn'))) Logger.die('Badvpn gagal dijalankan.');
  }
}

class HaproxyInstaller implements Step {
  private readonly dir = '/etc/haproxy';
  private readonly confPath = `${this.dir}/haproxy.cfg`;

  public async run(): Promise<void> {
    Logger.info('Instalasi HAProxy');

    await Bun.$`apt install -yq haproxy`;
    await Systemctl.stop('haproxy');
    await Systemctl.killPorts([80, 8080, 443, 444, 8443]);

    await FileClient.resetDir(this.dir);
    await Bun.write(this.confPath, haproxyConf);
    await this.createSelfSignedCert();

    await Bun.$`haproxy -c -f ${this.confPath}`;
    if (!(await Systemctl.start('haproxy'))) Logger.die('HAProxy gagal dijalankan.');
  }

  private async createSelfSignedCert(): Promise<void> {
    const certs = `${this.dir}/certs`;
    const key = `${certs}/key.pem`;
    const crt = `${certs}/crt.pem`;
    const pem = `${certs}/haproxy.pem`;
    const subject = `/C=US/ST=Dragon/L=Butterfly/O=ShadowBan/CN=Nekotun-Domain`;

    await fsp.mkdir(certs, { recursive: true });
    await Bun.$`openssl req -x509 -newkey rsa:2048 -nodes -days 3650 -keyout ${key} -out ${crt} -subj ${subject}`.nothrow();
    await Bun.write(pem, (await Bun.file(crt).text()) + (await Bun.file(key).text()));
    await fsp.chmod(pem, 0o600);
  }
}

class IptablesInstaller implements Step {
  public async run(): Promise<void> {
    Logger.info('Instalasi iptables');
    await Bun.$`apt install -yq iptables iptables-persistent`.nothrow();
    await Bun.write('/etc/iptables/rules.v4', rulesV4);
    await Bun.write('/etc/iptables/rules.v6', rulesV6);
    if (!(await Systemctl.start('netfilter-persistent'))) Logger.die('Rules iptables gagal diterapkan.');
  }
}

class Fail2banInstaller implements Step {
  public async run(): Promise<void> {
    Logger.info('Instalasi Fail2ban');
    await Bun.$`apt install -yq fail2ban`;
    await Bun.write('/etc/fail2ban/jail.local', jailLocal);
    if (!(await Systemctl.start('fail2ban'))) Logger.die('Fail2ban gagal dijalankan.');
  }
}

class FinalInstaller implements Step {
  public async run(): Promise<void> {
    Logger.info('Instalasi final');
    await this.configureSshd();
    await Bun.write('/usr/local/bin/neofetch', Bun.file(neofetchBin));
    await fsp.chmod('/usr/local/bin/neofetch', 0o755);
    await Bun.write('/root/.profile', profile);
    Logger.ok('Instalasi selesai');
  }

  private async configureSshd(): Promise<void> {
    const conf = '/etc/ssh/sshd_config';
    const bak = `${conf}.bak`;

    await fsp.rename(conf, bak);
    await Bun.write(conf, sshdConfig);

    if ((await Bun.$`sshd -t`.nothrow()).exitCode !== 0) {
      Logger.err('Konfigurasi sshd tidak valid, melakukan rollback...');
      await fsp.rename(bak, conf);
      Logger.die('Rollback sshd_config berhasil, instalasi dihentikan.');
    }
    await fsp.rm(bak, { force: true });
  }
}

class Installer {
  constructor() {
    Bun.$.env({ ...process.env, DEBIAN_FRONTEND: 'noninteractive' });
  }

  public async run(): Promise<void> {
    new Shutdown().register();
    const steps: Step[] = [
      new Preflight(),
      new BaseSetup(),
      new SwapManager(),
      new SysctlSetup(),
      new EnvSetup(),
      new DropbearInstaller(),
      new SlowDnsInstaller(),
      new WebsocketInstaller(),
      new WireproxyInstaller(),
      new XrayInstaller(),
      new OvpnInstaller(),
      new BadvpnInstaller(),
      new HaproxyInstaller(),
      new IptablesInstaller(),
      new Fail2banInstaller(),
      new FinalInstaller(),
    ];

    for (const step of steps) await step.run();
  }
}

await new Installer().run().catch((err) => Logger.die(`Instalasi gagal: ${err}`));
