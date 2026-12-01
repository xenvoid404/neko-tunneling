import { CliRenderer, createCliRenderer, ScrollBoxRenderable } from '@opentui/core';

import type { Screen } from '#types';

export class App {
  public renderer!: CliRenderer;
  public layout!: ScrollBoxRenderable;
  private stack: Screen[] = [];

  public async run(home: Screen): Promise<void> {
    this.renderer = await createCliRenderer({});
    this.layout = new ScrollBoxRenderable(this.renderer, {
      width: 50,
      height: '100%',
      stickyScroll: true,
      stickyStart: 'bottom',
      scrollbarOptions: { visible: false },
      contentOptions: { flexDirection: 'column' },
      viewportCulling: true,
      onMouseUp: () => this.stack.at(-1)?.OnShow?.(),
    });

    this.renderer.root.add(this.layout);
    return this.goto(home);
  }

  public async back(): Promise<void> {
    this.stack.pop();
    const s = this.stack.at(-1);
    if (s) await this.show(s);
  }
  public async goto(s: Screen): Promise<void> {
    await this.show(s);
    this.stack.push(s);
  }
  public async refresh(): Promise<void> {
    const s = this.stack.at(-1);
    if (s) await this.show(s);
  }
  public quit(): void {
    this.renderer.destroy();
  }

  private async show(s: Screen): Promise<void> {
    await s.Init?.();
    this.clear();
    s.View(this);
    s.OnShow?.();
  }
  private clear(): void {
    for (const child of [...this.layout.content.getChildren()]) {
      this.layout.content.remove(child);
      child.destroyRecursively();
    }
  }
}
