import { z } from 'zod';

import * as s from './schema';

export type Config = z.infer<typeof s.ConfigSchema>;
export type NewConfig = z.infer<typeof s.NewConfigSchema>;

export type Account = z.infer<typeof s.AccountSchema>;
export type NewAccount = z.infer<typeof s.NewAccountSchema>;
export type PublicAccount = z.infer<typeof s.PublicAccountSchema>;
