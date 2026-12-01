import type { BoxOptions, CliRenderer } from '@opentui/core';
import { BoxRenderable, fg, t, TextRenderable } from '@opentui/core';

import type { Component } from '#types';
import { Color } from '#utils';

export class StatusBar implements Component {
  private readonly opts: BoxOptions;
  private readonly rows: { label: string; ok: boolean }[] = [];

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

  public Build(): BoxRenderable {
    const root = new BoxRenderable(this.renderer, this.opts);
    this.rows.forEach((row, i) => {
      const status = row.ok ? fg(Color.Lime)('ON') : fg(Color.Red)('OFF');
      root.add(new TextRenderable(this.renderer, { content: t`${row.label} : ${status}` }));
      if (i < this.rows.length - 1) root.add(new TextRenderable(this.renderer, { content: '│', fg: Color.AzureBlue }));
    });
    return root;
  }

  public Row(label: string, ok: boolean): this {
    this.rows.push({ label, ok });
    return this;
  }
}
