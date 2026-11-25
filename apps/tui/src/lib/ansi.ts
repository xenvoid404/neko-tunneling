export class Ansi {
  public static readonly clear = '\x1b[H\x1b[2J';
  public static readonly hide = '\x1b[?25l';
  public static readonly reset = '\x1b[0m';
  public static readonly show = '\x1b[?25h';

  public static fg(hex: string): string {
    return Bun.color(hex, 'ansi') || Ansi.rgb(38, hex);
  }
  public static bg(hex: string): string {
    return Bun.color(hex, 'ansi')?.replace('[38;', '[48;') || Ansi.rgb(48, hex);
  }
  public static paint(color: string, s: string): string {
    return color + s + Ansi.reset;
  }

  public static vlen(s: string): number {
    return Bun.stringWidth(s);
  }
  public static padEnd(s: string, n: number): string {
    return s + ' '.repeat(Math.max(0, n - Ansi.vlen(s)));
  }
  public static center(s: string, n: number): string {
    const l = Math.max(0, Math.floor((n - Ansi.vlen(s)) / 2));
    return Ansi.padEnd(' '.repeat(l) + s, n);
  }

  private static rgb(mode: 38 | 48, hex: string): string {
    const n = parseInt(hex.replace('#', ''), 16);
    return `\x1b[${mode};2;${(n >> 16) & 255};${(n >> 8) & 255};${n & 255}m`;
  }
}
