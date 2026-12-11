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

class Installer implements Step {
  constructor() {
    Bun.$.env({ ...Bun.env, DEBIAN_FRONTEND: 'noninteractive' });
  }

  public async run(): Promise<void> {
    this.shutdown();
    const steps: Step[] = [new CheckRoot()];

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
