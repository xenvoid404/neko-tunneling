import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'sqlite',
  schema: './src/platform/sqlite/model.ts',
  dbCredentials: {
    url: Bun.env.DB_URL as string,
  },
});
