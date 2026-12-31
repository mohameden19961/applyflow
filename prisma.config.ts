import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Only the Prisma CLI reads this file. Migrations need a direct connection when the
// app itself goes through a transaction pooler (Neon, Supabase, PgBouncer).
// `prisma generate` runs without a database, so a missing URL must not throw here.
const url = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL || '';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url },
});
