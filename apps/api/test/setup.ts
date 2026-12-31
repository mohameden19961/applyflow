import { afterAll, beforeEach } from 'vitest';
import { db } from '../src/db';

beforeEach(async () => {
  await db.$executeRaw`TRUNCATE users, rate_limits CASCADE`;
});

afterAll(async () => {
  await db.$disconnect();
});
