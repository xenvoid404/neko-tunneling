import { z } from 'zod';

import * as s from './schema';

export type Account = z.infer<typeof s.AccountSchema>;
export type NewAccount = z.infer<typeof s.NewAccountSchema>;
