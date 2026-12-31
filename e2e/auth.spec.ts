import { createApplication, expect, newAccount, register, signIn, test } from './helpers';

test('signs up, out and back in', async ({ page }) => {
  const account = await register(page);
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();

  await signIn(page, { ...account, password: 'not the password' });
  await expect(page.getByRole('alert')).toContainText('do not match');

  await signIn(page, account);
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
});

test('keeps the session out of reach of scripts', async ({ page, context }) => {
  await register(page);
  const [cookie, ...others] = await context.cookies();
  expect(others).toEqual([]);
  expect(cookie).toMatchObject({
    name: '__Host-applyflow_session',
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    path: '/',
  });
  expect(await page.evaluate(() => document.cookie)).toBe('');
});

test('returns to the requested page after signing in', async ({ page, context }) => {
  const account = await register(page);
  await context.clearCookies();

  await page.goto('/applications?status=OFFER');
  await expect(page).toHaveURL(/\/login\?next=/);
  await signIn(page, account);
  await expect(page).toHaveURL('/applications?status=OFFER');
});

test('does not follow a link to another site after signing in', async ({ page, context }) => {
  const account = await register(page);
  await context.clearCookies();
  await page.goto('/login?next=//example.com/phishing');
  await signIn(page, account);
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
  expect(new URL(page.url()).hostname).toBe('localhost');
});

test('asks to sign in again when the session ends during use', async ({ page, context }) => {
  await register(page);
  await expect(page.getByText('Add the first job')).toBeVisible();
  await context.clearCookies();
  await page.getByRole('link', { name: 'Companies' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('shows nothing of the previous account to the next one', async ({ page, context }) => {
  await register(page);
  await createApplication(page, { title: 'Private role', companyName: 'Secret Co' });
  await page.getByRole('link', { name: 'Applications' }).click();
  await expect(page.getByRole('link', { name: 'Private role' })).toBeVisible();

  // The session expires, so no sign-out button clears anything.
  await context.clearCookies();
  await page.getByRole('link', { name: 'Interviews' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();

  // Hold every response, so only data left over in the tab could be on screen.
  await page.getByRole('link', { name: 'Create an account' }).click();
  const next = newAccount('Alex Moreau');
  await page.getByLabel('Name').fill(next.name);
  await page.getByLabel('Email').fill(next.email);
  await page.getByLabel('Password').fill(next.password);
  await page.route('**/api/applications?**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByRole('link', { name: 'Applications' }).click();
  await expect(page.getByRole('heading', { name: 'Applications' })).toBeVisible();
  expect(await page.getByText('Private role').count()).toBe(0);
  await expect(page.getByText('No applications yet')).toBeVisible();
  await expect(page.getByText('Alex Moreau')).toBeVisible();
});

test('signs other devices out when the password changes', async ({ page, browser }) => {
  const account = await register(page);
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await otherPage.goto('/login');
  await signIn(otherPage, account);
  await expect(otherPage.getByRole('heading', { name: 'Overview' })).toBeVisible();

  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByLabel('Current password').fill(account.password);
  await page.getByLabel('New password').fill('a different long password');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('Password changed')).toBeVisible();

  await otherPage.reload();
  await expect(otherPage.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await other.close();
});

test('deletes the account after confirming the password', async ({ page }) => {
  const account = await register(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Delete account' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Enter your password').fill('wrong password');
  await dialog.getByRole('button', { name: 'Delete account' }).click();
  await expect(dialog.getByLabel('Enter your password')).toHaveAttribute('aria-invalid', 'true');

  await dialog.getByLabel('Enter your password').fill(account.password);
  await dialog.getByRole('button', { name: 'Delete account' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await signIn(page, account);
  await expect(page.getByRole('alert')).toContainText('do not match');
});
