import { test, expect } from '@playwright/test';
for (const width of [320, 390, 768, 1024, 1440, 1920]) {
  test(`all public and shared workspace pages reflow at ${width}px`, async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: 900 });
    const routes = [
      '/',
      '/login',
      '/register',
      '/forgot-password',
      '/help',
      '/reset-password',
      `/invitations/${'a'.repeat(64)}`,
      '/not-a-page',
      ...['overview', 'tasks', 'appointments', 'calendar', 'members', 'activity', 'settings'].map(
        (view) => `/demo?view=${view}`,
      ),
    ];
    for (const route of routes) {
      await page.goto(route);
      if (route === '/') {
        const preview = page.getByRole('img', { name: /^CareCircle’s planner/ });
        await expect(preview).toBeVisible();
        await expect(preview).toHaveJSProperty('complete', true);
        expect(await preview.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(
          0,
        );
      }
      if (route.startsWith('/demo'))
        await expect(page.getByText('Fictional demo', { exact: true })).toBeVisible();
      await expect(page.locator('body')).not.toContainText('Bringing your circle together…');
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        route,
      ).toBe(true);
      if (width > 800 && route.startsWith('/demo')) {
        const sidebar = await page.locator('.sidebar').boundingBox();
        const workspace = await page.locator('.workspace').boundingBox();
        expect(Math.abs(sidebar!.width - workspace!.x), route).toBeLessThan(1);
      }
      const avatars = page.locator('.avatar:visible');
      for (const avatar of await avatars.all()) {
        const metrics = await avatar.evaluate((el) => {
          const box = el.getBoundingClientRect();
          const initials = el.querySelector('.avatar-initials')!.getBoundingClientRect();
          return {
            width: box.width,
            height: box.height,
            dx: Math.abs(box.x + box.width / 2 - initials.x - initials.width / 2),
            dy: Math.abs(box.y + box.height / 2 - initials.y - initials.height / 2),
          };
        });
        expect(Math.abs(metrics.width - metrics.height), route).toBeLessThan(1);
        expect(metrics.dx, route).toBeLessThan(2);
        expect(metrics.dy, route).toBeLessThan(2);
      }
      if (width === 390 && route === '/demo?view=calendar')
        await page.screenshot({ path: 'test-results/ui/calendar-phone.png', fullPage: true });
      if (width === 1024 && route === '/demo?view=overview')
        await page.screenshot({ path: 'test-results/ui/dashboard-tablet.png', fullPage: true });
    }
  });
}
test('calendar navigates, preserves the day, filters events and opens their details', async ({
  page,
}) => {
  await page.goto('/demo?view=calendar');
  await expect(page.getByRole('heading', { name: 'Calendar', exact: true })).toBeVisible();
  const today = new Date();
  const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`date=${date}`));
  await page.reload();
  await expect(page.locator('.calendar-day[aria-pressed="true"]')).toHaveAttribute(
    'aria-current',
    'date',
  );
  await page.getByLabel('Calendar event filter').selectOption('completed');
  await page.getByRole('button', { name: /Completed.*Drop off the library books/ }).click();
  await expect(page.getByRole('dialog', { name: 'Drop off the library books' })).toBeVisible();
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await page.getByLabel('Calendar event filter').selectOption('all');
  await page.getByRole('button', { name: 'Next month' }).click();
  await expect(page).not.toHaveURL(new RegExp(`date=${date}`));
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`date=${date}`));
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await expect(page.getByRole('button', { name: /To do.*Sunday lunch together/ })).toBeVisible();
});

test('calendar appointments open their details and task completion updates the selected day', async ({
  page,
}) => {
  await page.goto('/demo?view=calendar');
  await page.getByRole('button', { name: /To do.*Sunday lunch together/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Complete task', exact: true }).click();
  await dialog.getByRole('button', { name: 'Close dialog', exact: true }).click();
  await expect(
    page.getByRole('button', { name: /Completed.*Sunday lunch together/ }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: /To do.*Sunday lunch together/ })).toHaveCount(0);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const label = tomorrow.toLocaleDateString('en-US', { dateStyle: 'full' });
  await page.getByRole('button', { name: new RegExp(`^${label},`) }).click();
  await page.getByRole('button', { name: /Scheduled.*Routine check-up/ }).click();
  await expect(dialog.getByRole('heading', { name: 'Routine check-up' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Edit appointment' })).toBeVisible();
});

test('resizing keeps drafts and controls usable, and wide task columns stay aligned', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/demo?view=tasks&filter=all');
  const header = page.locator('.task-table-head');
  await expect(header).toBeVisible();
  const heads = await header.locator(':scope > span').all();
  const cells = await page.locator('.task-row').first().locator(':scope > *').all();
  for (let i = 0; i < heads.length; i++)
    expect(
      Math.abs((await heads[i].boundingBox())!.x - (await cells[i].boundingBox())!.x),
    ).toBeLessThan(1);
  await page.getByRole('button', { name: 'Sunday lunch together', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Edit task', exact: true }).click();
  await dialog.getByLabel('Task title', { exact: true }).fill('Responsive review draft');
  for (const width of [1024, 768, 390, 320, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(dialog.getByLabel('Task title', { exact: true })).toHaveValue(
      'Responsive review draft',
    );
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await expect(
      dialog.getByRole('button', { name: 'Save changes', exact: true }),
    ).toBeInViewport();
  }
});

test('saved feedback remains visible after scrolling a narrow workspace', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/demo?view=tasks');
  await page.getByRole('button', { name: '+ Claim task', exact: true }).click();
  const toast = page.getByRole('status').filter({ hasText: 'Saved.' });
  await expect(toast).toBeInViewport();
  await page.locator('.safety').scrollIntoViewIfNeeded();
  await expect(toast).toBeInViewport();
});
