import os from 'node:os';

import { $ } from 'bun';

import { Box } from '#components/box';
import { Header } from '#components/header';
import { KeyValue } from '#components/key-value';
import { Menu } from '#components/menu';
import { StatusBar } from '#components/status-bar';
import { Ansi } from '#lib/ansi';
import { App } from '#lib/app';
import { Screen } from '#lib/screen';
import { Theme } from '#lib/theme';
import { FeatureScreen } from '#modules/feature/screen';
import { ServiceScreen } from '#modules/service/screen';
import { formatBytes } from '#utils/formatter';

export class HomeScreen extends Screen {
  private selected = '';
  private osName = '';
  private memory = '';
  private uptime = '';

  public override async load() {
    const osRelease = await Bun.file('/etc/os-release').text();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const pctMem = (usedMem / totalMem) * 100;

    this.osName = osRelease.match(/^PRETTY_NAME="?(.*?)"?$/m)?.[1] ?? 'Unknown';
    this.memory = `${formatBytes(usedMem)} / ${formatBytes(totalMem)} (${pctMem.toFixed(0)}%)`;
    this.uptime = (await $`uptime -p | sed 's/up //'`.text()).trim();
  }

  public view() {
    return [
      ...new Box().add(new Header().text('NEKO TUNNELING')).render(),

      ...new Box()
        .add(
          new KeyValue()
            .keyWidth(12)
            .add('OS', this.osName)
            .add('MEM', this.memory)
            .add('CITY', 'California')
            .add('ISP', 'Yunjing')
            .add('IP', '127.0.0.1', undefined, { value: Theme.textAccent })
            .add('DOMAIN', 'yunjing.com', undefined, { value: Theme.textAccent })
            .add('UPTIME', this.uptime),
        )
        .separator()
        .add(
          new KeyValue()
            .keyWidth(12)
            .add('VERSION', '1.0.0', undefined, { value: Theme.textSecondary })
            .add('ORDER BY', 'Delyn', undefined, { value: Theme.textAccent })
            .add('CLIENT NAME', 'BIJINET', undefined, { value: Theme.textAccent })
            .add('EXPIRED IN', '10 DAY', undefined, { value: Theme.textAccent }),
        )
        .separator()
        .add(new KeyValue().keyWidth(12).add('BULAN INI', '1GB', '  (November)').add('RX', '1GB').add('TX', '1GB'))
        .separator()
        .add(
          new KeyValue()
            .keyWidth(12)
            .add('HARI INI', '1GB', '  (Senin)')
            .add('RX', '1GB')
            .add('TX', '1GB')
            .add('TRAFIK', '10MB'),
        )
        .render(),

      ...new Box().add(new StatusBar().add('XRAY', true).add('WS', true).add('MUX', true).add('API', true)).render(),

      ...new Box()
        .add(
          new Menu()
            .columns(2)
            .colWidth(22)
            .items(
              Ansi.paint(Theme.textMenu, '1.)') + ' ' + Ansi.paint(Theme.textAccent, '⋈') + ' ' + 'SSH',
              Ansi.paint(Theme.textMenu, '2.)') + ' ' + Ansi.paint(Theme.textAccent, '⋈') + ' ' + 'VMESS',
              Ansi.paint(Theme.textMenu, '3.)') + ' ' + Ansi.paint(Theme.textAccent, '⋈') + ' ' + 'VLESS',
              Ansi.paint(Theme.textMenu, '4.)') + ' ' + Ansi.paint(Theme.textAccent, '⋈') + ' ' + 'TROJAN',
              Ansi.paint(Theme.textMenu, '5.)') + ' ' + Ansi.paint(Theme.textAccent, '⋈') + ' ' + 'SLOWDNS',
              Ansi.paint(Theme.textMenu, '6.)') + ' ' + Ansi.paint(Theme.textAccent, '⋈') + ' ' + 'FEATURES',
              Ansi.paint(Theme.textMenu, '7.)') + ' ' + Ansi.paint(Theme.textAccent, '⋈') + ' ' + 'SERVICES',
              Ansi.paint(Theme.textMenu, '8.)') + ' ' + Ansi.paint(Theme.textAccent, '⋈') + ' ' + 'REBOOT',
              Ansi.paint(Theme.textMenu, 'x.)') + ' ' + Ansi.paint(Theme.textAccent, '⋈') + ' ' + 'EXIT',
            ),
        )
        .render(),

      Ansi.reset,
      Ansi.paint(Theme.textForeground, '  Pilih Opsi [1-7 atau x] : ') + Ansi.paint(Theme.textWarning, this.selected),
    ];
  }

  public async onKey(key: string, app: App) {
    if (key === '\r' || key === '\n') {
      const choice = this.selected;
      this.selected = '';

      if (choice === 'x') return app.quit();
      if (choice === '6') return void app.goto(new FeatureScreen());
      if (choice === '7') return void app.goto(new ServiceScreen());
      if (choice === '8') await $`reboot`;
    } else if (key === '\x7f' || key === '\b') {
      this.selected = this.selected.slice(0, -1);
    } else if (/^[0-9a-z]+$/i.test(key)) {
      this.selected = (this.selected + key.toLowerCase()).slice(0, 1);
    }
    app.render();
  }
}
