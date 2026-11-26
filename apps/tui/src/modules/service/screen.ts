import { Box } from '#components/box';
import { Header } from '#components/header';
import { KeyValue } from '#components/key-value';
import { Ansi } from '#lib/ansi';
import { App } from '#lib/app';
import { Screen } from '#lib/screen';
import { Theme } from '#lib/theme';
import { HomeScreen } from '#modules/home/screen';

export class ServiceScreen extends Screen {
  private sovereign = '';
  private badvpn = '';
  private dropbear = '';
  private haproxy = '';
  private slowdns = '';
  private wireproxy = '';
  private websocket = '';
  private xray = '';

  public override async load() {
    this.sovereign = await this.isActive('sovereign');
    this.badvpn = await this.isActive('badvpn');
    this.dropbear = await this.isActive('dropbear');
    this.haproxy = await this.isActive('haproxy');
    this.slowdns = await this.isActive('dnstt-server');
    this.wireproxy = await this.isActive('wireproxy');
    this.websocket = await this.isActive('websocket');
    this.xray = await this.isActive('xray');
  }

  public view() {
    return [
      ...new Box().add(new Header().text('STATUS LAYANAN')).render(),

      ...new Box()
        .add(
          new KeyValue()
            .keyWidth(12)
            .add('API', this.sovereign)
            .add('BADVPN', this.badvpn)
            .add('DROPBEAR', this.dropbear)
            .add('HAPROXY', this.haproxy)
            .add('SLOWDNS', this.slowdns)
            .add('WIREPROXY', this.wireproxy)
            .add('WEBSOCKET', this.websocket)
            .add('XRAY', this.xray),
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

  private async isActive(svc: string): Promise<string> {
    const res = await Bun.$`systemctl is-active --quiet ${svc}`.nothrow().quiet();
    return res.exitCode === 0 ? Ansi.paint(Theme.textSuccess, 'ON') : Ansi.paint(Theme.textError, 'OFF');
  }
}
