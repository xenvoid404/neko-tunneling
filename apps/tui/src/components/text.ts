import type { CliRenderer, TextOptions } from '@opentui/core';
import { TextRenderable } from '@opentui/core';

import type { Component } from '#types';

export class Text implements Component {
  private readonly opts: TextOptions;

  constructor(
    private readonly renderer: CliRenderer,
    opts: TextOptions,
  ) {
    this.opts = opts;
  }

  public build(): TextRenderable {
    const text = new TextRenderable(this.renderer, this.opts);
    return text;
  }
}
