import { test, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
// Dedicated test project only. These fake accounts are deleted after the test.
test('two verified users coordinate a persisted private circle end to end', async ({ browser }) => {
  test.skip(
    process.env.E2E_SUPABASE !== 'true',
    'Requires a disposable Supabase project with the migration applied.',
  );
  const url = process.env.TEST_SUPABASE_URL!,
    key = process.env.TEST_SUPABASE_SERVICE_ROLE_KEY!;
  expect(url).toBeTruthy();
  expect(key).toBeTruthy();
  const admin = createClient(url, key, { auth: { persistSession: false } }),
    stamp = Date.now(),
    email = `owner-${stamp}@example.test`,
    memberEmail = `member-${stamp}@example.test`,
    password = `CareCircle-test-${stamp}!`;
  const users: string[] = [];
  let cid: string | undefined;
  const ownerContext = await browser.newContext(),
    memberContext = await browser.newContext();
  try {
    const owner = await ownerContext.newPage(),
      member = await memberContext.newPage();
    await owner.goto('/register');
    await owner.getByLabel('Your name', { exact: true }).fill('Fictional Owner');
    await owner.getByLabel('Email address').fill(email);
    await owner.getByLabel('Password', { exact: true }).fill(password);
    await owner.getByRole('button', { name: 'Create my account' }).click();
    await expect(owner.getByRole('status')).toContainText('Check your email');
    const listed = await admin.auth.admin.listUsers();
    const registered = listed.data.users.find((u) => u.email === email);
    expect(registered).toBeDefined();
    users.push(registered!.id);
    await admin.auth.admin.updateUserById(registered!.id, { email_confirm: true });
    const second = await admin.auth.admin.createUser({
      email: memberEmail,
      password,
      email_confirm: true,
      user_metadata: { display_name: 'Fictional Member' },
    });
    expect(second.error).toBeNull();
    users.push(second.data.user!.id);
    async function login(page: typeof owner, address: string) {
      await page.goto('/login');
      await page.getByLabel('Email address').fill(address);
      await page.getByLabel('Password', { exact: true }).fill(password);
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
      await expect(page).toHaveURL(/dashboard/);
    }
    await login(owner, email);
    await owner.getByRole('link', { name: 'Create a care circle', exact: true }).click();
    await owner.getByLabel('Circle name').fill('Fictional Test Family');
    await owner.getByLabel('Care recipient’s preferred name').fill('Test Recipient');
    await owner.getByRole('button', { name: 'Create our circle' }).click();
    await expect(owner).toHaveURL(/\/circles\/[a-f0-9-]+$/);
    cid = owner.url().split('/').at(-1);
    await owner.getByRole('button', { name: 'Your circle', exact: true }).click();
    await owner.getByLabel('Email address').fill(memberEmail);
    await owner.getByRole('button', { name: 'Create invitation' }).click();
    const invite = await owner.getByLabel('Secure invitation link').inputValue();
    await login(member, memberEmail);
    await member.goto(invite);
    await member.getByRole('button', { name: 'Join the care circle' }).click();
    await expect(member).toHaveURL(new RegExp(`/circles/${cid}`));
    await owner.getByRole('button', { name: 'Tasks', exact: false }).first().click();
    await owner.getByRole('button', { name: 'New task', exact: true }).click();
    await owner.getByLabel('Task title', { exact: true }).fill('Fictional grocery errand');
    await owner.getByRole('button', { name: 'Create task', exact: true }).click();
    await member.getByRole('button', { name: 'Tasks', exact: false }).first().click();
    await member.getByRole('button', { name: '+ Claim task' }).click();
    await member
      .getByRole('button', { name: 'Complete Fictional grocery errand', exact: true })
      .click();
    await member.getByRole('dialog').getByRole('button', { name: 'Close dialog' }).click();
    await member.getByLabel('Filter tasks').selectOption('completed');
    await expect(
      member.getByRole('button', { name: 'Fictional grocery errand', exact: true }),
    ).toBeVisible();
    await owner.getByRole('button', { name: 'Appointments', exact: true }).first().click();
    await owner.getByRole('button', { name: 'Add appointment', exact: true }).first().click();
    await owner.getByLabel('Appointment title').fill('Fictional community visit');
    const tomorrow = new Date(Date.now() + 86400000);
    await owner
      .getByLabel('Date & time', { exact: true })
      .fill(tomorrow.toISOString().slice(0, 16));
    await owner
      .getByRole('dialog')
      .getByRole('button', { name: 'Add appointment', exact: true })
      .click();
    await owner.getByRole('button', { name: 'Overview', exact: true }).click();
    await expect(
      owner.locator('.attention-card').getByRole('heading', { name: 'Fictional community visit' }),
    ).toBeVisible();
    await member.getByRole('button', { name: 'Appointments', exact: true }).first().click();
    await member.getByRole('button', { name: 'I can drive', exact: true }).click();
    await owner.reload();
    await expect(
      owner.locator('.attention-card').getByRole('heading', { name: 'Fictional community visit' }),
    ).toHaveCount(0);
    await expect(
      owner.getByRole('img', { name: /Fictional Member:.*1 completed.*1 appointments/ }),
    ).toBeVisible();
  } finally {
    await ownerContext.close();
    await memberContext.close();
    if (cid) {
      await admin.from('care_circles').delete().eq('id', cid);
    }
    for (const id of users) await admin.auth.admin.deleteUser(id);
  }
});
