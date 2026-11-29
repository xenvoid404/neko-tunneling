import type { BoxOptions, CliRenderer } from '@opentui/core';
import { BoxRenderable } from '@opentui/core';

import type { Children, Component } from '#types';
import { Color } from '#utils';

export class Background implements Component {
  private readonly opts: BoxOptions;
  private readonly children: (Children | Component)[] = [];

  constructor(
    private readonly renderer: CliRenderer,
    opts: BoxOptions = {},
  ) {
    this.opts = { backgroundColor: Color.Violet, justifyContent: 'center', alignItems: 'center', ...opts };
  }

  public add(...children: (Children | Component)[]): this {
    this.children.push(...children);
    return this;
  }

  public build(): BoxRenderable {
    const box = new BoxRenderable(this.renderer, this.opts);
    for (const c of this.children) box.add('build' in c ? c.build() : c);
    return box;
  }
}
