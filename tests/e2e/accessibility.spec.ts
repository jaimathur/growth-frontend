import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, signIn, test } from './fake-api';

async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).slice(0, 5).join(', ')}`)).toEqual([]);
}

for (const path of ['/#login', '/#signup', '/documentation.html']) {
  test(`no WCAG A/AA violations: ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.getByRole('heading', { level: 1 }).waitFor();
    await expectNoViolations(page);
  });
}

test('no WCAG A/AA violations: signed-in pages and dialogs', async ({ page, api }) => {
  api.add();
  api.add({ type: 'Income' });
  await signIn(page);
  await expectNoViolations(page);
  await page.getByRole('button', { name: 'Add transaction' }).click();
  await expectNoViolations(page);
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Categories' }).click();
  await page.getByRole('heading', { name: 'New category' }).waitFor();
  await expectNoViolations(page);
  await page.getByRole('link', { name: 'Account' }).click();
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await expectNoViolations(page);
});

test('the dialog keeps focus, closes on Esc and gives focus back', async ({ page }) => {
  await signIn(page);
  const add = page.getByRole('button', { name: 'Add transaction' });
  await add.click();
  await expect(page.getByLabel('Title')).toBeFocused();
  for (let i = 0; i < 15; i++) {
    await page.keyboard.press('Tab');
    // The browser's own controls may take a turn (then <body> is active), the page behind may not.
    expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement?.closest('dialog'))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(add).toBeFocused();
});

test('small screens have navigation and no sideways scrolling', async ({ page, api }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  api.add();
  await signIn(page);
  for (const name of ['Categories', 'Account', 'Transactions', 'Dashboard']) {
    await page.getByRole('navigation').getByRole('link', { name }).click();
    await expect(page.getByRole('navigation').getByRole('link', { name })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  }
});

test('every diagram in the documentation loads', async ({ page }) => {
  await page.goto('/documentation.html');
  const images = page.locator('img');
  expect(await images.count()).toBe(19);
  for (const img of await images.all()) {
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBeGreaterThan(0);
  }
});
