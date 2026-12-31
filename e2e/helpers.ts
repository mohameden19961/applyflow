import { randomUUID } from 'node:crypto';
import { expect, test as base, type Page } from '@playwright/test';

const byte = () => Math.floor(Math.random() * 256);

/** Every test is a visitor with an address of its own, so rate limits do not add up. */
export const test = base.extend({
  // Playwright requires the first argument to be a destructured object.
  // eslint-disable-next-line no-empty-pattern
  extraHTTPHeaders: async ({}, use) => {
    await use({ 'X-Forwarded-For': `10.${byte()}.${byte()}.${byte()}` });
  },
});
export { expect };

export interface Account {
  name: string;
  email: string;
  password: string;
}

export const newAccount = (name = 'Robin Vega'): Account => ({
  name,
  email: `e2e-${randomUUID()}@example.com`,
  password: `pass-${randomUUID()}`,
});

/** Signs up through the page itself. */
export async function register(page: Page, account = newAccount()) {
  await page.goto('/register');
  await page.getByLabel('Name').fill(account.name);
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Password').fill(account.password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
  return account;
}

export async function signIn(page: Page, { email, password }: Account) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

/** Creates an application through the API, for tests that are about something else. */
export async function createApplication(
  page: Page,
  data: { title: string; companyName: string; status?: string; [field: string]: unknown },
) {
  const response = await page.request.post('/api/applications', { data });
  expect(response.status(), await response.text()).toBe(201);
  return (await response.json()) as { id: string };
}
