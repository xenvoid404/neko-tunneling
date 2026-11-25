import { Ansi } from '#lib/ansi';
import { Component } from '#lib/component';
import { Theme } from '#lib/theme';

export class StatusBar extends Component {
  private _items: [string, boolean][] = [];
  private _gap = 1;

  public gap(n: number) {
    this._gap = Math.max(0, n);
    return this;
  }
  public add(label: string, ok: boolean) {
    this._items.push([label, ok]);
    return this;
  }

  public render() {
    const pad = ' '.repeat(this._gap);
    const sep = pad + Ansi.paint(Theme.textBorder, '|') + pad;
    return [
      this._items
        .map(([l, ok]) => `${l} : ${Ansi.paint(ok ? Theme.textSuccess : Theme.textError, ok ? 'ON' : 'OFF')}`)
        .join(sep),
    ];
  }
}
