import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { createApplication, expect, register, test } from './helpers';

async function expectAccessible(page: Page, name: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  const summary = violations.map(({ id, nodes }) => ({
    id,
    targets: nodes.map((node) => node.target.join(' ')),
  }));
  expect.soft(summary, name).toEqual([]);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`has no detectable accessibility problems in the ${colorScheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await expectAccessible(page, 'sign in');

    await register(page);
    await expect(page.getByText('Add the first job')).toBeVisible();
    await expectAccessible(page, 'empty overview');

    const { id } = await createApplication(page, {
      title: 'Researcher',
      companyName: 'Cedar',
      status: 'INTERVIEW',
      jobUrl: 'https://example.com/jobs/1',
      jobDescription: 'Read, think, write.',
    });
    const scheduledAt = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
    for (const days of [2, -2]) {
      const response = await page.request.post('/api/interviews', {
        data: {
          applicationId: id,
          type: 'PANEL',
          scheduledAt: scheduledAt(days),
          durationMinutes: 45,
        },
      });
      expect(response.status()).toBe(201);
    }

    const pages = ['/', '/applications', `/applications/${id}`, '/interviews', '/companies'];
    for (const path of [...pages, '/interviews?view=past', '/settings', '/nowhere']) {
      await page.goto(path);
      await expect(page.getByRole('heading').first()).toBeVisible();
      await page.waitForLoadState('networkidle');
      await expectAccessible(page, path);
    }

    await page.goto(`/applications/${id}`);
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectAccessible(page, 'edit dialog');
  });
}
