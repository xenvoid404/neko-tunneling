import { Ansi } from './ansi';
import type { Screen } from './screen';

export class App {
  private current!: Screen;
  private queue: Promise<void | boolean> = Promise.resolve();

  public screen(s: Screen) {
    this.current = s;
    return this;
  }
  public async goto(s: Screen) {
    this.current = s;
    await this.refresh();
  }
  public async refresh() {
    await this.current.load();
    this.render();
  }
  public render() {
    process.stdout.write(Ansi.clear + this.current.view().join('\n'));
  }
  public quit() {
    process.stdout.write(Ansi.show + Ansi.clear);
    process.stdin.setRawMode(false);
    process.exit(0);
  }

  public run() {
    if (!process.stdin.isTTY) {
      console.error('Harus dijalankan di terminal (TTY).');
      process.exit(1);
    }

    process.stdout.write(Ansi.hide);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (k: string) => {
      if (k === '\x03') return this.quit();
      this.queue = this.queue
        .then(() => this.current.onKey(k, this))
        .catch((err) => process.stderr.write(`\n [onKey error] ${err?.message ?? err}\n`));
    });
    process.stdout.on('resize', () => this.render());
    process.on('exit', () => process.stdout.write(Ansi.show));

    void this.refresh();
  }
}
