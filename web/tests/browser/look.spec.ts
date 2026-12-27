import { test, expect, openHorizon, openNetWorth, screenshot } from './fixtures';
import type { Page } from '@playwright/test';

// The look switch (composables/look.ts): today's look and the Horizon redesign side by side. Each screen is
// taken in both looks, as look-current-* and look-horizon-*, so the two line up in the screenshots artifact.

const looks = ['current', 'horizon'] as const;
type Look = (typeof looks)[number];
const phone = { width: 390, height: 844 };
const uiParam = (look: Look) => (look === 'horizon' ? 'new' : 'current');

async function openApp(page: Page, look: Look) {
  if (look === 'horizon') return openHorizon(page);
  await page.goto('/?ui=current');
  await openNetWorth(page);
}

// Horizon links pages from its rail; the current look from its top menu
const pageLink = (page: Page, look: Look, name: string) =>
  look === 'horizon'
    ? page.getByRole('link', { name: name === 'Net Worth' ? 'Net worth' : name, exact: true })
    : page.locator('nav').getByText(name, { exact: true }).first();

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

  // and back again, from Horizon's settings in the rail
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByTestId('new-look')).toHaveAttribute('aria-checked', 'true');
  await screenshot(page, 'look-horizon-settings', { fullPage: false });
  await page.getByTestId('new-look').click();
  await expect(page.locator('html')).toHaveAttribute('data-ui', 'current');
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
    await openApp(page, look);
    await expect(page.locator('html')).toHaveAttribute('data-ui', look);
    await screenshot(page, `look-${look}-net-worth`);

    // the current look opens its slider; Horizon's timeline is always shown
    if (look === 'current') await page.getByTestId('date-range').click();
    else await expect(page.getByTestId('timeline')).toBeVisible();
    await screenshot(page, `look-${look}-date-range-open`, { fullPage: false });

    for (const [name, url] of [
      ['Forecast', /\/app\/forecast$/],
      ['Stats', /\/app\/stats/],
      ['Income', /\/app\/income$/],
    ] as const) {
      await pageLink(page, look, name).click();
      await settledOn(page, url);
      await screenshot(page, `look-${look}-${name.toLowerCase()}`);
    }
  });

  test(`phone net worth in the ${look} look`, async ({ page }) => {
    // the plan is picked at desktop width, where the current look's Go button has its label
    await openApp(page, look);
    await page.setViewportSize(phone);
    await expect(page.getByText('Net Change', { exact: true })).toBeVisible();
    await screenshot(page, `look-${look}-phone-net-worth`);
  });
}

test('plan picker in the current look', async ({ page }) => {
  await openApp(page, 'current');
  await page.locator('nav').getByText('Budgets', { exact: true }).click();
  await expect(page.getByText('Select a budget to analyze')).toBeVisible();
  await screenshot(page, 'look-current-budgets', { fullPage: false });
});
