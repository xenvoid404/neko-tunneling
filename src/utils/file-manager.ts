import fsp from 'node:fs/promises';

export class FileManager {
  public static async EnsureLine(dest: string, line: string): Promise<void> {
    const file = Bun.file(dest);
    const text = (await file.exists()) ? await file.text() : '';
    if (text.split('\n').includes(line)) return;
    await fsp.appendFile(dest, `${text === '' || text.endsWith('\n') ? '' : '\n'}${line}\n`);
  }
  public static async ResetDir(dir: string): Promise<void> {
    await fsp.rm(dir, { recursive: true, force: true });
    await fsp.mkdir(dir, { recursive: true });
  }
}
