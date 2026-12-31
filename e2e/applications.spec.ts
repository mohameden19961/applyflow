import { createApplication, expect, register, test } from './helpers';

test('follows an application from the wishlist to an offer', async ({ page }) => {
  await register(page);

  // The first application comes from the empty overview.
  await page.getByRole('main').getByRole('button', { name: 'New application' }).click();
  const form = page.getByRole('dialog', { name: 'New application' });
  await form.getByLabel('Job title').fill('Platform Engineer');
  await form.getByLabel('Company').fill('Bluebird');
  await form.getByLabel('Job description').fill('Keep the lights on.\nWrite good runbooks.');
  await form.getByRole('button', { name: 'Add application' }).click();
  await expect(page.getByRole('heading', { name: 'Platform Engineer' })).toBeVisible();
  await expect(page.getByText('Write good runbooks.')).toBeVisible();

  const stages = page.getByRole('group', { name: 'Status' });
  await stages.getByRole('button', { name: 'Applied' }).click();
  await expect(page.getByText('Moved from Wishlist to Applied')).toBeVisible();

  // Scheduling an interview also moves the application along.
  await page.getByRole('button', { name: 'Schedule' }).click();
  const interview = page.getByRole('dialog', { name: 'Schedule interview' });
  await interview.getByLabel('Type').selectOption('Technical interview');
  await interview.getByLabel('Date and time').fill('2035-03-06T15:30');
  await interview.getByLabel('Link or address').fill('https://meet.example.com/bluebird');
  await interview.getByRole('button', { name: 'Schedule' }).click();
  await expect(interview).toBeHidden();
  await expect(stages.getByRole('button', { name: 'Interview' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('link', { name: 'Open meeting link' })).toHaveAttribute(
    'href',
    'https://meet.example.com/bluebird',
  );

  await page.getByLabel('Add a note').fill('They answered within a day.');
  await page.getByRole('button', { name: 'Add note' }).click();
  await expect(page.getByText('They answered within a day.')).toBeVisible();
  await expect(page.getByLabel('Add a note')).toHaveValue('');

  await stages.getByRole('button', { name: 'Offer' }).click();
  await expect(page.getByText('Moved from Interview to Offer')).toBeVisible();

  await page.getByRole('link', { name: 'Interviews', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tuesday, March 6, 2035' })).toBeVisible();
  await expect(page.getByText('3:30 PM')).toBeVisible();

  await page.getByRole('link', { name: 'Overview' }).click();
  await expect(page.getByRole('link', { name: 'Offer 1' })).toBeVisible();
  await expect(page.getByText('1 in the last 12 weeks')).toBeVisible();
  await page.getByRole('button', { name: 'Show table' }).click();
  await expect(page.getByRole('row')).toHaveCount(13);
});

test('searches, filters and keeps the result in the address', async ({ page }) => {
  await register(page);
  await createApplication(page, { title: 'Data Engineer', companyName: 'Oak', status: 'APPLIED' });
  await createApplication(page, { title: 'Data Analyst', companyName: 'Elm', status: 'OFFER' });
  await createApplication(page, { title: 'Designer', companyName: 'Oak', workMode: 'ONSITE' });
  await page.getByRole('link', { name: 'Applications' }).click();
  const roles = page.getByRole('table').getByRole('link');
  await expect(roles).toHaveCount(3);

  await page.getByLabel('Search applications').fill('data');
  await expect(roles).toHaveText(['Data Analyst', 'Data Engineer']);
  await page.getByRole('button', { name: 'Offer 1' }).click();
  await expect(roles).toHaveText(['Data Analyst']);
  await expect(page).toHaveURL('/applications?q=data&status=OFFER');

  await page.reload();
  await expect(roles).toHaveText(['Data Analyst']);
  await expect(page.getByLabel('Search applications')).toHaveValue('data');

  await page.getByLabel('Search applications').fill('zebra');
  await expect(page.getByText('No matching applications')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(roles).toHaveCount(3);
  await expect(page.getByLabel('Search applications')).toHaveValue('');

  // Leaving the search through the navigation also empties the box.
  await page.getByLabel('Search applications').fill('analyst');
  await expect(roles).toHaveText(['Data Analyst']);
  await page.getByRole('link', { name: 'Applications' }).click();
  await expect(roles).toHaveCount(3);
  await expect(page.getByLabel('Search applications')).toHaveValue('');

  await page.getByLabel('Work mode').selectOption('On-site');
  await expect(roles).toHaveText(['Designer']);
});

test('changes a status from the list', async ({ page }) => {
  await register(page);
  await createApplication(page, { title: 'Editor', companyName: 'Fern', status: 'APPLIED' });
  await page.goto('/applications');
  await page.getByLabel('Status of Editor').selectOption('Rejected');
  await expect(page.getByRole('button', { name: 'Rejected 1' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Applied 0' })).toBeVisible();
});

test('explains what is wrong with a form', async ({ page }) => {
  await register(page);
  await page.getByRole('main').getByRole('button', { name: 'New application' }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Company').fill('Fern');
  await form.getByLabel('Salary from').fill('90000');
  await form.getByLabel('Salary to').fill('60000');
  await form.getByRole('button', { name: 'Add application' }).click();
  await expect(form.getByLabel('Job title')).toBeFocused();
  await expect(form.getByLabel('Job title')).toHaveAttribute('aria-invalid', 'true');

  await form.getByLabel('Job title').fill('Gardener');
  await form.getByRole('button', { name: 'Add application' }).click();
  await expect(form.getByLabel('Salary to')).toHaveAttribute('aria-invalid', 'true');
  await expect(form.getByLabel('Company')).toHaveValue('Fern');
});

test('edits and deletes an application', async ({ page }) => {
  await register(page);
  const { id } = await createApplication(page, { title: 'Typo Enginer', companyName: 'Fern' });
  await page.goto(`/applications/${id}`);
  await page.getByRole('button', { name: 'Edit' }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Job title').fill('Engineer');
  await form.getByLabel('Location').fill('Nairobi');
  await form.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'Engineer', exact: true })).toBeVisible();
  await expect(page.getByText('Nairobi')).toBeVisible();

  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Delete application' }).click();
  await expect(page).toHaveURL('/applications');
  await expect(page.getByText('No applications yet')).toBeVisible();
});

test('manages companies', async ({ page }) => {
  await register(page);
  await page.getByRole('link', { name: 'Companies' }).click();
  await page.getByRole('main').getByRole('button', { name: 'New company' }).first().click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Name').fill('Juniper');
  await form.getByLabel('Website').fill('https://juniper.example.com');
  await form.getByRole('button', { name: 'Add company' }).click();
  await page.getByRole('link', { name: /Juniper/ }).click();
  await expect(page.getByRole('link', { name: 'juniper.example.com' })).toBeVisible();

  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await form.getByLabel('Job title').fill('Botanist');
  await expect(form.getByLabel('Company')).toHaveValue('Juniper');
  await form.getByRole('button', { name: 'Add application' }).click();
  await expect(page.getByRole('table').getByRole('link', { name: 'Botanist' })).toBeVisible();

  // Deleting it now would take the application with it, so the API refuses.
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await form.getByRole('button', { name: 'Delete company' }).click();
  await expect(form.getByRole('alert')).toContainText(/application/);
});

test('says so when the server cannot be reached, and recovers', async ({ page }) => {
  await register(page);
  await page.route('**/api/companies**', (route) => route.abort());
  await page.getByRole('link', { name: 'Companies' }).click();
  await expect(page.getByText('could not be reached')).toBeVisible({ timeout: 15_000 });
  await page.unroute('**/api/companies**');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('No companies yet')).toBeVisible();
});

test('remembers the chosen theme', async ({ page }) => {
  await register(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByText('Dark', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
});
