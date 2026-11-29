import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';

class Config {
  public static readonly downloadConnectTimeout = 3;
  public static readonly downloadMaxTime = 300;
  public static readonly downloadRetries = 3;
  public static readonly downloadRetryDelay = 2;
  public static readonly minOsVersion: Record<string, number> = { debian: 12, ubuntu: 24 };
  public static readonly repoUrl = 'https://cdn.nekopay.web.id';
  public static readonly swapTargetMb = 2048;
  public static readonly swapToleranceMb = 16;
  public static readonly warpRetries = 5;
}

class Theme {
  public static readonly NC = '\x1b[0m';
  public static readonly RED = '#ff0000';
  public static readonly GREEN = '#00ff00';
  public static readonly BLUE = '#0087ff';
  public static readonly YELLOW = '#ffff00';
}

class Logger {
  public static ok(msg: string): void {
    console.log(`${this.tag('OK', Theme.GREEN)} ${msg}`);
  }

  public static info(msg: string): void {
    console.log(`${this.tag('INFO', Theme.BLUE)} ${msg}`);
  }

  public static warn(msg: string): void {
    console.warn(`${this.tag('WARN', Theme.YELLOW)} ${msg}`);
  }

  public static err(msg: string): void {
    console.error(`${this.tag('ERR', Theme.RED)} ${msg}`);
  }

  public static die(msg: string): never {
    this.err(msg);
    process.exit(1);
  }

  private static tag(label: string, color: string): string {
    return `${Bun.color(color, 'ansi') ?? ''}[${label}]${Theme.NC}`;
  }
}

class FileClient {
  public static async download(rel: string, dest: string, mode?: number): Promise<void> {
    const url = Config.repoUrl + rel;
    const tmp = `${dest}.tmp`;
    const { downloadConnectTimeout, downloadRetries, downloadRetryDelay, downloadMaxTime } = Config;

    try {
      await Bun.$`curl -fL --progress-bar --connect-timeout ${downloadConnectTimeout} --retry ${downloadRetries} --retry-delay ${downloadRetryDelay} --retry-all-errors --max-time ${downloadMaxTime} -o ${tmp} ${url}`;
      if (Bun.file(tmp).size === 0) throw new Error('file kosong');

      if (mode) await fsp.chmod(tmp, mode);
      await fsp.rename(tmp, dest);
    } catch (err) {
      await fsp.rm(tmp, { force: true });
      Logger.die(`Gagal mengunduh ${rel} setelah ${downloadRetries} percobaan: ${err}`);
    }
  }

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
    const virt = (await Bun.$`systemd-detect-virt`.nothrow().text()).trim();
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

    const min = Config.minOsVersion[id];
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
    return fetch(Config.repoUrl, { method: 'HEAD', signal: AbortSignal.timeout(5000) }).then(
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
  public async run(): Promise<void> {
    Logger.info('Konfigurasi swap memori');
    const meminfo = await Bun.file('/proc/meminfo').text();
    const currentMb = Math.floor(Number(meminfo.match(/^SwapTotal:\s+(\d+)/m)?.[1] ?? 0) / 1024);
    const deficitMb = Config.swapTargetMb - currentMb;
    if (deficitMb > Config.swapToleranceMb) await this.createSwapFile(deficitMb);
    Logger.ok('Swap memori berhasil diatur.');
  }

  private async createSwapFile(sizeMb: number): Promise<void> {
    let file = '/swapfile';
    for (let i = 2; await Bun.file(file).exists(); i++) file = `/swapfile${i}`;

    await Bun.$`dd if=/dev/zero of=${file} bs=1M count=${sizeMb}`;
    await fsp.chmod(file, 0o600);
    await Bun.$`mkswap ${file}`.quiet();
    await Bun.$`swapon ${file}`.quiet();
    await FileClient.ensureLine('/etc/fstab', `${file} none swap sw 0 0`);
  }
}

class SysctlSetup implements Step {
  public async run(): Promise<void> {
    Logger.info('Konfigurasi sysctl');
    await FileClient.download('/config/99-nekotun.conf', '/etc/sysctl.d/99-nekotun.conf');
    await Bun.$`sysctl --system`.nothrow();
    const cc = (await Bun.$`sysctl -n net.ipv4.tcp_congestion_control`.nothrow().text()).trim();
    if (cc === 'bbr') Logger.ok('BBR aktif');
    else Logger.warn(`BBR tidak aktif (${cc}), kernel VPS mungkin tidak mendukung.`);
  }
}

class DropbearInstaller implements Step {
  public async run(): Promise<void> {
    Logger.info('Instalasi dropbear');

    const tarball = '/tmp/dropbear.tar.gz';
    const workDir = '/tmp/dropbear-extract';

    await Systemctl.stop('dropbear');
    await Systemctl.killPorts([90, 143, 69]);

    await FileClient.resetDir(workDir);
    await FileClient.download('/dropbear/dropbear-2019.78.tar.gz', tarball);

    await this.installBinaries(tarball, workDir);
    await this.generateHostKeys();
    await this.registerShells();

    await FileClient.download('/config/issue.net', '/etc/issue.net');
    await FileClient.download('/config/dropbear', '/etc/default/dropbear');
    await FileClient.download('/systemd/dropbear.service', '/usr/lib/systemd/system/dropbear.service');

    if (!(await Systemctl.start('dropbear'))) Logger.die('Dropbear gagal dijalankan.');
  }

