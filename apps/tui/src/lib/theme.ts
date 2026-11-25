import { Ansi } from './ansi';

export class Color {
  public static red = '#FF0000';
  public static lime = '#00FF00';
  public static azureBlue = '#0087FF';
  public static blue = '#005FFF';
  public static yellow = '#FFFF00';
  public static orange = '#FFAF00';
  public static white = '#FFFFFF';
  public static violet = '#AF00FF';
  public static cyan = '#00FFFF';
}

export class Theme {
  public static bgPrimary = Ansi.bg(Color.violet);
  public static textError = Ansi.fg(Color.red);
  public static textSuccess = Ansi.fg(Color.lime);
  public static textBorder = Ansi.fg(Color.azureBlue);
  public static textMenu = Ansi.fg(Color.blue);
  public static textWarning = Ansi.fg(Color.yellow);
  public static textAccent = Ansi.fg(Color.orange);
  public static textForeground = Ansi.fg(Color.white);
  public static textPrimary = Ansi.fg(Color.violet);
  public static textSecondary = Ansi.fg(Color.cyan);
}
