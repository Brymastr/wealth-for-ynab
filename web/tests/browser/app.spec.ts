import { test, expect, openNetWorth, screenshot } from './fixtures';

test('landing page loads', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#app')).not.toBeEmpty();
  await screenshot(page, 'landing');
});

test('net worth page loads', async ({ page }) => {
  await openNetWorth(page);
  await screenshot(page, 'net-worth');
});

test('clicking the date range opens and closes the slider', async ({ page }) => {
  await openNetWorth(page);
  const threeMonths = page.getByText('3M', { exact: true });
  await expect(threeMonths).toBeHidden();

  await page.getByText('Date Range:').click();
  await expect(threeMonths).toBeVisible();
  await expect(page.locator('#left-slider-item')).toBeVisible();
  await screenshot(page, 'date-range-open');

  await page.getByText('Date Range:').click();
  await expect(threeMonths).toBeHidden();
});

test('nav items show their underline on hover', async ({ page }) => {
  await openNetWorth(page);
  // Income isn't the selected page, so its underline only shows on hover
  const income = page.locator('nav').getByText('Income', { exact: true });
  const underline = income.locator('xpath=..').locator('.underline');

  await expect.poll(() => underline.evaluate(el => el.getBoundingClientRect().width)).toBe(0);
  await income.hover();
  await expect.poll(() => underline.evaluate(el => el.getBoundingClientRect().width)).toBeGreaterThan(0);
  const colour = await underline.evaluate(el => getComputedStyle(el).backgroundColor);
  expect(colour, 'underline colour').not.toBe('rgba(0, 0, 0, 0)');
  await screenshot(page, 'nav-hover');
});

test('income page loads', async ({ page }) => {
  await openNetWorth(page);
  await page.locator('nav').getByText('Income', { exact: true }).click();
  await expect(page).toHaveURL(/\/app\/income$/);
  await expect(page.getByText('Loading YNAB Data...')).toBeHidden({ timeout: 15_000 });
  await expect(page.getByText("Couldn't load income")).toHaveCount(0);
  await screenshot(page, 'income');
});
