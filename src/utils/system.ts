import fs from 'node:fs';
import os from 'node:os';

export class System {
  public static GetOs(key: string): string {
    const osRelease = fs.readFileSync('/etc/os-release', 'utf-8');
    return osRelease.match(new RegExp(`^${key}="?(.*?)"?$`, 'm'))?.[1] ?? 'Unknown';
  }
  public static GetEnv(key: string): string {
    const env = fs.readFileSync('/etc/sovrin/.env', 'utf-8');
    return env.match(new RegExp(`^${key}="?(.*?)"?$`, 'm'))?.[1] ?? 'Unknown';
  }
  public static GetMemory(): { totalMem: number; freeMem: number; usedMem: number; pctMem: number } {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const pctMem = (usedMem / totalMem) * 100;
    return { totalMem, freeMem, usedMem, pctMem };
  }
  public static async GetUptime(): Promise<string> {
    return (await Bun.$`uptime -p | sed 's/up //'`.text()).trim();
  }
  public static async KillPorts(ports: number[]): Promise<void> {
    const out = await Bun.$`ss -tulnpH`.nothrow().text();

    for (const line of out.split('\n')) {
      const local = line.trim().split(/\s+/)[4] ?? '';
      const port = Number(local.slice(local.lastIndexOf(':') + 1));
      if (!ports.includes(port)) continue;

      for (const [, pid] of line.matchAll(/pid=(\d+)/g)) {
        try {
          process.kill(Number(pid), 'SIGKILL');
        } catch {}
      }
    }
  }
}
