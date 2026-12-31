import { config } from 'dotenv';
import { defineConfig } from 'vitest/config';

config({ path: '../../.env', quiet: true });

// Tests empty the database they run against, so they never fall back to DATABASE_URL.
const url = process.env.TEST_DATABASE_URL;
if (!url || !new URL(url).pathname.endsWith('_test')) {
  throw new Error('Set TEST_DATABASE_URL to a database whose name ends in "_test".');
}

export default defineConfig({
  test: {
    env: {
      DATABASE_URL: url,
      DIRECT_DATABASE_URL: url,
      JWT_SECRET: 'test-only-secret-that-is-at-least-32-characters',
    },
    globalSetup: ['test/global-setup.ts'],
    setupFiles: ['test/setup.ts'],
    // Every file shares one PostgreSQL database.
    fileParallelism: false,
  },
});
