import { z } from 'zod';

import * as s from './schema';

export type User = z.infer<typeof s.UserSchema>;
export type NewUser = z.infer<typeof s.NewUserSchema>;
