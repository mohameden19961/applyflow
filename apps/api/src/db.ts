import { PrismaPg } from '@prisma/adapter-pg';
import { attachDatabasePool } from '@vercel/functions';
import pg from 'pg';
import { env, isVercel } from './env';
import { PrismaClient, type Prisma } from './generated/prisma/client';
import { withVerifiedTls } from './lib/database-url';

// Created once per process and reused by every request the instance serves. The pool
// stays small because many instances can be connected at the same time.
const pool = new pg.Pool({
  connectionString: withVerifiedTls(env.DATABASE_URL),
  max: 5,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 10_000,
});
pool.on('error', (error) => console.error('Idle database connection failed', error));

// Closes idle connections before Vercel suspends the instance.
if (isVercel) attachDatabasePool(pool);

export const db = new PrismaClient({ adapter: new PrismaPg(pool, { disposeExternalPool: true }) });
export type Transaction = Prisma.TransactionClient;
