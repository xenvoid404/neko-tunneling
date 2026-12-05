import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const accounts = sqliteTable('accounts', {
  id: integer('id', { mode: 'number' }).primaryKey({ autoIncrement: true }).notNull(),
  type: text('type', { enum: ['create', 'trial'] }).notNull(),
  protocol: text('protocol', { enum: ['ssh', 'vmess', 'vless', 'trojan'] }).notNull(),
  username: text('username').unique().notNull(),
  password: text('password').notNull(),
  limitIp: integer('limit_ip', { mode: 'number' }).default(0).notNull(),
  usedIp: integer('used_ip', { mode: 'number' }).default(0).notNull(),
  limitQuota: integer('limit_quota', { mode: 'number' }).default(0).notNull(),
  usedQuota: integer('used_quota', { mode: 'number' }).default(0).notNull(),
  status: text('status', { enum: ['active', 'locked', 'deleted'] }),
  lockedAt: integer('locked_at', { mode: 'timestamp' }),
  unlockedAt: integer('unlocked_at', { mode: 'timestamp' }),
  expiredAt: integer('expired_at', { mode: 'timestamp' }).notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .$defaultFn(() => new Date())
    .notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date())
    .notNull(),
});
