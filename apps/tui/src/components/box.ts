import { Ansi } from '#lib/ansi';
import { Component } from '#lib/component';
import { Theme } from '#lib/theme';

const SEP = Symbol('separator');

export class Box extends Component {
  private _w = 46;
  private _color = Theme.textBorder;
  private _title = '';
  private _lines: (string | typeof SEP)[] = [];

  public width(n: number) {
    this._w = n;
    return this;
  }
  public color(c: string) {
    this._color = c;
    return this;
  }
  public title(t: string) {
    this._title = t;
    return this;
  }
  public add(...items: (string | string[] | Component)[]) {
    for (const i of items) {
      if (typeof i === 'string') this._lines.push(i);
      else if (Array.isArray(i)) this._lines.push(...i);
      else this._lines.push(...i.render());
    }
    return this;
  }
  public separator() {
    this._lines.push(SEP);
    return this;
  }

  public render() {
    const w = this._w;
    const c = this._color;
    const top = this._title
      ? Ansi.paint(c, '┌─ ') +
        Ansi.paint(Theme.textAccent, this._title) +
        Ansi.paint(c, ' ' + '─'.repeat(Math.max(0, w - Ansi.vlen(this._title) - 3)) + '┐')
      : Ansi.paint(c, '┌' + '─'.repeat(w) + '┐');

    return [
      top,
      ...this._lines.map((l) =>
        l === SEP
          ? Ansi.paint(c, '├' + '─'.repeat(w) + '┤')
          : Ansi.paint(c, '│') + ' ' + Ansi.padEnd(l, w - 1) + Ansi.paint(c, '│'),
      ),
      Ansi.paint(c, '└' + '─'.repeat(w) + '┘'),
    ];
  }
}
