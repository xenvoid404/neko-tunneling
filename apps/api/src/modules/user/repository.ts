import { eq } from 'drizzle-orm';

import type { Sqlite } from '#platform/sqlite';
import { users } from '#platform/sqlite/model';
import type { NewUser, User } from '#platform/sqlite/type';

export class UserRepository {
  constructor(private readonly sqlite: Sqlite) {}

  public create(req: NewUser): User | null {
    const row = this.sqlite.pool.insert(users).values(req).returning().get();
    return row ?? null;
  }
  public findByUsername(username: User['username']): User | null {
    const row = this.sqlite.pool.select().from(users).where(eq(users.username, username)).get();
    return row ?? null;
  }
}
