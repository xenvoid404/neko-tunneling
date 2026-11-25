export abstract class Component {
  abstract render(): string[];

  public toString(): string {
    return this.render().join('\n');
  }
}
