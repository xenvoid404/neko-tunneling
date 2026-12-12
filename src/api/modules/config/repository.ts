import { eq } from 'drizzle-orm';

import type { Sqlite } from '#platform/sqlite';
import { configs } from '#platform/sqlite/model';
import type { Config, NewConfig } from '#platform/sqlite/type';

export class ConfigRepository {
  constructor(private readonly sqlite: Sqlite) {}

  public upsert(data: NewConfig): Config | null {
    const row = this.sqlite.pool
      .insert(configs)
      .values({ id: 1, ...data })
      .onConflictDoUpdate({ target: configs.id, set: { id: 1, ...data } })
      .returning()
      .get();
    return row ?? null;
  }
  public find(): Config | null {
    const row = this.sqlite.pool.select().from(configs).where(eq(configs.id, 1)).get();
    return row ?? null;
  }
  public update(data: Partial<NewConfig>): Config | null {
    const row = this.sqlite.pool.update(configs).set(data).where(eq(configs.id, 1)).returning().get();
    return row ?? null;
  }
}
