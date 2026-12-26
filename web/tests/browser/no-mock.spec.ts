import { test, expect, openNetWorth } from './fixtures';

// The production build must not have mock data mode: /mock is not a page there, and visiting it doesn't make a
// session or switch on the dummy data backend.
test('production build has no mock page', async ({ page }) => {
  await page.goto('/mock');
  await page.waitForTimeout(2000);
  await expect(page.getByText('Loading mock data...')).toHaveCount(0);
  await expect(page).not.toHaveURL(/\/app/);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('wealthforynab') ?? '{}'));
  expect(saved.session?.token ?? null).toBeNull();
  expect(saved.backend?.active ?? 'none').not.toBe('dummy');
});

// Ask your money and Questrade sync are switched off in the production build (src/features.ts). The mock build
// keeps them on, and tests/browser/ask/mock.spec.ts covers Ask there.
test('production build has Ask and Questrade sync switched off', async ({ page }) => {
  await openNetWorth(page);
  const nav = page.locator('nav');
  await expect(nav.getByRole('button', { name: /^Gains$/ })).toBeVisible();
  await expect(nav.getByRole('button', { name: /^Ask$/ })).toHaveCount(0);

  await nav.getByRole('button', { name: /^Gains$/ }).click();
  await expect(page).toHaveURL(/\/app\/gains$/);
  await page.waitForTimeout(1500);
  await expect(page.getByTestId('gains-questrade')).toHaveCount(0);
});
