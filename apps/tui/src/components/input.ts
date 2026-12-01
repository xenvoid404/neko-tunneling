import type { CliRenderer, InputRenderableOptions } from '@opentui/core';
import { InputRenderable } from '@opentui/core';

import type { Component } from '#types';
import { Color } from '#utils';

export class Input implements Component {
  public readonly input: InputRenderable;

  constructor(
    private readonly renderer: CliRenderer,
    opts: InputRenderableOptions = {},
  ) {
    this.input = new InputRenderable(this.renderer, {
      backgroundColor: Color.DarkGray,
      placeholderColor: Color.White,
      textColor: Color.Yellow,
      cursorColor: Color.Violet,
      ...opts,
    });
  }

  public Build(): InputRenderable {
    return this.input;
  }
}
