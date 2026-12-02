class Color {
  public static readonly Reset = '\x1b[0m';
  public static readonly Red = '#ff0000';
  public static readonly Green = '#00ff00';
  public static readonly Blue = '#0087ff';
  public static readonly Yellow = '#ffff00';
}

class Logger {
  public static ok(msg: string): void {
    console.log(`${this.tag('OK', Color.Green)} ${msg}`);
  }
  public static info(msg: string): void {
    console.log(`${this.tag('INFO', Color.Blue)} ${msg}`);
  }
  public static warn(msg: string): void {
    console.warn(`${this.tag('WARN', Color.Yellow)} ${msg}`);
  }
  public static err(msg: string): void {
    console.error(`${this.tag('ERR', Color.Red)} ${msg}`);
  }
  public static die(msg: string): never {
    this.err(msg);
    process.exit(1);
  }

  private static tag(label: string, color: string): string {
    return `${Bun.color(color, 'ansi')}[${label}]${Color.Reset}`;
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
    const virt = (await Bun.$`systemd-detect-virt`.nothrow().quiet().text()).trim();
    if (virt !== 'kvm') Logger.die(`Terdeteksi virtualisasi ${virt || 'none'}, hanya KVM yang didukung.`);
    Logger.ok('Virtualisasi didukung');
  }
}

class Installer {
  constructor() {
    Bun.$.env({ ...process.env, DEBIAN_FRONTEND: 'noninteractive' });
  }

  public async run(): Promise<void> {
    const steps: Step[] = [new Preflight()];

    for (const step of steps) await step.run();
  }
}

await new Installer().run().catch((err) => Logger.die(`Instalasi gagal: ${err}`));
