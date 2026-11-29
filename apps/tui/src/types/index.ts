import type { BoxRenderable } from '@opentui/core';

import type { App } from '#lib/app';

export type Children = Parameters<BoxRenderable['add']>[0];

export interface Component {
  build(): Children;
}

export interface Screen {
  mount(app: App): Promise<BoxRenderable>;
  onShow?(): void;
}
