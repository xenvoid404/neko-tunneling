import type { BoxOptions, CliRenderer } from '@opentui/core';
import { BoxRenderable, fg, t, TextRenderable } from '@opentui/core';

import type { Component } from '#types';
import { Color } from '#utils';

export class StatusBar implements Component {
  private readonly opts: BoxOptions;
  private readonly items: { label: string; ok: boolean }[] = [];

  constructor(
    private readonly renderer: CliRenderer,
    opts: BoxOptions = {},
  ) {
    this.opts = {
      flexDirection: 'row',
      width: '100%',
      justifyContent: 'center',
      gap: 1,
      ...opts,
    };
  }

  public add(label: string, ok: boolean): this {
    this.items.push({ label, ok });
    return this;
  }

  public build(): BoxRenderable {
    const box = new BoxRenderable(this.renderer, this.opts);

    this.items.forEach((item, i) => {
      const status = item.ok ? fg(Color.Lime)('ON') : fg(Color.Red)('OFF');
      box.add(new TextRenderable(this.renderer, { content: t`${item.label} : ${status}` }));
      if (i < this.items.length - 1) box.add(new TextRenderable(this.renderer, { content: '│', fg: Color.AzureBlue }));
    });
    return box;
  }
}
