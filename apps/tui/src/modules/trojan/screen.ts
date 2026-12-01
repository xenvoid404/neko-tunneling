import { InputRenderableEvents } from '@opentui/core';

import type { App } from '#app';
import { Box } from '#components/box';
import { Input } from '#components/input';
import { Menu } from '#components/menu';
import type { Screen } from '#types';

export class TrojanScreen implements Screen {
  private prompt!: Input;

  public View(app: App): void {
    app.layout.add(new Box(app.renderer).Title('TROJAN MENU').Build());
    app.layout.add(
      new Box(app.renderer)
        .Child(
          new Menu(app.renderer)
            .Cols(1)
            .Item(' 1', 'CREATE')
            .Item(' 2', 'TRIAL')
            .Item(' 3', 'RENEW')
            .Item(' 4', 'DELETE')
            .Item(' 6', 'RECOVERY')
            .Item(' 5', 'CEK AKUN')
            .Item(' 7', 'LIST AKUN'),
        )
        .Separator()
        .Child(new Menu(app.renderer).Cols(1).Item(' 8', 'LOCK').Item(' 9', 'UNLOCK'))
        .Separator()
        .Child(
          new Menu(app.renderer)
            .Cols(1)
            .Item('10', 'EDIT LIMIT IP')
            .Item('11', 'EDIT LIMIT IP ALL')
            .Item('12', 'EDIT LIMIT QUOTA ALL')
            .Item('13', 'EDIT LIMIT QUOTA'),
        )
        .Separator()
        .Child(new Menu(app.renderer).Cols(1).Item('14', 'KEMBALI').Item(' x', 'KELUAR'))
        .Build(),
    );

    this.prompt = new Input(app.renderer, { placeholder: 'Pilih Opsi [1-14 atau x]', maxLength: 3 });
    app.layout.add(this.prompt.Build());
    this.prompt.input.on(InputRenderableEvents.ENTER, (value: string) => {
      this.prompt.input.value = '';
      void this.Update(app, value.trim().toLowerCase());
    });
  }

  public async Update(app: App, value: string): Promise<void> {
    switch (value) {
      case '14':
        return app.back();
      case 'x':
        return app.quit();
    }
  }

  public OnShow(): void {
    this.prompt.input.focus();
  }
}
