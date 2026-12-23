import { readFile } from 'node:fs/promises';
import { expect, PASSWORD, signIn, test } from './fake-api';

test('sign-up has its own address', async ({ page }) => {
  await page.goto('/#signup');
  await page.getByLabel('Full name').fill('Asha Rao');
  await page.getByLabel('Email').fill('asha@example.com');
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/#dashboard$/);
});

test('failed and throttled sign-ins are explained', async ({ page, api }) => {
  await page.goto('/');
  await page.getByLabel('Email').fill('asha@example.com');
  await page.getByLabel('Password').fill('wrong');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toHaveText('Invalid email or password');
  api.override.set('POST /auth/login', { status: 429, body: { detail: 'Too many attempts' }, headers: { 'Retry-After': '900' } });
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toHaveText('Too many attempts (in about 15 minutes)');
});

test('the session survives a reload and signing out cancels it on the server', async ({ page, api }) => {
  await signIn(page);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Good');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect.poll(() => api.calls).toContain('POST /auth/logout');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
});

test('an expired session returns to the login screen', async ({ page, api }) => {
  await signIn(page);
  api.override.set('GET /categories', { status: 401 });
  await page.getByRole('link', { name: 'Categories' }).click();
  await expect(page.getByRole('alert')).toContainText('session has expired');
});

test('an unavailable server offers a retry and keeps the session', async ({ page, api }) => {
  await signIn(page);
  api.override.set('GET /auth/me', { status: 503, body: { detail: 'The database is unavailable' } });
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('The database is unavailable');
  api.override.clear();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Good');
});

test('total balance is the all-time balance', async ({ page, api }) => {
  api.add({ type: 'Income', amount: 900 });
  await signIn(page);
  await expect(page.locator('#stats > div').first()).toContainText('₹54,321');
  await expect(page.locator('#stats > div').first()).toContainText('₹900 this month');
});

test('add, edit and delete a transaction', async ({ page, api }) => {
  await signIn(page);
  await page.getByRole('button', { name: 'Add transaction' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add transaction' });
  await dialog.getByLabel('Income').check();
  await expect(dialog.getByLabel('Category')).toContainText('Salary');
  await dialog.getByLabel('Title').fill('<b>Bonus</b>');
  await dialog.getByLabel('Amount').fill('1500.50');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Transaction added.' })).toBeVisible();
  await expect(page.locator('#rows')).toContainText('<b>Bonus</b>'); // text, not markup

  await page.getByRole('button', { name: 'Edit <b>Bonus</b>' }).click();
  await page.getByLabel('Title').fill('Bonus');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('button', { name: 'Edit Bonus' })).toBeVisible();

  page.on('dialog', d => void d.accept());
  await page.getByRole('button', { name: 'Delete Bonus' }).click();
  await expect(page.locator('#rows')).toContainText('No transactions found.');
  expect(api.transactions).toHaveLength(0);
});

test('an edit based on old data is refused, not overwritten', async ({ page, api }) => {
  api.add({ title: 'Rent' });
  await signIn(page);
  await page.getByRole('button', { name: 'Edit Rent' }).click();
  Object.assign(api.transactions[0]!, { title: 'Rent (other window)', version: 2 });
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('changed in another window');
  expect(api.transactions[0]!.title).toBe('Rent (other window)');
});

test('filter, search and paging', async ({ page, api }) => {
  for (let i = 0; i < 14; i++) api.add();
  api.add({ title: 'Pay', type: 'Income' });
  await signIn(page);
  await expect(page.locator('#range')).toHaveText('Showing 1–12 of 15 transactions');
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.locator('#range')).toHaveText('Showing 13–15 of 15 transactions');
  await page.getByRole('button', { name: 'Income', exact: true }).click();
  await expect(page.locator('#range')).toHaveText('Showing 1–1 of 1 transactions');
  await page.getByRole('button', { name: 'All', exact: true }).click();
  const search = page.getByLabel('Search transactions');
  await search.pressSequentially('item 14');
  await expect(page.locator('#range')).toHaveText('Showing 1–1 of 1 transactions');
  await expect(search).toBeFocused();
});

test('searching does not rebuild the rest of the page', async ({ page, api }) => {
  api.add();
  await signIn(page);
  await page.locator('#cashflow').evaluate(c => { c.dataset.same = 'yes'; });
  await page.getByLabel('Search transactions').fill('zzz');
  await expect(page.locator('#rows')).toContainText('No transactions found.');
  await expect(page.locator('#cashflow')).toHaveAttribute('data-same', 'yes');
});

test('manage own categories', async ({ page }) => {
  await signIn(page);
  await page.getByRole('link', { name: 'Categories' }).click();
  await page.getByLabel('Name').fill('Pets');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Edit Pets' }).click();
  await page.getByRole('dialog').getByLabel('Name').fill('Dogs');
  await page.getByRole('button', { name: 'Save changes' }).click();
  page.on('dialog', d => void d.accept());
  await page.getByRole('button', { name: 'Delete Dogs' }).click();
  await expect(page.getByRole('button', { name: 'Edit Dogs' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Edit Food' })).toHaveCount(0); // built in
});

test('download and delete the account', async ({ page }) => {
  await signIn(page);
  await page.getByRole('link', { name: 'Account' }).click();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download my data' }).click()]);
  expect(JSON.parse(await readFile(await file.path(), 'utf8'))).toHaveProperty('user.email', 'asha@example.com');

  await page.getByRole('button', { name: 'Delete my account' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/password/).fill('wrong');
  await dialog.getByRole('button', { name: 'Delete my account' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Password is incorrect');
  await dialog.getByLabel(/password/).fill(PASSWORD);
  await dialog.getByRole('button', { name: 'Delete my account' }).click();
  await expect(page.getByRole('alert')).toContainText('were deleted');
});
