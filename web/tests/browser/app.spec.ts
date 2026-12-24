import { test, expect, openNetWorth, screenshot } from './fixtures';

test('landing page loads', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#app')).not.toBeEmpty();
  await screenshot(page, 'landing');
});

test('the app sends you to the landing page without a session', async ({ page }) => {
  await page.goto('/app');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('#app')).not.toBeEmpty();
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

test('settings open from the nav and toggle', async ({ page }) => {
  await openNetWorth(page);
  await page.locator('nav').getByText('Settings', { exact: true }).click();
  await expect(page.getByText('Settings persist until logout')).toBeVisible();

  const brynab = page.locator('nav').getByText('brynab', { exact: true }).locator('xpath=..');
  await expect(brynab).toContainText('Disabled');
  await brynab.click();
  await expect(brynab).toContainText('Enabled');
  await screenshot(page, 'settings');

  await page.locator('nav').getByText('Done', { exact: true }).click();
  await expect(page.getByText('Settings persist until logout')).toBeHidden();
});

test('mobile nav opens its links', async ({ page }) => {
  await openNetWorth(page);
  // Narrowing the window swaps the desktop nav for the mobile one
  await page.setViewportSize({ width: 400, height: 800 });
  const nav = page.locator('nav');
  const height = () => nav.evaluate(el => el.getBoundingClientRect().height);

  await expect.poll(height).toBe(50);
  await nav.locator('.nav-top').click();
  await expect.poll(height).toBe(100);
  await expect(nav.getByText('Income', { exact: true })).toBeVisible();
  await screenshot(page, 'mobile-nav');
});

for (const width of [360, 412]) {
  test(`net worth summary and stat cards fit a ${width}px phone screen`, async ({ page }) => {
    await openNetWorth(page);
    await page.setViewportSize({ width, height: 900 });
    const cards = page.getByTestId('net-worth-main').locator(':scope > div');
    await expect(cards.first()).toBeVisible();
    // The graph redraws at the new width a moment after the resize; until then the page scrolls sideways
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);
    await screenshot(page, `mobile-summary-${width}`);

    // A card whose text runs past its edge is wider inside than out
    const overflowing = await cards.evaluateAll(els =>
      els
        .filter(el => el.scrollWidth > el.clientWidth + 1)
        .map(el => (el.textContent ?? '').replace(/\s+/g, ' ').trim()),
    );
    expect(overflowing, 'cards whose text runs past their edge').toEqual([]);
  });
}
