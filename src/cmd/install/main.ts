import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';

import sysctlConf from '#assets/sysctl/99-nekotun.conf' with { type: 'text' };
import { CliLogger } from '#lib/logger';
import { FileManager } from '#utils/file-manager';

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
class Installer implements Step {
  constructor() {
    Bun.$.env({ ...Bun.env, DEBIAN_FRONTEND: 'noninteractive' });
  }

  public async run(): Promise<void> {
    this.shutdown();
    const steps: Step[] = [
      new CheckRoot(),
      new CheckVirt(),
      new CheckArch(),
      new CheckOS(),
      new CheckInternet(),
      new BaseSetup(),
      new SwapSetup(),
      new SysctlSetup(),
    ];

    for (const step of steps) await step.run();
  }

  private shutdown(): void {
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
      process.once(signal, () => {
        CliLogger.Warn(`Menerima sinyal ${signal}, instalasi dihentikan.`);
        process.exit(128 + os.constants.signals[signal]);
      });
      process.on('exit', () => this.cleanup());
    }
  }
  private cleanup(): void {
    fs.unlinkSync(process.execPath);
  }
}

await new Installer().run().catch((err) => CliLogger.Die(`Instalasi gagal: ${err}`));
