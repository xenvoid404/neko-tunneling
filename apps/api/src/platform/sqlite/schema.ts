import { createInsertSchema, createSelectSchema } from 'drizzle-orm/zod';

import * as m from './model';

export const UserSchema = createSelectSchema(m.users);
export const NewUserSchema = createInsertSchema(m.users);
