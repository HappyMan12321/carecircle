import { test, expect } from '@playwright/test';

test('task details lead with actions and warn before discarding drafts', async ({ page }) => {
  await page.goto('/demo?view=tasks');
  await page.getByRole('button', { name: 'Sunday lunch together', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Complete task', exact: true })).toBeVisible();
  await expect(dialog.getByLabel('Task title', { exact: true })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Edit task', exact: true }).click();
  await dialog.getByLabel('Description optional').fill('Keep this fictional draft');
  page.once('dialog', (d) => d.dismiss());
  await dialog.getByRole('button', { name: 'Close dialog' }).click();
  await expect(dialog.getByLabel('Description optional')).toHaveValue('Keep this fictional draft');
  page.once('dialog', (d) => d.accept());
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: 'Sunday lunch together', exact: true }).click();
  await dialog.getByRole('button', { name: 'Complete task', exact: true }).click();
  await dialog.getByLabel('Completion notes', { exact: true }).fill('Fictional completion update');
  page.once('dialog', (d) => d.dismiss());
  await dialog.getByRole('button', { name: 'Close dialog' }).click();
  await expect(dialog.getByLabel('Completion notes', { exact: true })).toHaveValue(
    'Fictional completion update',
  );
  await dialog.getByRole('button', { name: 'Save notes', exact: true }).click();
  await expect(dialog.getByText('Notes saved.', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Close dialog' }).click();
  await expect(dialog).toHaveCount(0);
});

test('changes in another tab refresh the open view and do not overwrite an editing draft', async ({
  page,
  context,
}) => {
  await page.goto('/demo?view=tasks');
  // Persist a shared fictional snapshot before opening another tab.
  await page.getByRole('button', { name: '+ Claim task', exact: true }).click();
  const other = await context.newPage();
  await other.goto('/demo?view=tasks');
  await page.getByRole('button', { name: 'Sunday lunch together', exact: true }).click();
  await other.getByRole('button', { name: 'Sunday lunch together', exact: true }).click();
  await other.getByRole('button', { name: 'Edit task', exact: true }).click();
  await other.getByLabel('Description optional').fill('Updated in the other tab');
  await other.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(
    page.getByRole('dialog').getByText('Updated in the other tab', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Edit task', exact: true }).click();
  await page.getByLabel('Description optional').fill('Unsaved local draft');
  await other.getByRole('button', { name: 'Sunday lunch together', exact: true }).click();
  await other.getByRole('button', { name: 'Edit task', exact: true }).click();
  await other.getByLabel('Description optional').fill('Another saved update');
  await other.getByRole('button', { name: 'Save changes', exact: true }).click();
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText(
    'changed while you were editing',
  );
  await expect(page.getByLabel('Description optional')).toHaveValue('Unsaved local draft');
  await other.close();
});

test('pending invitations survive navigation and can be replaced or revoked', async ({ page }) => {
  await page.goto('/demo?view=members');
  await page.getByLabel('Email address', { exact: true }).fill('fictional-relative@example.com');
  await page.getByRole('button', { name: 'Create invitation', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Invitation created');
  await page.goto('/demo?view=tasks');
  await page.goto('/demo?view=members');
  const entry = page
    .locator('.invitation-list li')
    .filter({ hasText: 'fictional-relative@example.com' });
  await expect(entry).toContainText('pending');
  page.once('dialog', (d) => d.accept());
  await entry.getByRole('button', { name: 'Replace link', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Replacement created');
  await expect(entry).toHaveCount(1);
  page.once('dialog', (d) => d.accept());
  await entry.getByRole('button', { name: 'Revoke invitation', exact: true }).click();
  await expect(page.getByText('No invitations yet.', { exact: true })).toBeVisible();
});

test('phone calendar leads with the agenda and accepts a direct date', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/demo?view=calendar');
  const agenda = page.getByRole('region', { name: 'Selected day events' });
  const month = page.getByRole('region', { name: 'Care circle calendar' });
  await expect(agenda).toBeVisible();
  expect((await agenda.boundingBox())!.y).toBeLessThan((await month.boundingBox())!.y);
  await page.getByLabel('Choose a day', { exact: true }).fill('2026-11-03');
  await expect(page).toHaveURL(/date=2026-11-03/);
  await expect(agenda.getByRole('heading', { name: 'Tuesday, November 3' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('appointments separate past visits and open readable details', async ({ page }) => {
  await page.goto('/demo?view=appointments');
  await expect(page.getByLabel('Appointment period')).toHaveValue('upcoming');
  await page.getByRole('button', { name: 'Routine check-up', exact: true }).click();
  await expect(page.getByLabel('Appointment title')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Preparation', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Edit appointment', exact: true }).click();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const local = new Date(yesterday.getTime() - yesterday.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
  await page.getByLabel('Date & time', { exact: true }).fill(local);
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Routine check-up', exact: true })).toHaveCount(0);
  await page.getByLabel('Appointment period').selectOption('past');
  await expect(page.getByRole('button', { name: 'Routine check-up', exact: true })).toBeVisible();
});

test('registration explains email verification and recovery requires a session', async ({
  page,
}) => {
  let submissions = 0;
  await page.route('**/api/auth/register', (route) => {
    submissions++;
    return route.fulfill({
      json: {
        data: { message: 'Check your email to verify your account before signing in.' },
        error: null,
      },
    });
  });
  await page.goto('/register');
  await page.getByLabel('Your name', { exact: true }).fill('Fictional Reviewer');
  await page.getByLabel('Email address', { exact: true }).fill('fictional@example.com');
  await page.getByLabel('Password', { exact: true }).fill('Fictional password example');
  await page.getByRole('button', { name: 'Create my account', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Check your email', exact: true })).toBeVisible();
  await expect(page.getByLabel('Password', { exact: true })).not.toBeVisible();
  await page.getByRole('button', { name: 'Resend confirmation email', exact: true }).click();
  await expect(page.getByRole('status').filter({ visible: true })).toContainText(
    'Please wait one minute',
  );
  expect(submissions).toBe(1);
  await page.goto('/reset-password');
  await expect(
    page.getByRole('link', { name: 'Request a new reset link', exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel('New password', { exact: true })).toHaveCount(0);
});

test('owners can delete from task details with confirmation and persistence', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/demo?view=tasks&filter=all');
  await page.getByRole('button', { name: 'Sunday lunch together', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Delete task', exact: true })).toBeVisible();
  await expect(dialog.getByLabel('Task title', { exact: true })).toHaveCount(0);
  page.once('dialog', (confirmation) => {
    expect(confirmation.message()).toContain('Sunday lunch together');
    expect(confirmation.message()).toContain('cannot be undone');
    return confirmation.dismiss();
  });
  await dialog.getByRole('button', { name: 'Delete task', exact: true }).click();
  await expect(dialog).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'docs/screenshots/task-delete-mobile.png' });
  page.once('dialog', (confirmation) => confirmation.accept());
  await dialog.getByRole('button', { name: 'Delete task', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Sunday lunch together', exact: true }),
  ).toHaveCount(0);
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Sunday lunch together', exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Tasks', exact: true })).toBeVisible();
});

test('members cannot see task deletion, and failed owner deletion keeps task details open', async ({
  page,
}) => {
  await page.goto('/demo?view=tasks&filter=all');
  await page.getByRole('button', { name: 'Sunday lunch together', exact: true }).click();
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'carecircle-demo-v1') throw new Error('Fictional storage failure');
      return original.call(this, key, value);
    };
  });
  page.once('dialog', (confirmation) => confirmation.accept());
  await page.getByRole('button', { name: 'Delete task', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText(
    'Fictional storage failure',
  );
  await expect(page.getByRole('dialog')).toBeVisible();
  // Reload clears the test-only storage failure, then seed a fictional member view.
  await page.reload();
  await page.getByRole('button', { name: '+ Claim task', exact: true }).click();
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('carecircle-demo-v1')!);
    data.role = 'member';
    localStorage.setItem('carecircle-demo-v1', JSON.stringify(data));
  });
  await page.reload();
  await page.getByRole('button', { name: 'Sunday lunch together', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Delete task', exact: true })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Edit task', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Delete task', exact: true })).toHaveCount(0);
});
