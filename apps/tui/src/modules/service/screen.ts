import type { BoxRenderable } from '@opentui/core';

import { Background } from '#components/background';
import { Box } from '#components/box';
import { KeyValue } from '#components/key-value';
import { Prompt } from '#components/prompt';
import { Text } from '#components/text';
import type { App } from '#lib/app';
import type { Screen } from '#types';
import { Color, Systemctl } from '#utils';

export class ServiceScreen implements Screen {
  private prompt!: Prompt;

  public async mount(app: App): Promise<BoxRenderable> {
    const renderer = app.renderer;
    const shell = app.shell;

    const apiSvc = await Systemctl.IsActive('sovereign');
    const badVpnSvc = await Systemctl.IsActive('badvpn');
    const dropbearSvc = await Systemctl.IsActive('dropbear');
    const haproxySvc = await Systemctl.IsActive('haproxy');
    const slowDnsSvc = await Systemctl.IsActive('slowdns');
    const wireproxySvc = await Systemctl.IsActive('wireproxy');
    const websocketSvc = await Systemctl.IsActive('websocket');
    const xraySvc = await Systemctl.IsActive('xray');

    shell.add(
      new Box(renderer)
        .add(new Background(renderer).add(new Text(renderer, { content: 'STATUS LAYANAN', fg: Color.White })))
        .build(),
    );

    shell.add(
      new Box(renderer)
        .add(
          new KeyValue(renderer)
            .add({
              key: { content: 'API' },
              value: { content: apiSvc ? 'ON' : 'OFF', fg: apiSvc ? Color.Lime : Color.Red },
            })
            .add({
              key: { content: 'BADVPN' },
              value: { content: badVpnSvc ? 'ON' : 'OFF', fg: badVpnSvc ? Color.Lime : Color.Red },
            })
            .add({
              key: { content: 'DROPBEAR' },
              value: { content: dropbearSvc ? 'ON' : 'OFF', fg: dropbearSvc ? Color.Lime : Color.Red },
            })
            .add({
              key: { content: 'HAPROXY' },
              value: { content: haproxySvc ? 'ON' : 'OFF', fg: haproxySvc ? Color.Lime : Color.Red },
            })
            .add({
              key: { content: 'SLOWDNS' },
              value: { content: slowDnsSvc ? 'ON' : 'OFF', fg: slowDnsSvc ? Color.Lime : Color.Red },
            })
            .add({
              key: { content: 'WEBSOCKET' },
              value: { content: websocketSvc ? 'ON' : 'OFF', fg: websocketSvc ? Color.Lime : Color.Red },
            })
            .add({
              key: { content: 'WIREPROXY' },
              value: { content: wireproxySvc ? 'ON' : 'OFF', fg: wireproxySvc ? Color.Lime : Color.Red },
            })
            .add({
              key: { content: 'XRAY' },
              value: { content: xraySvc ? 'ON' : 'OFF', fg: xraySvc ? Color.Lime : Color.Red },
            }),
        )
        .build(),
    );

    this.prompt = new Prompt(renderer, 'Tekan Enter untuk Kembali').onSubmit(() => void app.back());
    shell.add(this.prompt.build());

    return shell;
  }

  public onShow(): void {
    this.prompt.focus();
  }
}
