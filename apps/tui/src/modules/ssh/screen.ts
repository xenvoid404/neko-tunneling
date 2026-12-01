import { CreateRequestSchema } from '@nekotun/core/modules/ssh/dto';
import { InputRenderableEvents, TextRenderable } from '@opentui/core';

import type { App } from '#app';
import { Box } from '#components/box';
import { Input } from '#components/input';
import { KeyValue } from '#components/key-value';
import { Menu } from '#components/menu';
import type { Screen } from '#types';

export class SshScreen implements Screen {
  private prompt!: Input;

  public View(app: App): void {
    app.layout.add(new Box(app.renderer).Title('SSH MENU').Build());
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
        .Child(new Menu(app.renderer).Cols(1).Item('10', 'EDIT LIMIT IP').Item('11', 'EDIT LIMIT IP ALL'))
        .Separator()
        .Child(new Menu(app.renderer).Cols(1).Item('12', 'KEMBALI').Item(' x', 'KELUAR'))
        .Build(),
    );

    this.prompt = new Input(app.renderer, { maxLength: 2 });
    this.prompt.input.on(InputRenderableEvents.ENTER, (value: string) => {
      this.prompt.input.value = '';
      void this.Update(app, value.trim().toLowerCase());
    });

    app.layout.add(
      new Box(app.renderer, { border: false, borderColor: '', paddingTop: 1, paddingLeft: 2, paddingRight: 2 })
        .Child(new TextRenderable(app.renderer, { content: 'Pilih Opsi [1-12 atau x]:' }))
        .Child(this.prompt)
        .Build(),
    );
  }

  public async Update(app: App, value: string): Promise<void> {
    switch (value) {
      case '1':
        return app.goto(new SshCreateScreen());
      case '12':
        return app.back();
      case 'x':
        return app.quit();
    }
  }

  public OnShow(): void {
    this.prompt.input.focus();
  }
}

interface CreateStep {
  key: keyof typeof CreateRequestSchema.shape;
  label: string;
  hint: string;
  max: number;
}

export class SshCreateScreen implements Screen {
  private prompt!: Input;
  private index = 0;
  private values: Partial<Record<CreateStep['key'], string>> = {};
  private readonly steps: CreateStep[] = [
    { key: 'username', label: 'Username', hint: 'min 3, max 20, hanya huruf kecil dan angka', max: 20 },
    { key: 'password', label: 'Password', hint: 'min 3, max 20, hanya huruf kecil dan angka', max: 20 },
    { key: 'limitIp', label: 'Limit IP', hint: 'hanya angka, 0 untuk unlimited', max: 2 },
    { key: 'expired', label: 'Expired', hint: 'hanya angka, min 1 hari', max: 3 },
  ];

  public View(app: App): void {
    const step = this.steps[this.index]!;

    app.layout.add(new Box(app.renderer).Title('CREATE AKUN SSH').Build());

    const kv = new KeyValue(app.renderer);
    this.steps.slice(0, this.index + 1).forEach((s) => {
      kv.Row({ key: { content: s.label, width: 10 }, value: { content: this.values[s.key] ?? s.hint } });
    });
    app.layout.add(new Box(app.renderer).Child(kv).Build());

    this.prompt = new Input(app.renderer, { maxLength: step.max });
    this.prompt.input.on(InputRenderableEvents.ENTER, (value: string) => {
      this.prompt.input.value = '';
      void this.Update(app, value.trim().toLowerCase());
    });

    app.layout.add(
      new Box(app.renderer, { border: false, borderColor: '', paddingTop: 1, paddingLeft: 2, paddingRight: 2 })
        .Child(new TextRenderable(app.renderer, { content: `${step.label}:` }))
        .Child(this.prompt)
        .Build(),
    );
  }

  public async Update(app: App, value: string): Promise<void> {
    if (value === '') return app.back();

    const step = this.steps[this.index]!;
    if (!CreateRequestSchema.shape[step.key].safeParse(value).success) {
      this.prompt.input.value = '';
      return;
    }

    this.values[step.key] = value;
    this.index++;
    if (this.index < this.steps.length) return app.refresh();

    CreateRequestSchema.parse(this.values);
    return app.back();
  }

  public OnShow(): void {
    this.prompt.input.focus();
  }
}
