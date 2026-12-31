import { execSync } from 'node:child_process';

// The build command on Vercel (see vercel.json).
const run = (command) => execSync(command, { stdio: 'inherit' });

// Preview deployments only migrate when asked to: a branch with an unfinished migration
// must not change the production database if both share a DATABASE_URL.
const { VERCEL_ENV, RUN_MIGRATIONS } = process.env;
if (VERCEL_ENV === 'production' || RUN_MIGRATIONS === 'true') {
  run('npm run db:deploy');
} else {
  console.log('Skipping migrations (not a production deployment).');
}

run('npm run build');
