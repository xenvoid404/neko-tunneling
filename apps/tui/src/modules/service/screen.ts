import { Box } from '#components/box';
import { Header } from '#components/header';
import { KeyValue } from '#components/key-value';
import { Ansi } from '#lib/ansi';
import { App } from '#lib/app';
import { Screen } from '#lib/screen';
import { Theme } from '#lib/theme';
import { HomeScreen } from '#modules/home/screen';

export class ServiceScreen extends Screen {
  public view() {
    return [
      ...new Box().add(new Header().text('STATUS LAYANAN')).render(),

      ...new Box()
        .add(
          new KeyValue()
            .keyWidth(12)
            .add('API', 'ON', undefined, { value: Theme.textSuccess })
            .add('BADVPN', 'ON', undefined, { value: Theme.textSuccess })
            .add('DROPBEAR', 'ON', undefined, { value: Theme.textSuccess })
            .add('HAPROXY', 'ON', undefined, { value: Theme.textSuccess })
            .add('SLOWDNS', 'ON', undefined, { value: Theme.textSuccess })
            .add('WIREPROXY', 'ON', undefined, { value: Theme.textSuccess })
            .add('WEBSOCKET', 'ON', undefined, { value: Theme.textSuccess })
            .add('XRAY', 'ON', undefined, { value: Theme.textSuccess }),
        )
        .render(),

      Ansi.reset,
      Ansi.paint(Theme.textForeground, '  Ketuk Enter untuk kembali'),
    ];
  }

  public async onKey(key: string, app: App) {
    if (key === '\r' || key === '\n') return void app.goto(new HomeScreen());
    app.render();
  }
}