  private async installBinaries(tarball: string, workDir: string): Promise<void> {
    const bytes = await Bun.file(tarball).bytes();
    await new Bun.Archive(bytes).extract(workDir);

    for (const [name, dest] of [
      ['dropbear', '/usr/sbin/dropbear'],
      ['dropbearkey', '/usr/bin/dropbearkey'],
    ] as const) {
      await fsp.rename(`${workDir}/${name}`, dest);
      await fsp.chmod(dest, 0o755);
    }
  }

  private async generateHostKeys(): Promise<void> {
    await FileClient.resetDir('/etc/dropbear');
    await Bun.$`/usr/bin/dropbearkey -t rsa -f /etc/dropbear/dropbear_rsa_host_key -s 2048`.nothrow();
    await Bun.$`/usr/bin/dropbearkey -t ecdsa -f /etc/dropbear/dropbear_ecdsa_host_key`.nothrow();
  }

  private async registerShells(): Promise<void> {
    await FileClient.ensureLine('/etc/shells', '/bin/false');
    await FileClient.ensureLine('/etc/shells', '/usr/sbin/nologin');
  }
}

class SlowDnsInstaller implements Step {
  public async run(): Promise<void> {
    Logger.info('Instalasi SlowDns');

    const dir = '/etc/slowdns';
    const keyPath = `${dir}/server.key`;
    const pubPath = `${dir}/server.pub`;

    await Systemctl.stop('slowdns');
    await Systemctl.killPorts([5300]);
    await FileClient.resetDir(dir);

    await FileClient.download('/bin/slowdns', '/usr/local/sbin/slowdns', 0o755);
    await FileClient.download('/config/slowdns.conf', '/etc/slowdns/slowdns.conf');
    await FileClient.download('/systemd/slowdns.service', '/etc/systemd/system/slowdns.service');

    await Bun.$`/usr/local/sbin/slowdns -gen-key -privkey-file ${keyPath} -pubkey-file ${pubPath}`;
    await fsp.chmod(keyPath, 0o600);

    if (!(await Systemctl.start('slowdns'))) Logger.die('SlowDns gagal dijalankan.');
  }
}

class WebsocketInstaller implements Step {
  public async run(): Promise<void> {
    Logger.info('Instalasi proxy websocket');

    await Systemctl.stop('websocket');
    await Systemctl.killPorts([1230]);

    await FileClient.download('/bin/websocket', '/usr/local/sbin/websocket', 0o755);
    await FileClient.download('/config/websocket.yml', '/usr/local/sbin/websocket.yml');
    await FileClient.download('/systemd/websocket.service', '/etc/systemd/system/websocket.service');

    if (!(await Systemctl.start('websocket'))) Logger.die('Websocket gagal dijalankan.');
  }
}

class WireproxyInstaller implements Step {
  public async run(): Promise<void> {
    Logger.info('Instalasi WARP (wireproxy)');

    const dir = '/etc/wireproxy';
    const confPath = `${dir}/warp.conf`;

    await Systemctl.stop('wireproxy');
    await Systemctl.killPorts([40000]);
    await FileClient.resetDir(dir);

    await FileClient.download('/bin/wgcf', '/usr/local/bin/wgcf', 0o755);
    await FileClient.download('/bin/wireproxy', '/usr/local/sbin/wireproxy', 0o755);
    await FileClient.download('/config/warp.conf', confPath);
    await FileClient.download('/systemd/wireproxy.service', '/etc/systemd/system/wireproxy.service');

    const profile = await this.registerAndGenerate(dir);
    await this.renderConf(confPath, profile);
  }

