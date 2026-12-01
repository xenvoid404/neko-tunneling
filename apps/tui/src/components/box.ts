import type { BoxOptions, CliRenderer } from '@opentui/core';
import { BoxRenderable, TextRenderable } from '@opentui/core';

import type { Children, Component } from '#types';
import { Color } from '#utils';

export class Box implements Component {
  private readonly opts: BoxOptions;
  private readonly children: (Children | Component)[] = [];

  constructor(
    private readonly renderer: CliRenderer,
    opts: BoxOptions = {},
  ) {
    this.opts = { border: true, borderColor: Color.AzureBlue, width: '100%', ...opts };
  }

  public Build(): BoxRenderable {
    const root = new BoxRenderable(this.renderer, this.opts);
    this.children.forEach((c) => root.add('Build' in c ? c.Build() : c));
    return root;
  }

  public Child(...children: (Children | Component)[]): this {
    this.children.push(...children);
    return this;
  }
  public Title(t: string): this {
    const root = new BoxRenderable(this.renderer, {
      backgroundColor: Color.Violet,
      justifyContent: 'center',
      alignItems: 'center',
    });
    const title = new TextRenderable(this.renderer, { content: t, fg: Color.White });
    root.add(title);
    return this.Child({ Build: () => root });
  }
  public Separator(): this {
    return this.Child({
      Build: () =>
        new BoxRenderable(this.renderer, {
          width: '100%',
          height: 1,
          border: ['top'],
          borderColor: Color.AzureBlue,
        }),
    });
  }
}
