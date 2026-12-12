import { createInsertSchema, createSelectSchema } from 'drizzle-orm/zod';

import * as m from './model';

export const ConfigSchema = createSelectSchema(m.configs);
export const NewConfigSchema = createInsertSchema(m.configs);

export const AccountSchema = createSelectSchema(m.accounts);
export const NewAccountSchema = createInsertSchema(m.accounts);
export const PublicAccountSchema = createInsertSchema(m.accounts).omit({ password: true });