  private async registerAndGenerate(dir: string): Promise<string> {
    let registered = false;
    for (let attempt = 1; attempt <= Config.warpRetries && !registered; attempt++) {
      registered =
        (await Bun.$`wgcf register --accept-tos --config wgcf-account.toml`.cwd(dir).nothrow()).exitCode === 0;
      if (!registered) {
        Logger.warn(`Gagal registrasi WARP (${attempt}/${Config.warpRetries}). Retry 3 detik...`);
        await Bun.sleep(3000);
      }
    }

    if (!registered) return '';

    await Bun.$`wgcf generate --config wgcf-account.toml --profile wgcf-profile.conf`.cwd(dir).nothrow();
    const file = Bun.file(`${dir}/wgcf-profile.conf`);
    return (await file.exists()) ? await file.text() : '';
  }

  private async renderConf(confPath: string, profile: string): Promise<void> {
    const field = (key: string): string => profile.match(new RegExp(`^${key}\\s*=\\s*(.+)$`, 'm'))?.[1]?.trim() ?? '';
    const privateKey = field('PrivateKey');
    const publicKey = field('PublicKey');
    const endpoint = field('Endpoint');
    const ready = Boolean(privateKey && publicKey && endpoint);

    const conf = (await Bun.file(confPath).text())
      .replaceAll('__PRIVATE_KEY__', ready ? privateKey : 'ISI_MANUAL_PRIVATE_KEY_DISINI')
      .replaceAll('__PUBLIC_KEY__', ready ? publicKey : 'ISI_MANUAL_PUBLIC_KEY_DISINI')
      .replaceAll('__ENDPOINT__', ready ? endpoint : 'engage.cloudflareclient.com:2408');
    await Bun.write(confPath, conf);

    if (!ready) {
      await Systemctl.enable('wireproxy');
      Logger.warn('File WARP terpasang, tetapi kredensial kosong.');
      Logger.warn(`Isi manual di ${confPath} lalu: systemctl restart wireproxy`);
      return;
    }

    await Systemctl.start('wireproxy');
  }
}

class XrayInstaller implements Step {
  public async run(): Promise<void> {
    Logger.info('Instalasi xray');

    const tarball = '/tmp/xray.tar.gz';
    const workDir = '/tmp/xray-extract';
    const confDir = '/etc/xray/conf.d';

    await Systemctl.stop('xray');
    await Systemctl.killPorts([62789, 10001, 10011, 10021, 10002, 10012, 10022, 10003, 10013, 10023]);

    await FileClient.resetDir(workDir);
    await FileClient.resetDir(confDir);
    await FileClient.resetDir('/usr/local/share/xray');
    await FileClient.resetDir('/var/log/xray');

    await FileClient.download('/xray/conf.tar.gz', tarball);
    await this.installConf(tarball, workDir);
    await fsp.rename(workDir, confDir);

    await FileClient.download('/xray/geodat/geoip.dat', '/usr/local/share/xray/geoip.dat');
    await FileClient.download('/xray/geodat/geosite.dat', '/usr/local/share/xray/geosite.dat');
    await FileClient.download('/bin/xray', '/usr/local/sbin/xray', 0o755);
    await FileClient.download('/systemd/xray.service', '/etc/systemd/system/xray.service');

    if (!(await Systemctl.start('xray'))) Logger.die('Xray gagal dijalankan.');
  }

