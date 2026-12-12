import pino from 'pino';
import type { Logger as PinoLogger } from 'pino';

import { Color } from '#utils/color';

export class Logger {
  private readonly instance: PinoLogger<string>;

  constructor(private readonly children?: PinoLogger<string>) {
    this.instance = this.children ?? pino({ level: 'info' });
  }

  public child(...args: Parameters<PinoLogger<string>['child']>) {
    return new Logger(this.instance.child(...args));
  }
  public debug(...args: Parameters<PinoLogger['debug']>) {
    return this.instance.debug(...args);
  }
  public info(...args: Parameters<PinoLogger['info']>) {
    return this.instance.info(...args);
  }
  public warn(...args: Parameters<PinoLogger['warn']>) {
    return this.instance.warn(...args);
  }
  public error(...args: Parameters<PinoLogger['error']>) {
    return this.instance.error(...args);
  }
}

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
