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

test('attachments preview in place and only owners can remove them', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/demo?view=tasks&filter=all');
  await page
    .getByRole('button', { name: 'Complete Evening check-in with Mom', exact: true })
    .click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Attach a file', { exact: true }).setInputFiles({
    name: 'fictional-receipt.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Fictional receipt <script>alert("example")</script>'),
  });
  await expect(
    dialog.getByRole('link', { name: 'Download fictional-receipt.txt', exact: true }),
  ).toBeVisible();
  await dialog.getByLabel('Completion notes', { exact: true }).fill('Unsaved fictional note');
  await dialog.getByRole('button', { name: 'Preview fictional-receipt.txt', exact: true }).click();
  const preview = dialog.getByRole('region', { name: 'Preview of fictional-receipt.txt' });
  await expect(preview.locator('pre')).toHaveText(
    'Fictional receipt <script>alert("example")</script>',
  );
  await expect(preview.locator('script')).toHaveCount(0);
  await preview.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshots/attachment-preview-mobile.png' });
  expect(
    await dialog
      .getByRole('link', { name: 'Download fictional-receipt.txt', exact: true })
      .evaluate((el) => getComputedStyle(el).whiteSpace),
  ).toBe('nowrap');
  await preview.getByRole('button', { name: 'Close preview', exact: true }).click();
  await expect(dialog.getByLabel('Completion notes', { exact: true })).toHaveValue(
    'Unsaved fictional note',
  );
  await dialog.getByRole('button', { name: 'Save notes', exact: true }).click();
  await expect(dialog.getByText('Notes saved.', { exact: true })).toBeVisible();
  await dialog.getByLabel('Attach a file', { exact: true }).setInputFiles({
    name: 'fictional-image.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXioAAAAASUVORK5CYII=',
      'base64',
    ),
  });
  await dialog.getByRole('button', { name: 'Preview fictional-image.png', exact: true }).click();
  const image = dialog.getByRole('img', { name: 'Attachment: fictional-image.png' });
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R 6 0 R] /Count 2 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 360 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length 64 >>\nstream\nBT /F1 18 Tf 30 120 Td (Fictional CareCircle receipt) Tj ET\nendstream',
  ];
  // Byte offsets make this a real, minimal PDF rather than a renamed text file.
  objects[4] = objects[4].replace(
    '/Length 64',
    '/Length ' + Buffer.byteLength('BT /F1 18 Tf 30 120 Td (Fictional CareCircle receipt) Tj ET\n'),
  );
  const secondText = 'BT /F1 18 Tf 30 120 Td (Second fictional receipt page) Tj ET\n';
  objects.push(
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 360 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 7 0 R >>',
    `<< /Length ${Buffer.byteLength(secondText)} >>\nstream\n${secondText}endstream`,
  );
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 8\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
    .join('')}trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  await dialog.getByLabel('Attach a file', { exact: true }).setInputFiles({
    name: 'fictional-receipt.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(pdf),
  });
  await dialog.getByRole('button', { name: 'Preview fictional-receipt.pdf', exact: true }).click();
  const pdfCanvas = dialog.getByRole('img', {
    name: 'PDF page 1 of 2: fictional-receipt.pdf',
    exact: true,
  });
  await expect(pdfCanvas).toBeVisible();
  expect(
    await pdfCanvas.evaluate((el: HTMLCanvasElement) => {
      const pixels = el.getContext('2d')!.getImageData(0, 0, el.width, el.height).data;
      return pixels.some((value, index) => index % 4 !== 3 && value < 100);
    }),
  ).toBe(true);
  expect(await pdfCanvas.evaluate((el: HTMLCanvasElement) => el.width > 0 && el.height > 0)).toBe(
    true,
  );
  await dialog.getByText('Read page text', { exact: true }).click();
  await expect(dialog.locator('.pdf-preview pre')).toContainText('Fictional CareCircle receipt');
  await pdfCanvas.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshots/attachment-pdf-preview-mobile.png' });
  await dialog.getByRole('button', { name: 'Next page', exact: true }).click();
  await expect(
    dialog.getByRole('img', { name: 'PDF page 2 of 2: fictional-receipt.pdf', exact: true }),
  ).toBeVisible();
  await expect(dialog.locator('.pdf-preview pre')).toContainText('Second fictional receipt page');
  await expect(dialog.getByRole('button', { name: 'Next page', exact: true })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Previous page', exact: true }).click();
  await expect(pdfCanvas).toBeVisible();
  await dialog.getByRole('button', { name: 'Preview fictional-image.png', exact: true }).click();
  page.once('dialog', (d) => d.dismiss());
  await dialog.getByRole('button', { name: 'Remove fictional-image.png', exact: true }).click();
  await expect(image).toBeVisible();
  page.once('dialog', (d) => d.accept());
  await dialog.getByRole('button', { name: 'Remove fictional-image.png', exact: true }).click();
  await expect(dialog.getByText('Attachment removed.', { exact: true })).toBeVisible();
  await expect(image).toHaveCount(0);
  await page.reload();
  await page
    .getByRole('button', { name: 'Details for Evening check-in with Mom', exact: true })
    .click();
  await expect(
    dialog.getByRole('button', { name: 'Preview fictional-image.png', exact: true }),
  ).toHaveCount(0);
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('carecircle-demo-v1')!);
    data.role = 'member';
    localStorage.setItem('carecircle-demo-v1', JSON.stringify(data));
  });
  await page.reload();
  await page
    .getByRole('button', { name: 'Details for Evening check-in with Mom', exact: true })
    .click();
  await expect(
    dialog.getByRole('button', { name: 'Remove fictional-receipt.txt', exact: true }),
  ).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Preview fictional-receipt.txt', exact: true }).click();
  await expect(dialog.locator('.attachment-preview pre')).toContainText('Fictional receipt');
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

