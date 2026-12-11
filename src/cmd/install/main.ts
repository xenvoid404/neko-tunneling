import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';

import dropbearConf from '#assets/dropbear/dropbear' with { type: 'text' };
import dropbear2018 from '#assets/dropbear/tarballs/2018.tar.gz' with { type: 'file' };
import dropbear2019 from '#assets/dropbear/tarballs/2019.tar.gz' with { type: 'file' };
import dropbear2020 from '#assets/dropbear/tarballs/2020.tar.gz' with { type: 'file' };
import dropbear2022 from '#assets/dropbear/tarballs/2022.tar.gz' with { type: 'file' };
import dropbear2024 from '#assets/dropbear/tarballs/2024.tar.gz' with { type: 'file' };
import dropbear2025 from '#assets/dropbear/tarballs/2025.tar.gz' with { type: 'file' };
import dropbear2026 from '#assets/dropbear/tarballs/2026.tar.gz' with { type: 'file' };
import envConf from '#assets/sovrin/.env' with { type: 'text' };
import issueNet from '#assets/ssh/issue.net' with { type: 'text' };
import sysctlConf from '#assets/sysctl/99-nekotun.conf' with { type: 'text' };
import websocketBin from '#assets/websocket/websocket' with { type: 'file' };
import websocketSvc from '#assets/websocket/websocket.service' with { type: 'text' };
import websocketYml from '#assets/websocket/websocket.yml' with { type: 'text' };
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
    const res = await fetch('http://ip-api.com/json/', { method: 'GET', signal: AbortSignal.timeout(5000) });
    if (!res.ok) CliLogger.Die('Setup environment gagal');
    const data = (await res.json()) as any;
    await Bun.write(
      this.path,
      envConf
        .replaceAll('__APP_IP__', data.query)
        .replaceAll('__APP_CITY__', data.city)
        .replaceAll('__APP_ISP__', data.isp)
        .replaceAll('__API_TOKEN__', crypto.randomBytes(16).toString('hex')),
      { createPath: true, mode: 0o600 },
    );
    ctx.cfg = new Config(this.path);
    CliLogger.Ok('Setup environment selesai');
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
    await Bun.write(
      '/etc/default/dropbear',
      dropbearConf
        .replaceAll('__DROPBEAR_PORT_1__', String(ctx.cfg.DROPBEAR_PORT_1))
        .replaceAll('__DROPBEAR_PORT_2__', String(ctx.cfg.DROPBEAR_PORT_2))
        .replaceAll('__DROPBEAR_PORT_3__', String(ctx.cfg.DROPBEAR_PORT_3))
        .replaceAll('__BANNER_PATH__', ctx.cfg.BANNER_PATH),
      { createPath: true, mode: 0o644 },
    );

    await Bun.write(ctx.cfg.DROPBEAR_2018_PATH, Bun.file(dropbear2018), { createPath: true, mode: 0o600 });
    await Bun.write(ctx.cfg.DROPBEAR_2019_PATH, Bun.file(dropbear2019), { createPath: true, mode: 0o600 });
    await Bun.write(ctx.cfg.DROPBEAR_2020_PATH, Bun.file(dropbear2020), { createPath: true, mode: 0o600 });
    await Bun.write(ctx.cfg.DROPBEAR_2022_PATH, Bun.file(dropbear2022), { createPath: true, mode: 0o600 });
    await Bun.write(ctx.cfg.DROPBEAR_2024_PATH, Bun.file(dropbear2024), { createPath: true, mode: 0o600 });
    await Bun.write(ctx.cfg.DROPBEAR_2025_PATH, Bun.file(dropbear2025), { createPath: true, mode: 0o600 });
    await Bun.write(ctx.cfg.DROPBEAR_2026_PATH, Bun.file(dropbear2026), { createPath: true, mode: 0o600 });

    const isActive = await Systemctl.Start('dropbear');
    if (!isActive) {
      await Bun.$`journalctl -u dropbear -n 15 --no-pager`.nothrow();
      CliLogger.Die('Dropbear gagal dijalankan.');
    }
    CliLogger.Ok('Service dropbear aktif');
  }
}

class WebsocketInstaller implements Step {
  public async run(ctx: Context): Promise<void> {
    CliLogger.Info('Instalasi proxy websocket');

    await Systemctl.Stop('websocket');
    await System.KillPorts([ctx.cfg.WEBSOCKET_DROPBEAR_PORT, ctx.cfg.WEBSOCKET_OPENSSH_PORT]);

    await Bun.write('/usr/local/sbin/websocket', Bun.file(websocketBin), { createPath: true, mode: 0o755 });
    await Bun.write(
      '/usr/local/sbin/websocket.yml',
      websocketYml
        .replaceAll('__DROPBEAR_PORT_2__', String(ctx.cfg.DROPBEAR_PORT_2))
        .replaceAll('__WEBSOCKET_DROPBEAR_PORT__', String(ctx.cfg.WEBSOCKET_DROPBEAR_PORT))
        .replaceAll('__OPENSSH_PORT_1__', String(ctx.cfg.OPENSSH_PORT_1))
        .replaceAll('__WEBSOCKET_OPENSSH_PORT__', String(ctx.cfg.WEBSOCKET_OPENSSH_PORT)),
      { createPath: true, mode: 0o600 },
    );
    await Bun.write('/etc/systemd/system/websocket.service', websocketSvc);

    const isActive = await Systemctl.Start('websocket');
    if (!isActive) {
      await Bun.$`journalctl -u websocket -n 15 --no-pager`.nothrow();
      CliLogger.Die('Proxy Websocket gagal dijalankan.');
    }
    CliLogger.Ok('Service websocket aktif');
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
