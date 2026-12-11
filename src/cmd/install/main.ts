import fs from 'node:fs';
import os from 'node:os';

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

class Installer implements Step {
  constructor() {
    Bun.$.env({ ...Bun.env, DEBIAN_FRONTEND: 'noninteractive' });
  }

  public async run(): Promise<void> {
    this.shutdown();
    const steps: Step[] = [new CheckRoot(), new CheckVirt(), new CheckArch(), new CheckOS(), new CheckInternet()];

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
