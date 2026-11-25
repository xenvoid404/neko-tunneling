import { Ansi } from '#lib/ansi';
import { Component } from '#lib/component';

export class HStack extends Component {
  private _cols: string[][] = [];
  private _widths: number[] = [];

  cols(...c: string[][]) {
    this._cols = c;
    return this;
  }
  widths(...w: number[]) {
    this._widths = w;
    return this;
  }

  render() {
    const h = Math.max(0, ...this._cols.map((c) => c.length));
    return Array.from({ length: h }, (_, i) =>
      this._cols.map((c, j) => Ansi.padEnd(c[i] ?? '', this._widths[j] ?? 22)).join(''),
    );
  }
}
