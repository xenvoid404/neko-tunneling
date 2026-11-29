import type { BoxRenderable } from '@opentui/core';

import { Background } from '#components/background';
import { Box } from '#components/box';
import { Menu } from '#components/menu';
import { Prompt } from '#components/prompt';
import { Text } from '#components/text';
import type { App } from '#lib/app';
import type { Screen } from '#types';
import { Color } from '#utils';

export class SshScreen implements Screen {
  private prompt!: Prompt;

  public async mount(app: App): Promise<BoxRenderable> {
    const renderer = app.renderer;
    const shell = app.shell;

    shell.add(
      new Box(renderer)
        .add(new Background(renderer).add(new Text(renderer, { content: 'SSH MENU', fg: Color.White })))
        .build(),
    );

    shell.add(
      new Box(renderer)
        .add(
          new Menu(renderer)
            .columns(1)
            .add(' 1', 'CREATE')
            .add(' 2', 'TRIAL')
            .add(' 3', 'RENEW')
            .add(' 4', 'DELETE')
            .add(' 6', 'RECOVERY')
            .add(' 5', 'CEK AKUN')
            .add(' 7', 'LIST AKUN'),
        )
        .separator()
        .add(new Menu(renderer).columns(1).add(' 8', 'LOCK').add(' 9', 'UNLOCK'))
        .separator()
        .add(new Menu(renderer).columns(1).add('10', 'EDIT LIMIT IP').add('11', 'EDIT LIMIT IP ALL'))
        .separator()
        .add(new Menu(renderer).columns(1).add('12', 'KEMBALI').add(' x', 'KELUAR'))
        .build(),
    );

    this.prompt = new Prompt(renderer, 'Pilih Opsi [1-12 atau x]:', 3).onSubmit((v) => void this.onKey(app, v));
    shell.add(this.prompt.build());

    return shell;
  }

  public onShow(): void {
    this.prompt.focus();
  }
  public async onKey(app: App, choice: string): Promise<void> {
    switch (choice) {
      case '12':
        return app.back();
      case 'x':
        return app.quit();
    }
  }
}
