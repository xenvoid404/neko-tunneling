import { fg, t } from '@opentui/core';
import type { BoxRenderable } from '@opentui/core';

import { Background } from '#components/background';
import { Box } from '#components/box';
import { KeyValue } from '#components/key-value';
import { Menu } from '#components/menu';
import { Prompt } from '#components/prompt';
import { StatusBar } from '#components/status-bar';
import { Text } from '#components/text';
import type { App } from '#lib/app';
import { RebootScreen } from '#modules/reboot/screen';
import { ServiceScreen } from '#modules/service/screen';
import { SshScreen } from '#modules/ssh/screen';
import type { Screen } from '#types';
import { Color, System, Systemctl } from '#utils';

export class HomeScreen implements Screen {
  private prompt!: Prompt;

  public async mount(app: App): Promise<BoxRenderable> {
    const renderer = app.renderer;
    const shell = app.shell;
    const vnstat = await System.vnstat();

    shell.add(
      new Box(renderer)
        .add(new Background(renderer).add(new Text(renderer, { content: 'NEKO TUNNELING', fg: Color.White })))
        .build(),
    );

    shell.add(
      new Box(renderer)
        .add(
          new KeyValue(renderer)
            .add({ key: { content: 'OS' }, value: { content: await System.os('PRETTY_NAME') } })
            .add({ key: { content: 'MEMORY' }, value: { content: System.memory() } })
            .add({ key: { content: 'CITY' }, value: { content: await System.env('APP_CITY') } })
            .add({ key: { content: 'ISP' }, value: { content: await System.env('APP_ISP') } })
            .add({ key: { content: 'IP' }, value: { content: await System.env('APP_IP'), fg: Color.Orange } })
            .add({ key: { content: 'DOMAIN' }, value: { content: await System.env('APP_DOMAIN'), fg: Color.Orange } })
            .add({ key: { content: 'UPTIME' }, value: { content: await System.uptime() } }),
        )
        .separator()
        .add(
          new KeyValue(renderer)
            .add({
              key: { content: 'BULAN INI' },
              value: { content: vnstat.totalMonth },
              suffix: { content: `(${vnstat.labelMonth})`, paddingLeft: 2 },
            })
            .add({ key: { content: 'RX' }, value: { content: vnstat.rxMonth } })
            .add({ key: { content: 'TX' }, value: { content: vnstat.txMonth } }),
        )
        .separator()
        .add(
          new KeyValue(renderer)
            .add({
              key: { content: 'HARI INI' },
              value: { content: vnstat.totalDay },
              suffix: { content: `(${vnstat.labelDay})`, paddingLeft: 2 },
            })
            .add({ key: { content: 'RX' }, value: { content: vnstat.rxDay } })
            .add({ key: { content: 'TX' }, value: { content: vnstat.txDay } })
            .add({
              key: { content: 'REALTIME' },
              value: {
                content: t`${fg(Color.Orange)('↓')} ${vnstat.rxfiveMinute}/s ${fg(Color.Orange)('↑')} ${vnstat.txfiveMinute}/s`,
              },
            }),
        )
        .build(),
    );

    shell.add(
      new Box(renderer)
        .add(
          new StatusBar(renderer)
            .add('XRAY', await Systemctl.IsActive('xray'))
            .add('WS', await Systemctl.IsActive('websocket'))
            .add('MUX', await Systemctl.IsActive('haproxy'))
            .add('API', await Systemctl.IsActive('sovereign')),
        )
        .build(),
    );

    shell.add(
      new Box(renderer)
        .add(
          new Menu(renderer)
            .columns(2)
            .add('1', 'SSH')
            .add('2', 'VMESS')
            .add('3', 'VLESS')
            .add('4', 'TROJAN')
            .add('5', 'SLOWDNS')
            .add('6', 'CEK BANDWIDTH')
            .add('7', 'UBAH DROPBEAR')
            .add('8', 'UBAH DOMAIN')
            .add(' 9', 'UBAH BANNER SSH')
            .add('10', 'DURASI BANNED')
            .add('11', 'BACKUP')
            .add('12', 'RESTORE')
            .add('13', 'CEK SERVICES')
            .add('14', 'AUTO REBOOT')
            .add('15', 'REBOOT')
            .add(' x', 'KELUAR'),
        )
        .build(),
    );

    this.prompt = new Prompt(renderer, 'Pilih Opsi [1-15 atau x]:', 3).onSubmit((v) => void this.onKey(app, v));
    shell.add(this.prompt.build());

    return shell;
  }

  public onShow(): void {
    this.prompt.focus();
  }
  public async onKey(app: App, choice: string): Promise<void> {
    switch (choice) {
      case '1':
        return app.goto(new SshScreen());
      case '13':
        return app.goto(new ServiceScreen());
      case '14':
        return app.goto(new RebootScreen());
      case '15':
        await Bun.$`reboot`;
        return;
      case 'x':
        return app.quit();
    }
  }
}
