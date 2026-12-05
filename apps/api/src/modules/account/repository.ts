import { and, eq } from 'drizzle-orm';

import type { Sqlite } from '#platform/sqlite';
import { accounts } from '#platform/sqlite/model';
import type { Account, NewAccount } from '#platform/sqlite/type';

export class AccountRepository {
  constructor(private readonly sqlite: Sqlite) {}

  public create(req: NewAccount): Account | null {
    const row = this.sqlite.pool.insert(accounts).values(req).returning().get();
    return row ?? null;
  }
  public findByUsername(username: Account['username']): Account | null {
    const row = this.sqlite.pool.select().from(accounts).where(eq(accounts.username, username)).get();
    return row ?? null;
  }
  public findByUsernameAndProtocol(username: Account['username'], protocol: Account['protocol']): Account | null {
    const row = this.sqlite.pool
      .select()
      .from(accounts)
      .where(and(eq(accounts.protocol, protocol), eq(accounts.username, username)))
      .get();
    return row ?? null;
  }
  public updateExpiredById(id: Account['id'], expiredAt: Account['expiredAt']): Account | null {
    const row = this.sqlite.pool.update(accounts).set({ expiredAt }).where(eq(accounts.id, id)).returning().get();
    return row ?? null;
  }
}
