import type { CliRenderer } from '@opentui/core';
import { BoxRenderable, InputRenderable, InputRenderableEvents, TextRenderable } from '@opentui/core';

import type { Component } from '#types';

export class Prompt implements Component {
  private input?: InputRenderable;
  private handler: (value: string) => void = () => {};

  constructor(
    private readonly renderer: CliRenderer,
    private readonly label: string,
    private readonly maxLength = 2,
  ) {}

  public onSubmit(fn: (value: string) => void): this {
    this.handler = fn;
    return this;
  }
  public focus(): this {
    this.input?.focus();
    return this;
  }

  public build(): BoxRenderable {
    const row = new BoxRenderable(this.renderer, {
      flexDirection: 'row',
      width: '100%',
      paddingLeft: 2,
      paddingTop: 2,
    });
    row.add(new TextRenderable(this.renderer, { content: `${this.label} ` }));

    const input = new InputRenderable(this.renderer, { width: this.maxLength + 1, maxLength: this.maxLength });
    input.on(InputRenderableEvents.ENTER, (value: string) => {
      input.value = '';
      this.handler(value.trim().toLowerCase());
    });
    this.input = input;

    row.add(input);
    return row;
  }
}
