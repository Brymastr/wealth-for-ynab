import { test, expect, openNetWorth, screenshot } from './fixtures';
import type { Page } from '@playwright/test';

// The look switch (composables/look.ts): today's look and the Horizon redesign side by side. Each screen is
// taken in both looks, as look-current-* and look-horizon-*, so the two line up in the screenshots artifact.

const looks = ['current', 'horizon'] as const;
const phone = { width: 390, height: 844 };
const uiParam = (look: (typeof looks)[number]) => (look === 'horizon' ? 'new' : 'current');

async function settledOn(page: Page, url: RegExp) {
  await expect(page).toHaveURL(url);
  await expect(page.getByText('Loading YNAB Data...')).toBeHidden({ timeout: 15_000 });
}

test('a ?ui=new link turns Horizon on, keeps it, and ?ui=current turns it off', async ({ page }) => {
  await page.goto('/?ui=new');
  await expect(page.locator('html')).toHaveAttribute('data-ui', 'horizon');
  await expect(page).toHaveURL(/\/$/);

  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-ui', 'horizon');

  await page.goto('/?ui=current');
  await expect(page.locator('html')).toHaveAttribute('data-ui', 'current');
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-ui', 'current');
});

test('the new look switch in Settings changes the look', async ({ page }) => {
  await openNetWorth(page);
  await expect(page.locator('html')).toHaveAttribute('data-ui', 'current');
  await page.locator('nav').getByText('Settings', { exact: true }).click();
  const item = page.getByTestId('new-look');
  await expect(item).toContainText('Disabled');
  await item.click();
  await expect(page.locator('html')).toHaveAttribute('data-ui', 'horizon');
  await expect(page.getByText('Net Change', { exact: true })).toBeVisible({ timeout: 15_000 });
  await page.locator('nav').getByText('Settings', { exact: true }).click();
  await expect(page.getByTestId('new-look')).toContainText('Enabled');
  await screenshot(page, 'look-horizon-settings');
});

for (const look of looks) {
  test(`landing page in the ${look} look`, async ({ page }) => {
    await page.goto(`/?ui=${uiParam(look)}`);
    await expect(page.locator('html')).toHaveAttribute('data-ui', look);
    await screenshot(page, `look-${look}-landing`, { fullPage: false });
    await page.setViewportSize(phone);
    await screenshot(page, `look-${look}-landing-phone`, { fullPage: false });
  });

  test(`app pages in the ${look} look`, async ({ page }) => {
    await page.goto(`/?ui=${uiParam(look)}`);
    await openNetWorth(page);
    await expect(page.locator('html')).toHaveAttribute('data-ui', look);
    await screenshot(page, `look-${look}-net-worth`);

    await page.getByTestId('date-range').click();
    await screenshot(page, `look-${look}-date-range-open`, { fullPage: false });

    for (const [name, url] of [
      ['Forecast', /\/app\/forecast$/],
      ['Stats', /\/app\/stats/],
      ['Income', /\/app\/income$/],
    ] as const) {
      await page.locator('nav').getByText(name, { exact: true }).first().click();
      await settledOn(page, url);
      await screenshot(page, `look-${look}-${name.toLowerCase()}`);
    }

    await page.locator('nav').getByText('Budgets', { exact: true }).click();
    await expect(page.getByText('Select a budget to analyze')).toBeVisible();
    await screenshot(page, `look-${look}-budgets`, { fullPage: false });
  });

  test(`phone net worth and menu in the ${look} look`, async ({ page }) => {
    await page.goto(`/?ui=${uiParam(look)}`);
    // the plan is picked at desktop width, where the Go button has its label
    await openNetWorth(page);
    await page.setViewportSize(phone);
    await expect(page.getByText('Net Change', { exact: true })).toBeVisible();
    await screenshot(page, `look-${look}-phone-net-worth`);
    await page.locator('nav').getByLabel('Menu').click();
    await screenshot(page, `look-${look}-phone-menu`, { fullPage: false });
  });
}
