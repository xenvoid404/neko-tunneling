import type { CliRenderer, TextOptions } from '@opentui/core';
import { BoxRenderable, TextRenderable } from '@opentui/core';

import type { Component } from '#types';

interface Row {
  key: TextOptions;
  value: TextOptions;
  suffix?: TextOptions;
}

export class KeyValue implements Component {
  private readonly rows: Row[] = [];

  constructor(private readonly renderer: CliRenderer) {}

  public Build(): BoxRenderable {
    const col = new BoxRenderable(this.renderer, { flexDirection: 'column', width: '100%' });
    this.rows.forEach((row) => {
      const cel = new BoxRenderable(this.renderer, { flexDirection: 'row', width: '100%' });
      cel.add(new TextRenderable(this.renderer, { paddingLeft: 1, width: 12, ...row.key }));
      cel.add(new TextRenderable(this.renderer, { content: ':' }));
      cel.add(new TextRenderable(this.renderer, { paddingLeft: 1, ...row.value }));
      if (row.suffix) cel.add(new TextRenderable(this.renderer, row.suffix));
      col.add(cel);
    });
    return col;
  }

  public Row(row: Row): this {
    this.rows.push(row);
    return this;
  }
}
