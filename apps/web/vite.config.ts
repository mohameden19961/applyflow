import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// `npm run preview` serves the production build with the same security headers as
// Vercel, so a Content-Security-Policy mistake shows up before a deployment.
interface VercelConfig {
  headers: { source: string; headers: { key: string; value: string }[] }[];
}
const vercel = JSON.parse(
  readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'),
) as VercelConfig;
const siteHeaders = vercel.headers.find((rule) => rule.source === '/(.*)')?.headers ?? [];

// The browser only ever talks to one origin, exactly as in production. The API compares
// the Origin and Host headers, so the proxy must pass the original Host along.
const proxy = {
  '/api': { target: `http://localhost:${process.env.PORT ?? 3001}`, changeOrigin: false },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Speed Insights needs a script that only exists on Vercel.
  define: { 'import.meta.env.ON_VERCEL': JSON.stringify(Boolean(process.env.VERCEL)) },
  // Inlined assets become data: URLs, which the Content-Security-Policy blocks.
  build: { assetsInlineLimit: 0 },
  server: { proxy },
  preview: {
    proxy,
    headers: Object.fromEntries(siteHeaders.map(({ key, value }) => [key, value])),
  },
  test: { env: { TZ: 'America/New_York' } },
});
