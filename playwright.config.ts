import 'dotenv/config';
import { defineConfig, devices } from '@playwright/test';

// Runs the production build: the bundled API function and the built frontend, with the
// security headers from vercel.json. Build first with `npm run build`.
const databaseUrl = process.env.E2E_DATABASE_URL;
if (!databaseUrl) throw new Error('Set E2E_DATABASE_URL to a database that tests may fill.');

// Optional: use an already installed Chromium instead of Playwright's own download.
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH;

const WEB_PORT = 4273;
const API_PORT = 3101;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  timeout: 30_000,
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    locale: 'en-US',
    timezoneId: 'America/New_York',
    trace: 'on-first-retry',
    ...(executablePath && { launchOptions: { executablePath } }),
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: /mobile/ },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /mobile|accessibility/ },
  ],
  webServer: [
    {
      command: 'node e2e/serve-function.mjs',
      url: `http://localhost:${API_PORT}/api/health`,
      env: {
        // What the function sees on Vercel, so the tests cover the real session cookie.
        NODE_ENV: 'production',
        VERCEL: '1',
        PORT: String(API_PORT),
        DATABASE_URL: databaseUrl,
        JWT_SECRET: 'e2e-only-secret-that-is-at-least-32-characters',
      },
    },
    {
      command: `npm run preview -w @applyflow/web -- --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      env: { PORT: String(API_PORT) },
    },
  ],
});
