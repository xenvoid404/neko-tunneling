import { eq } from 'drizzle-orm';

import type { Sqlite } from '#platform/sqlite';
import { users } from '#platform/sqlite/model';
import type { NewUser, User } from '#platform/sqlite/type';

export class UserRepository {
  constructor(private readonly db: Sqlite) {}

  public create(req: NewUser): User {
    const row = this.db.pool.insert(users).values(req).returning().get();
    return row;
  }

  public findByUsername(username: User['username']): User | null {
    const row = this.db.pool.select().from(users).where(eq(users.username, username)).get();
    return row ?? null;
  }
}
