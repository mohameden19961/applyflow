import { execFileSync } from 'node:child_process';

/** Applies the real migrations, so the tests cover them as well. */
export default function setup() {
  const url = process.env.TEST_DATABASE_URL;
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    cwd: '../..',
    env: { ...process.env, DATABASE_URL: url, DIRECT_DATABASE_URL: url },
    stdio: 'pipe',
  });
}
