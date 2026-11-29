import { createCliRenderer, ScrollBoxRenderable } from '@opentui/core';
import type { CliRenderer } from '@opentui/core';

import type { Screen } from '#types';

export class App {
  public renderer!: CliRenderer;
  public shell!: ScrollBoxRenderable;
  private stack: Screen[] = [];

  public async goto(s: Screen): Promise<void> {
    this.stack.push(s);
    await this.show(s);
  }
  public async refresh(): Promise<void> {
    const s = this.stack.at(-1);
    if (s) await this.show(s);
  }
  public async back(): Promise<void> {
    this.stack.pop();
    const s = this.stack.at(-1);
    if (s) await this.show(s);
  }
  public quit(): void {
    this.renderer.destroy();
  }

  public async run(home: Screen): Promise<void> {
    this.renderer = await createCliRenderer({ exitOnCtrlC: true });
    this.renderer.on('resize', () => {
      this.shell.scrollTop = this.shell.scrollHeight;
      this.stack.at(-1)?.onShow?.();
    });
    await this.goto(home);
  }

  private async show(s: Screen): Promise<void> {
    const old = this.shell;
    this.shell = new ScrollBoxRenderable(this.renderer, {
      flexDirection: 'column',
      width: 50,
      height: '100%',
      stickyScroll: true,
      stickyStart: 'bottom',
      scrollbarOptions: { visible: false },
    });
    try {
      await s.mount(this);
    } catch (err) {
      this.shell = old;
      throw err;
    }
    old?.destroyRecursively();
    this.renderer.root.add(this.shell);
    s.onShow?.();
  }
}
