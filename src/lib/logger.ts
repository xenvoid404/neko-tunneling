import { Color } from '#utils/color';

export class CliLogger {
  public static Ok(msg: string): void {
    console.log(`${this.Tag('OK', Color.Lime)} ${msg}`);
  }
  public static Info(msg: string): void {
    console.log(`${this.Tag('INFO', Color.AzureBlue)} ${msg}`);
  }
  public static Warn(msg: string): void {
    console.warn(`${this.Tag('WARN', Color.Yellow)} ${msg}`);
  }
  public static Err(msg: string): void {
    console.error(`${this.Tag('ERR', Color.Red)} ${msg}`);
  }
  public static Die(msg: string): never {
    this.Err(msg);
    process.exit(1);
  }

  private static Tag(label: string, color: string): string {
    return `${Bun.color(color, 'ansi')}${label}${Color.None}`;
  }
}
