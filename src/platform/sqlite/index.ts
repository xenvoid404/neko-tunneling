import { Database } from 'bun:sqlite';

import { drizzle } from 'drizzle-orm/bun-sqlite';

export class Sqlite {
  private readonly client: Database;
  public readonly pool: ReturnType<typeof drizzle>;

  constructor() {
    this.client = new Database('/var/lib/sovrin/sqlite.db');
    this.pool = drizzle({ client: this.client });
  }

  public open(): void {
    this.client.run('PRAGMA journal_mode = WAL');
    this.client.run('PRAGMA foreign_keys = ON');
    this.client.query('SELECT 1').get();
  }

  public close(): void {
    this.client.close();
  }
}
