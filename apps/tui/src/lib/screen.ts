import type { App } from './app';

export abstract class Screen {
  abstract view(): string[];
  abstract onKey(key: string, app: App): void;

  public async load(): Promise<void> {}
}
