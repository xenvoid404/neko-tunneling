import type { BoxRenderable } from '@opentui/core';

import type { App } from '#app';

export type Children = Parameters<BoxRenderable['add']>[0];

export interface Component {
  Build(): Children;
}

export interface Screen {
  Init?(): Promise<void> | void;
  View(app: App): void;
  OnShow?(): void;
  OnHide?(): void;
}