  private async installConf(tarball: string, workDir: string): Promise<void> {
    const bytes = await Bun.file(tarball).bytes();
    await new Bun.Archive(bytes).extract(workDir);

    const vmessPath = `${workDir}/002-vmess.json`;
    const vlessPath = `${workDir}/003-vless.json`;
    const trojanPath = `${workDir}/004-trojan.json`;

    const vmessRpl = (await Bun.file(vmessPath).text()).replaceAll('__UUID__', Bun.randomUUIDv7());
    await Bun.write(vmessPath, vmessRpl);

    const vlessRpl = (await Bun.file(vlessPath).text()).replaceAll('__UUID__', Bun.randomUUIDv7());
    await Bun.write(vlessPath, vlessRpl);

    const trojanRpl = (await Bun.file(trojanPath).text()).replaceAll('__UUID__', Bun.randomUUIDv7());
    await Bun.write(trojanPath, trojanRpl);
  }
}

class BadvpnInstaller implements Step {
  public async run(): Promise<void> {
    Logger.info('Instalasi badvpn');

    await Systemctl.stop('badvpn');
    await Systemctl.killPorts([36712]);

    await FileClient.download('/bin/badvpn', '/usr/local/sbin/badvpn', 0o755);
    await FileClient.download('/systemd/badvpn.service', '/etc/systemd/system/badvpn.service');

    if (!(await Systemctl.start('badvpn'))) Logger.die('Badvpn gagal dijalankan.');
  }
}

class HaproxyInstaller implements Step {
  public async run(): Promise<void> {
    Logger.info('Instalasi HAProxy');

    const dir = '/etc/haproxy';
    const confPath = `${dir}/haproxy.cfg`;

    await Bun.$`apt install -yq haproxy`;
    await Systemctl.stop('haproxy');
    await Systemctl.killPorts([80, 8080, 443, 444, 8443]);

    await FileClient.resetDir(dir);
    await FileClient.download('/config/haproxy.cfg', confPath);
    await this.createSelfSignedCert(dir);

    await Bun.$`haproxy -c -f ${confPath}`;
    if (!(await Systemctl.start('haproxy'))) Logger.die('HAProxy gagal dijalankan.');
  }

  private async createSelfSignedCert(dir: string): Promise<void> {
    const certs = `${dir}/certs`;
    const key = `${certs}/key.pem`;
    const crt = `${certs}/crt.pem`;
    const pem = `${certs}/haproxy.pem`;
    const subject = `/C=US/ST=Dragon/L=Butterfly/O=Sovereign/CN=changeme`;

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
    await FileClient.download('/config/rules.v4', '/etc/iptables/rules.v4');
    await FileClient.download('/config/rules.v6', '/etc/iptables/rules.v6');
    if (!(await Systemctl.start('netfilter-persistent'))) Logger.die('Rules iptables gagal diterapkan.');
  }
}

class Fail2banInstaller implements Step {
  public async run(): Promise<void> {
    Logger.info('Instalasi Fail2ban');
    await Bun.$`apt install -yq fail2ban`;
    await FileClient.download('/config/jail.local', '/etc/fail2ban/jail.local');
    if (!(await Systemctl.start('fail2ban'))) Logger.die('Fail2ban gagal dijalankan.');
  }
}

class FinalInstaller implements Step {
  public async run(): Promise<void> {
    Logger.info('Instalasi final');

    await Systemctl.stop('sovereign');
    await Systemctl.killPorts([3000]);
    await FileClient.resetDir('/etc/nekotun');

    await this.configureSshd();

    await FileClient.download('/bin/neofetch', '/usr/local/bin/neofetch', 0o755);
    await FileClient.download('/config/.profile', '/root/.profile');
  }

  private async configureSshd(): Promise<void> {
    const sshdConfig = '/etc/ssh/sshd_config';
    const sshdBackup = `${sshdConfig}.bak`;

    await fsp.rename(sshdConfig, sshdBackup);
    await FileClient.download('/config/sshd_config', sshdConfig);

    if ((await Bun.$`sshd -t`.nothrow()).exitCode !== 0) {
      Logger.err('Konfigurasi sshd tidak valid, melakukan rollback...');
      await fsp.rename(sshdBackup, sshdConfig);
      Logger.die('Rollback sshd_config berhasil, instalasi dihentikan.');
    }
    await fsp.rm(sshdBackup, { force: true });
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
      new DropbearInstaller(),
      new SlowDnsInstaller(),
      new WebsocketInstaller(),
      new WireproxyInstaller(),
      new XrayInstaller(),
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
