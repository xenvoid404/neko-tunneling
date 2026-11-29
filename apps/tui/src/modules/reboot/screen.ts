import type { BoxRenderable } from '@opentui/core';

import { Background } from '#components/background';
import { Box } from '#components/box';
import { Menu } from '#components/menu';
import { Prompt } from '#components/prompt';
import { Text } from '#components/text';
import type { App } from '#lib/app';
import type { Screen } from '#types';
import { Color } from '#utils';

export class RebootScreen implements Screen {
  private prompt!: Prompt;

  public async mount(app: App): Promise<BoxRenderable> {
    const renderer = app.renderer;
    const shell = app.shell;
    const time = await RebootService.get();

    shell.add(
      new Box(renderer)
        .add(new Background(renderer).add(new Text(renderer, { content: 'AUTO REBOOT', fg: Color.White })))
        .build(),
    );

    shell.add(
      new Box(renderer)
        .add(
          new Text(renderer, {
            content: time ? `Setiap hari jam ${time}` : 'Belum Diatur',
            fg: time ? Color.Lime : Color.Red,
            paddingLeft: 1,
          }),
        )
        .separator()
        .add(
          new Menu(renderer)
            .columns(1)
            .add('1', 'ATUR WAKTU KUSTOM')
            .add('2', 'ATUR KE DEFAULT (Jam 3 Pagi)')
            .add('3', 'HAPUS JADWAL')
            .add('4', 'KEMBALI')
            .add('x', 'KELUAR'),
        )
        .build(),
    );

    this.prompt = new Prompt(renderer, 'Pilih Opsi [1-4 atau x]:').onSubmit((v) => void this.onKey(app, v));
    shell.add(this.prompt.build());

    return shell;
  }

  public onShow(): void {
    this.prompt.focus();
  }
  public async onKey(app: App, choice: string): Promise<void> {
    switch (choice) {
      case '1':
        return app.goto(new RebootSetDateScreen());
      case '2':
        await RebootService.set(3);
        return app.refresh();
      case '3':
        await RebootService.del();
        return app.refresh();
      case '4':
        return app.back();
      case 'x':
        return app.quit();
    }
  }
}

class RebootSetDateScreen implements Screen {
  private prompt!: Prompt;

  public async mount(app: App) {
    const renderer = app.renderer;
    const shell = app.shell;

    shell.add(
      new Box(renderer)
        .add(new Background(renderer).add(new Text(renderer, { content: 'ATUR WAKTU REBOOT', fg: Color.White })))
        .build(),
    );

    shell.add(
      new Box(renderer)
        .add(new Text(renderer, { content: '- Masukkan angka jam saja [0-23]', paddingLeft: 1 }))
        .add(new Text(renderer, { content: '- Kosongkan input untuk membatalkan', paddingLeft: 1 }))
        .build(),
    );

    this.prompt = new Prompt(renderer, 'Jam [0-23]:').onSubmit((v) => void this.onKey(app, v));
    shell.add(this.prompt.build());

    return shell;
  }

  public onShow(): void {
    this.prompt.focus();
  }
  public async onKey(app: App, value: string): Promise<void> {
    if (value === '') return app.back();
    if (!/^\d{1,2}$/.test(value) || Number(value) > 23) return;

    await RebootService.set(Number(value));
    return app.back();
  }
}

class RebootService {
  private static readonly path = '/etc/cron.d/reboot';

  public static async get(): Promise<string | null> {
    const file = Bun.file(this.path);
    if (!(await file.exists())) return null;
    const match = /^(\d+)\s+(\d+)\s/m.exec(await file.text());
    return match ? `${match[2]!.padStart(2, '0')}:${match[1]!.padStart(2, '0')}` : null;
  }
  public static async set(hour: number): Promise<void> {
    await Bun.write(this.path, `0 ${hour} * * * root /usr/sbin/reboot\n`);
  }
  public static async del(): Promise<void> {
    const file = Bun.file(this.path);
    if (await file.exists()) await file.delete();
  }
}
