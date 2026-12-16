import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'infra/prisma/schema.prisma',
  migrations: { path: 'infra/prisma/migrations', seed: 'node scripts/seed.mjs' },
  datasource: { url: process.env.DATABASE_URL },
});
