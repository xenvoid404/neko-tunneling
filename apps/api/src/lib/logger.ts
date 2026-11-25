import pino from 'pino';
import type { Logger as PinoLogger } from 'pino';

import type { Config } from '#config';

export class Logger {
  private readonly instance: PinoLogger<string>;

  constructor(
    private readonly cfg: Config,
    private readonly children?: PinoLogger<string>,
  ) {
    this.instance = this.children ?? pino({ level: this.cfg.LOG_LEVEL });
  }

  public child(...args: Parameters<PinoLogger<string>['child']>) {
    return new Logger(this.cfg, this.instance.child(...args));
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
