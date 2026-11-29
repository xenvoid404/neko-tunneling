import os from 'node:os';

type ColorMode = 'bg' | 'fg';

export class Color {
  public static readonly Red = '#FF0000';
  public static readonly Lime = '#00FF00';
  public static readonly AzureBlue = '#0087FF';
  public static readonly Blue = '#005FFF';
  public static Yellow(mode: ColorMode = 'fg'): string {
    return Color.make('#FFFF00', mode);
  }
  public static readonly Orange = '#FFAF00';
  public static readonly White = '#FFFFFF';
  public static readonly Violet = '#AF00FF';
  public static Cyan(mode: ColorMode = 'fg'): string {
    return Color.make('#00FFFF', mode);
  }

  private static make(hex: string, mode: ColorMode): string {
    const c = Bun.color(hex, 'ansi') ?? '';
    return mode === 'bg' ? c.replace('[38;', '[48;') : c;
  }
}

export class Ansi {
  public static readonly Clear = '\x1b[H\x1b[2J';
  public static readonly Reset = '\x1b[0m';
  public static readonly Hide = '\x1b[?25l';
  public static readonly Show = '\x1b[?25h';

  public static Paint(c: string, t: string): string {
    return c + t + Ansi.Reset;
  }
  public static Vlen(t: string): number {
    return Bun.stringWidth(t);
  }
  public static PadEnd(t: string, w: number) {
    return t + ' '.repeat(Math.max(0, w - Ansi.Vlen(t)));
  }
  public static Center(t: string, w: number): string {
    const l = Math.max(0, Math.floor((w - Ansi.Vlen(t)) / 2));
    return Ansi.PadEnd(' '.repeat(l) + t, w);
  }
}

export class System {
  public static async os(key: string): Promise<string> {
    const osRelease = await Bun.file('/etc/os-release').text();
    return osRelease.match(new RegExp(`^${key}="?(.*?)"?$`, 'm'))?.[1] ?? 'Unknown';
  }
  public static memory(): string {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const pctMem = (usedMem / totalMem) * 100;
    return `${Formatter.bytes(usedMem)} / ${Formatter.bytes(totalMem)} (${pctMem.toFixed(0)}%)`;
  }
  public static async env(key: string): Promise<string> {
    const env = await Bun.file('/etc/nekotun/env.conf').text();
    return env.match(new RegExp(`^${key}="?(.*?)"?$`, 'm'))?.[1] ?? 'Unknown';
  }
  public static async uptime(): Promise<string> {
    return (await Bun.$`uptime -p | sed 's/up //'`.text()).trim();
  }
  public static async vnstat() {
    const data = await Bun.$`vnstat --json`.json();
    const traffic = data.interfaces[0].traffic;

    const month = traffic.month[traffic.month.length - 1];
    const rxMonth = Formatter.bytes(month.rx);
    const txMonth = Formatter.bytes(month.tx);
    const totalMonth = Formatter.bytes(month.rx + month.tx);
    const labelMonth = (await Bun.$`date +"%B"`.text()).trim();

    const day = traffic.day[traffic.day.length - 1];
    const rxDay = Formatter.bytes(day.rx);
    const txDay = Formatter.bytes(day.tx);
    const totalDay = Formatter.bytes(day.rx + day.tx);
    const labelDay = (await Bun.$`date +"%A"`.text()).trim();

    const fiveMinute = traffic.fiveminute[traffic.fiveminute.length - 1];
    const rxfiveMinute = Formatter.bytes(fiveMinute.rx);
    const txfiveMinute = Formatter.bytes(fiveMinute.tx);

    return { totalMonth, labelMonth, rxMonth, txMonth, totalDay, labelDay, rxDay, txDay, rxfiveMinute, txfiveMinute };
  }
}

export class Systemctl {
  public static async IsActive(svc: string): Promise<boolean> {
    const status = await Bun.$`systemctl is-active --quiet ${svc}`.nothrow().quiet();
    return status.exitCode === 0;
  }
}

class Formatter {
  public static bytes(bytes: number): string {
    const KB = 1024 ** 1;
    const MB = 1024 ** 2;
    const GB = 1024 ** 3;

    if (bytes >= GB) return `${(bytes / GB).toFixed(1)} GB`;
    if (bytes >= MB) return `${(bytes / MB).toFixed(1)} MB`;
    return `${Math.round(bytes / KB)} KB`;
  }
}
