import fs from 'node:fs';
import os from 'node:os';

import { CliLogger } from '#lib/logger';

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

class Installer implements Step {
  constructor() {
    Bun.$.env({ ...Bun.env, DEBIAN_FRONTEND: 'noninteractive' });
  }

  public async run(): Promise<void> {
    this.shutdown();
    const steps: Step[] = [new CheckRoot(), new CheckVirt(), new CheckArch()];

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
