import type { BoxOptions, CliRenderer } from '@opentui/core';
import { BoxRenderable, fg, t, TextRenderable } from '@opentui/core';

import type { Component } from '#types';
import { Color } from '#utils';

export class Menu implements Component {
  private readonly opts: BoxOptions;
  private readonly items: { key: string; label: string }[] = [];
  private cols = 1;

  constructor(
    private readonly renderer: CliRenderer,
    opts: BoxOptions = {},
  ) {
    this.opts = { flexDirection: 'row', width: '100%', ...opts };
  }

  public Build(): BoxRenderable {
    const root = new BoxRenderable(this.renderer, this.opts);
    const per = Math.ceil(this.items.length / this.cols);

    for (let c = 0; c < this.cols; c++) {
      const col = new BoxRenderable(this.renderer, { flexDirection: 'column', flexGrow: 1, paddingLeft: 1 });
      for (const item of this.items.slice(c * per, (c + 1) * per)) {
        const key = fg(Color.Blue)(`${item.key}.)`);
        const bullet = fg(Color.Orange)('⋈');
        col.add(new TextRenderable(this.renderer, { content: t`${key} ${bullet} ${item.label}` }));
      }
      root.add(col);
    }

    return root;
  }

  public Cols(c: number): this {
    this.cols = c;
    return this;
  }
  public Item(key: string, label: string): this {
    this.items.push({ key, label });
    return this;
  }
}
