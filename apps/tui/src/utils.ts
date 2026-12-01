import os from 'node:os';

export class Color {
  public static readonly AzureBlue = '#0087FF';
  public static readonly Blue = '#005FFF';
  public static readonly Cyan = '#00FFFF';
  public static readonly DarkGray = '#1a1a1a';
  public static readonly Lime = '#00FF00';
  public static readonly Orange = '#FFAF00';
  public static readonly Red = '#FF0000';
  public static readonly Violet = '#AF00FF';
  public static readonly White = '#FFFFFF';
  public static readonly Yellow = '#FFFF00';
}

export class System {
  public async os(key: string): Promise<string> {
    const osRelease = await Bun.file('/etc/os-release').text();
    return osRelease.match(new RegExp(`^${key}="?(.*?)"?$`, 'm'))?.[1] ?? 'Unknown';
  }
  public async env(key: string): Promise<string> {
    const env = await Bun.file('/etc/nekotun/env.conf').text();
    return env.match(new RegExp(`^${key}="?(.*?)"?$`, 'm'))?.[1] ?? 'Unknown';
  }
  public async uptime(): Promise<string> {
    return (await Bun.$`uptime -p | sed 's/up //'`.text()).trim();
  }
  public memory(): { totalMem: number; freeMem: number; usedMem: number; pctMem: number } {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const pctMem = (usedMem / totalMem) * 100;
    return { totalMem, freeMem, usedMem, pctMem };
  }
}

export class Vnstat {
  private fmt: Formatter;

  constructor() {
    this.fmt = new Formatter();
  }

  public async month(): Promise<{ rx: string; tx: string; total: string; label: string }> {
    const traffic = await this.get();
    const month = traffic.month[traffic.month.length - 1];
    const rx = this.fmt.bytes(month.rx);
    const tx = this.fmt.bytes(month.tx);
    const total = this.fmt.bytes(month.rx + month.tx);
    const label = (await Bun.$`date +"%B"`.text()).trim();
    return { rx, tx, total, label };
  }
  public async day(): Promise<{ rx: string; tx: string; total: string; label: string }> {
    const traffic = await this.get();
    const day = traffic.day[traffic.day.length - 1];
    const rx = this.fmt.bytes(day.rx);
    const tx = this.fmt.bytes(day.tx);
    const total = this.fmt.bytes(day.rx + day.tx);
    const label = (await Bun.$`date +"%A"`.text()).trim();
    return { rx, tx, total, label };
  }
  public async fiveMinute(): Promise<{ rx: string; tx: string }> {
    const traffic = await this.get();
    const fiveMinute = traffic.fiveminute[traffic.fiveminute.length - 1];
    const rx = this.fmt.bytes(fiveMinute.rx);
    const tx = this.fmt.bytes(fiveMinute.tx);
    return { rx, tx };
  }

  private async get(): Promise<any> {
    const data = await Bun.$`vnstat --json`.json();
    return data.interfaces[0].traffic;
  }
}

export class Systemctl {
  public async isActive(svc: string): Promise<boolean> {
    const status = await Bun.$`systemctl is-active --quiet ${svc}`.nothrow().quiet();
    return status.exitCode === 0;
  }
}

export class Formatter {
  public bytes(b: number): string {
    const KiB = 1024 ** 1;
    const MiB = 1024 ** 2;
    const GiB = 1024 ** 3;

    if (b >= GiB) return `${(b / GiB).toFixed(1)} GiB`;
    if (b >= MiB) return `${(b / MiB).toFixed(1)} MiB`;
    return `${Math.round(b / KiB)} KiB`;
  }
}
