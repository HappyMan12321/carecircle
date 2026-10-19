import { test, expect } from '@playwright/test';
test('demo supports claiming, completion, ride acceptance, activity and persistence', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto('/demo');
  await expect(page.getByRole('heading', { name: 'It takes a circle.' })).toBeVisible();
  await expect(page.getByText('Fictional demo', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/dashboard-desktop.png', fullPage: true });

  await page.getByRole('button', { name: 'Tasks', exact: false }).first().click();
  await page.getByRole('button', { name: '+ Claim task' }).first().click();
  await expect(page.getByRole('status')).toContainText('Saved');
  await page.getByRole('button', { name: 'Complete Help with the garden', exact: true }).click();
  await page.getByLabel('Filter tasks').selectOption('completed');
  await expect(
    page.getByRole('button', { name: 'Help with the garden', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Appointments', exact: true }).first().click();
  await page.getByRole('button', { name: 'I can drive', exact: true }).click();
  await expect(page.getByText('Ride with Maria').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'I can drive', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Activity', exact: true }).click();
  await expect(page.getByText('transportation assigned', { exact: false }).first()).toBeVisible();
  await page.getByLabel('Share a coordination update').fill('I can help with Saturday errands.');
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(page.getByText('I can help with Saturday errands.', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Appointments', exact: true }).first().click();
  await expect(page.getByText('Ride with Maria').first()).toBeVisible();
});
test('task and appointment forms save and validate', async ({ page }) => {
  await page.goto('/demo');
  await expect(page.getByRole('heading', { name: 'It takes a circle.' })).toBeVisible();
  await page.getByRole('button', { name: 'Create a task', exact: true }).click();
  await page.getByLabel('Task title', { exact: true }).fill('Bring a crossword book');
  await page
    .getByLabel('Assigned to', { exact: true })
    .selectOption('10000000-0000-4000-8000-000000000001');
  await page.getByRole('button', { name: 'Create task', exact: true }).click();
  await page.getByRole('button', { name: 'Tasks', exact: false }).first().click();
  await expect(
    page.getByRole('button', { name: 'Bring a crossword book', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Appointments', exact: true }).first().click();
  await page.getByRole('button', { name: 'Add appointment', exact: true }).first().click();
  await page.getByLabel('Appointment title').fill('Library visit');
  await page.getByLabel('Date & time', { exact: true }).fill('2026-12-10T14:00');
  await page.getByLabel('Transportation', { exact: true }).selectOption('not_needed');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Add appointment', exact: true })
    .click();
  await expect(page.getByRole('button', { name: 'Library visit', exact: true })).toBeVisible();
});
test('mobile navigation and layout fit the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/demo');
  await expect(page.getByRole('heading', { name: 'It takes a circle.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/dashboard-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('button', { name: 'Your circle', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your people. Your circle.' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test('public routes and health work; private routes redirect', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Care is a team/ })).toBeVisible();
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login/);
  const response = await request.get('/api/health');
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ data: { status: 'ok' }, error: null });
  const denied = await request.get('/api/circles');
  expect([401, 503]).toContain(denied.status());
});
