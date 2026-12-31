import { createApplication, expect, register, test } from './helpers';

test('adds and finds an application on a phone', async ({ page }) => {
  await register(page);
  await page.getByRole('banner').getByRole('button', { name: 'New application' }).tap();
  const form = page.getByRole('dialog');
  await form.getByLabel('Job title').fill('Field Engineer');
  await form.getByLabel('Company').fill('Willow');
  await form.getByRole('button', { name: 'Add application' }).tap();
  await expect(page.getByRole('heading', { name: 'Field Engineer' })).toBeVisible();

  await page.getByRole('navigation').getByRole('link', { name: 'Applications' }).tap();
  await expect(page.getByRole('listitem').filter({ hasText: 'Field Engineer' })).toBeVisible();
});

test('fits the screen without sideways scrolling', async ({ page }) => {
  await register(page);
  const longWord = 'TheLongestNameWithoutAnySpacesThatYouCouldPossiblyImagine';
  const response = await page.request.post('/api/companies', {
    data: {
      name: longWord,
      industry: longWord,
      website: `https://${longWord}.example.com`,
      notes: longWord.repeat(3),
    },
  });
  const company = (await response.json()) as { id: string };
  const { id } = await createApplication(page, {
    title: 'Principal Software Engineer, Distributed Infrastructure Reliability',
    companyName: `${longWord} One`,
    jobUrl: `https://example.com/${'long-path/'.repeat(20)}`,
    source: 'Company website',
    status: 'INTERVIEW',
  });
  const details = [`/applications/${id}`, `/companies/${company.id}`];
  for (const path of ['/', '/applications', ...details, '/companies', '/settings']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect.soft(overflow, path).toBe(0);
  }
});
