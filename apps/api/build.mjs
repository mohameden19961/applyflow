import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';

// Bundles our own code, including @applyflow/shared, into one file. Dependencies stay
// external: Vercel traces them from node_modules, which native modules such as Argon2 need.
const { dependencies } = JSON.parse(await readFile(new URL('package.json', import.meta.url)));

await build({
  absWorkingDir: import.meta.dirname,
  entryPoints: { index: 'src/handler.ts' },
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'esm',
  external: Object.keys(dependencies).filter((name) => name !== '@applyflow/shared'),
  sourcemap: true,
  logLevel: 'info',
});
