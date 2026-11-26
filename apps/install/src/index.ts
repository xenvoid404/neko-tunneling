import fsp from 'node:fs/promises';

class Config {
  public static readonly downloadConnectTimeout = 3;
  public static readonly downloadMaxTime = 300;
  public static readonly downloadRetries = 3;
  public static readonly downloadRetryDelay = 2;
  public static readonly minOsVersion: Record<string, number> = { debian: 12, ubuntu: 24 };
  public static readonly repoUrl = 'https://cdn.nekopay.web.id';
  public static readonly swapTargetMb = 2048;
  public static readonly swapToleranceMb = 16;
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
    await Bun.$`apt install -yq curl wget screen build-essential software-properties-common`.nothrow();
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

class Installer {
  constructor() {
    Bun.$.env({ ...process.env, DEBIAN_FRONTEND: 'noninteractive' });
  }

  public async run(): Promise<void> {
    const steps: Step[] = [new Preflight(), new BaseSetup(), new SwapManager(), new SysctlSetup()];

    for (const step of steps) await step.run();
  }
}

await new Installer().run().catch((err) => Logger.die(`Instalasi gagal: ${err}`));
