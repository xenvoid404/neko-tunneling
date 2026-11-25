import { Box } from '#components/box';
import { Header } from '#components/header';
import { Menu } from '#components/menu';
import { Ansi } from '#lib/ansi';
import { App } from '#lib/app';
import { Screen } from '#lib/screen';
import { Theme } from '#lib/theme';
import { HomeScreen } from '#modules/home/screen';

export class FeatureScreen extends Screen {
  private selected = '';

  public view() {
    return [
      ...new Box().add(new Header().text('MENU FITUR')).render(),

      ...new Box()
        .add(
          new Menu().items(
            Ansi.paint(Theme.textMenu, '1.)') + ' ' + Ansi.paint(Theme.textAccent, '⋈') + ' ' + 'CEK BANDWIDTH',
            Ansi.paint(Theme.textMenu, '2.)') + ' ' + Ansi.paint(Theme.textAccent, '⋈') + ' ' + 'AUTO REBOOT',
            Ansi.paint(Theme.textMenu, '3.)') + ' ' + Ansi.paint(Theme.textAccent, '⋈') + ' ' + 'UBAH VERSI DROPBEAR',
          ),
        )
        .separator()
        .add(
          new Menu().items(
            Ansi.paint(Theme.textMenu, '4.)') + ' ' + Ansi.paint(Theme.textAccent, '⋈') + ' ' + 'BACKUP',
            Ansi.paint(Theme.textMenu, '5.)') + ' ' + Ansi.paint(Theme.textAccent, '⋈') + ' ' + 'RESTORE',
          ),
        )
        .separator()
        .add(
          new Menu().items(
            Ansi.paint(Theme.textMenu, '6.)') + ' ' + Ansi.paint(Theme.textAccent, '⋈') + ' ' + 'UBAH DOMAIN',
            Ansi.paint(Theme.textMenu, '7.)') + ' ' + Ansi.paint(Theme.textAccent, '⋈') + ' ' + 'UBAH BANNER',
          ),
        )
        .separator()
        .add(
          new Menu().items(
            Ansi.paint(Theme.textMenu, '8.)') + ' ' + Ansi.paint(Theme.textAccent, '⋈') + ' ' + 'KEMBALI',
            Ansi.paint(Theme.textMenu, 'x.)') + ' ' + Ansi.paint(Theme.textAccent, '⋈') + ' ' + 'x',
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
      if (choice === '8') return void app.goto(new HomeScreen());
    } else if (key === '\x7f' || key === '\b') {
      this.selected = this.selected.slice(0, -1);
    } else if (/^[0-9a-z]+$/i.test(key)) {
      this.selected = (this.selected + key.toLowerCase()).slice(0, 1);
    }
    app.render();
  }
}
