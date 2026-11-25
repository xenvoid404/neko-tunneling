import { Ansi } from '#lib/ansi';
import { Component } from '#lib/component';
import { Theme } from '#lib/theme';

export class Header extends Component {
  private _text = '';
  private _w = 44;

  public text(t: string) {
    this._text = t;
    return this;
  }
  public width(n: number) {
    this._w = n;
    return this;
  }

  public render() {
    return [Theme.bgPrimary + Theme.textForeground + Ansi.center(this._text, this._w) + Ansi.reset];
  }
}
