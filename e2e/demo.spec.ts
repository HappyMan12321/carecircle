import { test, expect } from '@playwright/test';
test('demo supports claiming, completion, ride acceptance, activity and persistence', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto('/demo');
  await expect(page.getByRole('heading', { name: 'Today’s care' })).toBeVisible();
  await expect(page.getByText('Fictional demo', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/dashboard-desktop.png', fullPage: true });

  await page.getByRole('button', { name: 'Tasks', exact: false }).first().click();
  await page.getByRole('button', { name: '+ Claim task' }).first().click();
  await expect(page.getByRole('status')).toContainText('Saved');
  await page.getByRole('button', { name: 'Complete Help with the garden', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close dialog' }).click();
  await page.getByLabel('Filter tasks').selectOption('completed');
  await expect(
    page.getByRole('button', { name: 'Help with the garden', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Appointments', exact: true }).first().click();
  await page.getByRole('button', { name: 'I can drive', exact: true }).click();
  await expect(page.getByText('Ride with Maria').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'I can drive', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Activity', exact: true }).click();
  await expect(page.getByText('arranged transportation', { exact: false }).first()).toBeVisible();
  await page.getByLabel('Share a coordination update').fill('I can help with Saturday errands.');
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(page.getByText('I can help with Saturday errands.', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Appointments', exact: true }).first().click();
  await expect(page.getByText('Ride with Maria').first()).toBeVisible();
});
test('task and appointment forms save and validate', async ({ page }) => {
  await page.goto('/demo');
  await expect(page.getByRole('heading', { name: 'Today’s care' })).toBeVisible();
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
  await expect(page.getByRole('heading', { name: 'Today’s care' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/dashboard-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('button', { name: 'Your circle', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Members & invitations' })).toBeVisible();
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

test('passwords are hidden by default and can be revealed without submission or value loss', async ({
  page,
}) => {
  let submissions = 0;
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().includes('/api/auth/')) submissions++;
  });
  for (const route of ['/login', '/register']) {
    await page.goto(route);
    const password = page.getByLabel(route === '/reset-password' ? 'New password' : 'Password', {
      exact: true,
    });
    await expect(password).toHaveAttribute('type', 'password');
    await password.fill('Fictional visibility example');
    await page.getByRole('button', { name: 'Show password', exact: true }).click();
    await expect(password).toHaveAttribute('type', 'text');
    await expect(password).toHaveValue('Fictional visibility example');
    await page.getByRole('button', { name: 'Hide password', exact: true }).click();
    await expect(password).toHaveAttribute('type', 'password');
    await expect(password).toHaveValue('Fictional visibility example');
  }
  expect(submissions).toBe(0);
});

test('dashboard cards apply filters that survive reload and browser back', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Ready to claim/ }).click();
  await expect(page).toHaveURL(/view=tasks&filter=unassigned/);
  await expect(page.getByLabel('Filter tasks')).toHaveValue('unassigned');
  await expect(
    page.getByRole('button', { name: 'Help with the garden', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Evening check-in with Mom', exact: true }),
  ).toHaveCount(0);
  await page.reload();
  await expect(page.getByLabel('Filter tasks')).toHaveValue('unassigned');
  await page.getByRole('button', { name: 'Overview', exact: true }).click();
  await page.getByRole('button', { name: /Due today/ }).click();
  await expect(page.getByLabel('Filter tasks')).toHaveValue('today');
  await expect(
    page.getByRole('button', { name: 'Sunday lunch together', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Help with the garden', exact: true })).toHaveCount(
    0,
  );
  await page.goBack();
  await page.getByRole('button', { name: /Rides needed/ }).click();
  await expect(page.getByLabel('Filter appointments')).toHaveValue('rides');
  await expect(page.getByRole('button', { name: 'Routine check-up', exact: true })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Community center visit', exact: true }),
  ).toHaveCount(0);
});

test('invitation signup and sign-in links retain the invitation without sending real email', async ({
  page,
}) => {
  const destination = `/invitations/${'a'.repeat(64)}`;
  await page.goto(destination);
  await page.getByRole('link', { name: 'Create an account', exact: true }).click();
  await expect(page).toHaveURL(/\/register\?next=/);
  expect(new URL(page.url()).searchParams.get('next')).toBe(destination);
  await page.getByRole('link', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/login\?next=/);
  expect(new URL(page.url()).searchParams.get('next')).toBe(destination);
});

test('failed edits retain the dialog and draft and never report a successful save', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'carecircle-demo-v1')
        throw new Error('Browser storage is unavailable. Please retry.');
      return original.call(this, key, value);
    };
  });
  await page.goto('/demo?view=tasks');
  await page.getByRole('button', { name: 'Sunday lunch together', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Sunday lunch together', exact: true });
  await dialog.getByRole('button', { name: 'Edit task', exact: true }).click();
  await dialog.getByLabel('Task title', { exact: true }).fill('Keep this unsaved draft');
  await dialog.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('alert').last()).toContainText('Browser storage is unavailable');
  await expect(dialog.getByLabel('Task title', { exact: true })).toHaveValue(
    'Keep this unsaved draft',
  );
  await expect(dialog.getByRole('button', { name: 'Save changes', exact: true })).toBeEnabled();
  await expect(page.getByText('Saved. Your circle is up to date.', { exact: true })).toHaveCount(0);
});

test('narrow responsibility layouts and password controls remain readable and fit', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/demo?view=tasks&filter=unassigned');
  const complete = page.getByRole('button', { name: 'Complete Help with the garden', exact: true });
  const box = await complete.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/ui/tasks-mobile.png', fullPage: true });
  await page.goto('/register');
  await expect(page.getByLabel('Password', { exact: true })).toHaveCSS('font-size', '16px');
  await expect(page.getByRole('button', { name: 'Show password', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('completion notes, private demo attachments, undo and member profiles work together', async ({
  page,
}) => {
  await page.goto('/demo?view=tasks&filter=all');
  await page
    .getByRole('button', { name: 'Complete Evening check-in with Mom', exact: true })
    .click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Completion notes & files' })).toBeVisible();
  await dialog
    .getByLabel('Completion notes', { exact: true })
    .fill('Fictional update: called and checked in.');
  await dialog.getByRole('button', { name: 'Save notes', exact: true }).click();
  await expect(dialog.getByText('Notes saved.', { exact: true })).toBeVisible();
  const fileChooser = page.waitForEvent('filechooser');
  await dialog.getByRole('button', { name: 'Upload file', exact: true }).click();
  await (
    await fileChooser
  ).setFiles({
    name: 'example-receipt.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Fictional test receipt'),
  });
  await expect(dialog.getByRole('link', { name: 'example-receipt.txt' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Close dialog' }).click();
  await page.getByRole('button', { name: 'Your circle', exact: true }).click();
  await page
    .locator('.member-row')
    .filter({ hasText: 'Maria Chen' })
    .getByRole('button', { name: /View tasks/ })
    .click();
  await expect(dialog.getByRole('button', { name: /To do/ })).toBeVisible();
  await dialog.getByRole('button', { name: /Done/ }).click();
  await expect(dialog.getByText('Fictional update: called and checked in.')).toBeVisible();
  await dialog.getByRole('button', { name: /Evening check-in with Mom/ }).click();
  await expect(dialog.getByLabel('Completion notes', { exact: true })).toHaveValue(
    'Fictional update: called and checked in.',
  );
  await expect(dialog.getByRole('link', { name: 'example-receipt.txt' })).toBeVisible();
  await dialog.getByRole('button', { name: /Mark incomplete/ }).click();
  await expect(dialog.getByText(/Completion undone/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Close dialog' }).click();
  await page.getByRole('button', { name: /^Tasks \d+$/ }).click();
  await expect(
    page.getByRole('button', { name: 'Complete Evening check-in with Mom', exact: true }),
  ).toBeVisible();
});
