import { Ansi } from '#lib/ansi';
import { Component } from '#lib/component';

type RowColors = {
  key?: string;
  value?: string;
  suffix?: string;
};

type Row = {
  key: string;
  value: string;
  suffix?: string;
  colors: RowColors;
};

export class KeyValue extends Component {
  private _rows: Row[] = [];
  private _defaults: Required<RowColors> = { key: '', value: '', suffix: '' };
  private _kw = 8;

  public keyWidth(n: number) {
    this._kw = n;
    return this;
  }
  public colors(c: RowColors) {
    this._defaults = { ...this._defaults, ...c };
    return this;
  }
  public add(key: string, value: string, suffix?: string, colors: RowColors = {}) {
    this._rows.push({ key, value, ...(suffix && { suffix }), colors });
    return this;
  }

  public render() {
    return this._rows.map(({ key, value, suffix, colors }) => {
      const c = { ...this._defaults, ...colors };
      const k = c.key ? Ansi.paint(c.key, key) : key;
      const v = c.value ? Ansi.paint(c.value, value) : value;
      const s = suffix ? Ansi.paint(c.suffix, suffix) : '';
      return `${Ansi.padEnd(k, this._kw)}: ${v}${s}`;
    });
  }
}
