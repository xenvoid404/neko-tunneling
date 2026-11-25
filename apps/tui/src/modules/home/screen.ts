import { Box } from '#components/box';
import { Header } from '#components/header';
import { Ansi } from '#lib/ansi';
import { App } from '#lib/app';
import { Screen } from '#lib/screen';
import { Theme } from '#lib/theme';

export class HomeScreen extends Screen {
  private selected = '';

  public view() {
    return [
      ...new Box().add(new Header().text('NEKO TUNNELING')).render(),
      Ansi.reset,
      Ansi.paint(Theme.textForeground, '  Pilih Opsi [1-7 atau x] : ') + Ansi.paint(Theme.textWarning, this.selected),
    ];
  }

  public onKey(key: string, app: App) {
    if (key === '\r' || key === '\n') {
      const choice = this.selected;
      this.selected = '';

      if (choice === 'x') return app.quit();
    } else if (key === '\x7f' || key === '\b') {
      this.selected = this.selected.slice(0, -1);
    } else if (/^[0-9a-z]+$/i.test(key)) {
      this.selected = (this.selected + key.toLowerCase()).slice(0, 1);
    }
    app.render();
  }
}
