import { fg, InputRenderableEvents, t, TextRenderable } from '@opentui/core';

import type { App } from '#app';
import { Box } from '#components/box';
import { Input } from '#components/input';
import { KeyValue } from '#components/key-value';
import { Menu } from '#components/menu';
import { StatusBar } from '#components/status-bar';
import { SshScreen } from '#modules/ssh/screen';
import { TrojanScreen } from '#modules/trojan/screen';
import { VlessScreen } from '#modules/vless/screen';
import { VmessScreen } from '#modules/vmess/screen';
import type { Screen } from '#types';
import { Color, Formatter, System, Systemctl, Vnstat } from '#utils';

export class HomeScreen implements Screen {
  private prompt!: Input;
  private osName!: string;
  private memory!: string;
  private city!: string;
  private isp!: string;
  private ip!: string;
  private domain!: string;
  private uptime!: string;
  private vnstatMonth!: { rx: string; tx: string; total: string; label: string };
  private vnstatDay!: { rx: string; tx: string; total: string; label: string };
  private vnstatFive!: { rx: string; tx: string };
  private statusXray!: boolean;
  private statusWs!: boolean;
  private statusMux!: boolean;
  private statusApi!: boolean;

  public async Init(): Promise<void> {
    const system = new System();
    const fmt = new Formatter();
    const vnstat = await new Vnstat();
    const sysctl = await new Systemctl();

    const { usedMem, totalMem, pctMem } = system.memory();

    this.osName = await system.os('PRETTY_NAME');
    this.memory = `${fmt.bytes(usedMem)} / ${fmt.bytes(totalMem)} (${pctMem.toFixed(0)}%)`;
    this.city = await system.env('APP_CITY');
    this.isp = await system.env('APP_ISP');
    this.ip = await system.env('APP_IP');
    this.domain = await system.env('APP_DOMAIN');
    this.uptime = await system.uptime();
    this.vnstatMonth = await vnstat.month();
    this.vnstatDay = await vnstat.day();
    this.vnstatFive = await vnstat.fiveMinute();
    this.statusXray = await sysctl.isActive('xray');
    this.statusWs = await sysctl.isActive('websocket');
    this.statusMux = await sysctl.isActive('haproxy');
    this.statusApi = await sysctl.isActive('sovereign');
  }

  public View(app: App): void {
    app.layout.add(new Box(app.renderer).Title('NEKO TUNNELING').Build());
    app.layout.add(
      new Box(app.renderer)
        .Child(
          new KeyValue(app.renderer)
            .Row({ key: { content: 'OS' }, value: { content: this.osName } })
            .Row({ key: { content: 'MEMORY' }, value: { content: this.memory } })
            .Row({ key: { content: 'CITY' }, value: { content: this.city } })
            .Row({ key: { content: 'ISP' }, value: { content: this.isp } })
            .Row({ key: { content: 'IP' }, value: { content: this.ip, fg: Color.Orange } })
            .Row({ key: { content: 'DOMAIN' }, value: { content: this.domain, fg: Color.Orange } })
            .Row({ key: { content: 'UPTIME' }, value: { content: this.uptime } }),
        )
        .Separator()
        .Child(
          new KeyValue(app.renderer)
            .Row({
              key: { content: 'BULAN INI' },
              value: { content: this.vnstatMonth.total },
              suffix: { content: `(${this.vnstatMonth.label})`, paddingLeft: 2 },
            })
            .Row({ key: { content: 'RX' }, value: { content: this.vnstatMonth.rx } })
            .Row({ key: { content: 'TX' }, value: { content: this.vnstatMonth.tx } }),
        )
        .Separator()
        .Child(
          new KeyValue(app.renderer)
            .Row({
              key: { content: 'HARI INI' },
              value: { content: this.vnstatDay.total },
              suffix: { content: `(${this.vnstatDay.label})`, paddingLeft: 2 },
            })
            .Row({ key: { content: 'RX' }, value: { content: this.vnstatDay.rx } })
            .Row({ key: { content: 'TX' }, value: { content: this.vnstatDay.tx } })
            .Row({
              key: { content: 'REALTIME' },
              value: {
                content: t`${fg(Color.Orange)('↓')} ${this.vnstatFive.rx}/s ${fg(Color.Orange)('↑')} ${this.vnstatFive.tx}/s`,
              },
            }),
        )
        .Build(),
    );

    app.layout.add(
      new Box(app.renderer)
        .Child(
          new StatusBar(app.renderer)
            .Row('XRAY', this.statusXray)
            .Row('WS', this.statusWs)
            .Row('MUX', this.statusMux)
            .Row('API', this.statusApi),
        )
        .Build(),
    );

    app.layout.add(
      new Box(app.renderer)
        .Child(
          new Menu(app.renderer)
            .Cols(2)
            .Item('1', 'SSH')
            .Item('2', 'VMESS')
            .Item('3', 'VLESS')
            .Item('4', 'TROJAN')
            .Item('5', 'SLOWDNS')
            .Item('6', 'CEK BANDWIDTH')
            .Item('7', 'UBAH DROPBEAR')
            .Item('8', 'UBAH DOMAIN')
            .Item(' 9', 'UBAH BANNER SSH')
            .Item('10', 'DURASI BANNED')
            .Item('11', 'BACKUP')
            .Item('12', 'RESTORE')
            .Item('13', 'CEK SERVICES')
            .Item('14', 'AUTO REBOOT')
            .Item('15', 'REBOOT')
            .Item(' x', 'KELUAR'),
        )
        .Build(),
    );

    this.prompt = new Input(app.renderer, { maxLength: 2 });
    this.prompt.input.on(InputRenderableEvents.ENTER, (value: string) => {
      this.prompt.input.value = '';
      void this.Update(app, value.trim().toLowerCase());
    });

    app.layout.add(
      new Box(app.renderer, { border: false, borderColor: '', paddingTop: 1, paddingLeft: 2, paddingRight: 2 })
        .Child(new TextRenderable(app.renderer, { content: 'Pilih Opsi [1-15 atau x]:' }))
        .Child(this.prompt)
        .Build(),
    );
  }

  public async Update(app: App, value: string): Promise<void> {
    switch (value) {
      case '1':
        return app.goto(new SshScreen());
      case '2':
        return app.goto(new VmessScreen());
      case '3':
        return app.goto(new VlessScreen());
      case '4':
        return app.goto(new TrojanScreen());
      case 'x':
        return app.quit();
    }
  }

  public OnShow(): void {
    this.prompt.input.focus();
  }
}
