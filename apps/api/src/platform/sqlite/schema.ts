import { createInsertSchema, createSelectSchema } from 'drizzle-orm/zod';

import * as m from './model';

export const AccountSchema = createSelectSchema(m.accounts);
export const NewAccountSchema = createInsertSchema(m.accounts);
