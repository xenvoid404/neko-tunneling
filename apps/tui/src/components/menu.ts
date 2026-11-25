import { Component } from '#lib/component';

import { HStack } from './hstack';

export class Menu extends Component {
  private _items: string[] = [];
  private _cols = 1;
  private _cw = 22;

  items(...i: string[]) {
    this._items = i;
    return this;
  }
  columns(n: number) {
    this._cols = n;
    return this;
  }
  colWidth(n: number) {
    this._cw = n;
    return this;
  }

  render() {
    const per = Math.ceil(this._items.length / this._cols);
    const groups = Array.from({ length: this._cols }, (_, i) =>
      this._items.slice(i * per, (i + 1) * per).map((t) => t),
    );
    return new HStack()
      .cols(...groups)
      .widths(...Array(this._cols).fill(this._cw))
      .render();
  }
}