test('planner week links open the right day and task tabs preserve their views', async ({
  page,
}) => {
  await page.goto('/demo');
  const expected = await page.evaluate(() => {
    const date = new Date();
    date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  });
  await page.locator('.week-days button').first().click();
  await expect(page).toHaveURL(new RegExp(`view=calendar&date=${expected}`));
  await expect(page.getByLabel('Choose a day', { exact: true })).toHaveValue(expected);
  await page.goto('/demo?view=tasks');
  const tabs = page.getByRole('navigation', { name: 'Task views', exact: true });
  await tabs.getByRole('button', { name: 'Unassigned', exact: true }).click();
  await expect(page.getByLabel('Filter tasks')).toHaveValue('unassigned');
  await expect(
    page.getByRole('button', { name: 'Help with the garden', exact: true }),
  ).toBeVisible();
  await tabs.getByRole('button', { name: 'Completed', exact: true }).click();
  await expect(page).toHaveURL(/filter=completed/);
  await page.reload();
  await expect(tabs.getByRole('button', { name: 'Completed', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(
    page.getByRole('button', { name: 'Drop off the library books', exact: true }),
  ).toBeVisible();
});

test('planner keeps the date compact and prioritizes help requests on a phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/demo');
  await expect(page.locator('.day-stamp')).toBeVisible();
  expect((await page.locator('.day-stamp').boundingBox())!.width).toBeLessThan(80);
  await page.screenshot({ path: 'docs/screenshots/redesign-overview-desktop.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(async () => {
      const sidebar = (await page.locator('.sidebar').boundingBox())!;
      return sidebar.x + sidebar.width;
    })
    .toBeLessThanOrEqual(1);
  const help = page.locator('.needs-panel');
  await expect(help).toBeVisible();
  expect((await help.boundingBox())!.y).toBeLessThan(
    (await page.locator('.day-agenda').boundingBox())!.y,
  );
  await expect(help.locator('.need-row h3').first()).toHaveText('Evening check-in with Mom');
  const create = page.getByRole('button', { name: 'Create a task', exact: true });
  await expect(create).toBeInViewport();
  const box = (await create.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: 'docs/screenshots/redesign-overview-mobile.png' });
  await create.click();
  await expect(page.getByRole('dialog').getByLabel('Task title', { exact: true })).toBeVisible();
});

test('recent completions open their details and disappear from the recap after undo', async ({
  page,
}) => {
  await page.goto('/demo?view=tasks&filter=all');
  await page.getByRole('button', { name: 'Complete Sunday lunch together', exact: true }).click();
  await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
  await page.goto('/demo');
  const recent = page.getByRole('button', {
    name: 'Open completed task Sunday lunch together',
    exact: true,
  });
  await recent.click();
  await expect(
    page.getByRole('heading', { name: 'Completion notes & files', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: /^Mark incomplete/ }).click();
  await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
  await expect(recent).toHaveCount(0);
});

test('sign-in story and primary actions remain readable against their backgrounds', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/login');
  const ratios = await page.evaluate(() => {
    const rgb = (color: string) =>
      color
        .match(/[\d.]+/g)!
        .slice(0, 3)
        .map(Number)
        .map((n) => {
          const s = n / 255;
          return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        });
    const luminance = (color: string) => {
      const [r, g, b] = rgb(color);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (foreground: string, background: string) => {
      const a = luminance(foreground),
        b = luminance(background);
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    };
    const story = getComputedStyle(document.querySelector('.auth-story')!);
    const heading = getComputedStyle(document.querySelector('.auth-story h2')!);
    const button = getComputedStyle(document.querySelector('.auth-box .btn.primary')!);
    return [
      contrast(heading.color, story.backgroundColor),
      contrast(button.color, button.backgroundColor),
    ];
  });
  for (const ratio of ratios) expect(ratio).toBeGreaterThanOrEqual(4.5);
});

test('instant signup continues directly to the dashboard or invitation without email confirmation', async ({
  page,
}) => {
  const invitation = `/invitations/${'a'.repeat(64)}`;
  let next = '/dashboard';
  await page.route('**/api/auth/register', (route) =>
    route.fulfill({ json: { data: { signed_in: true, next }, error: null } }),
  );
  await page.route('**/dashboard', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<main><h1>Fictional signed-in dashboard</h1></main>',
    }),
  );
  await page.route(`**${invitation}`, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<main><h1>Fictional invitation</h1></main>' }),
  );
  for (const destination of ['/dashboard', invitation]) {
    next = destination;
    await page.goto(
      destination === '/dashboard'
        ? '/register'
        : `/register?next=${encodeURIComponent(destination)}`,
    );
    await page.getByLabel('Your name', { exact: true }).fill('Fictional Reviewer');
    await page.getByLabel('Email address', { exact: true }).fill('fictional@example.com');
    await page.getByLabel('Password', { exact: true }).fill('Fictional password example');
    await page.getByRole('button', { name: 'Create my account', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${destination}$`));
    await expect(page.getByRole('heading', { name: /Fictional/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Check your email', exact: true })).toHaveCount(
      0,
    );
  }
});
