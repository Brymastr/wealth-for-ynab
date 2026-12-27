import { test, expect, openHorizon, screenshot } from './fixtures';
import type { Page } from '@playwright/test';

// The Horizon look's frame (components/Horizon): the side rail and plan popover on desktop, the top bar,
// bottom tabs and sheets on phones. Screenshots are named horizon-*.

const phone = { width: 390, height: 844 };
const pages = [
  { label: 'Income', url: /\/app\/income$/ },
  { label: 'Forecast', url: /\/app\/forecast$/ },
  { label: 'Capital gains', url: /\/app\/gains$/ },
  { label: 'Contribution room', url: /\/app\/room$/ },
  { label: 'Stats', url: /\/app\/stats/ },
  { label: 'Net worth', url: /\/app$/ },
];

const rail = (page: Page) => page.getByRole('complementary', { name: 'Main menu' });

test('Horizon asks for a plan first, then opens net worth', async ({ page }) => {
  await openHorizon(page);
  await expect(page.getByTestId('plan-button')).toContainText('Sample Household Plan');
  await expect(page.getByTestId('mock-badge')).toHaveText('Mock data');
  await screenshot(page, 'horizon-net-worth');
});

test('every rail link opens its page and lights up', async ({ page }) => {
  await openHorizon(page);
  for (const { label, url } of pages) {
    const link = rail(page).getByRole('link', { name: label, exact: true });
    await link.click();
    await expect(page).toHaveURL(url);
    await expect(link).toHaveAttribute('aria-current', 'page');
  }
  await screenshot(page, 'horizon-rail', { fullPage: false });
});

// Ask is switched off in the production build (src/features.ts), so neither menu offers it
test('Horizon has no Ask link in the production build', async ({ page }) => {
  await openHorizon(page);
  await expect(rail(page).getByRole('link', { name: 'Ask', exact: true })).toHaveCount(0);
  await page.setViewportSize(phone);
  const tabs = page.getByRole('navigation', { name: 'Pages' });
  await expect(tabs.getByRole('link', { name: 'Stats' })).toBeVisible();
  await expect(tabs.getByRole('link', { name: 'Ask', exact: true })).toHaveCount(0);
});

test('the plan popover switches plans and closes', async ({ page }) => {
  await openHorizon(page);
  await page.getByTestId('plan-button').click();
  const list = page.getByRole('dialog', { name: 'Plans' });
  await expect(list).toBeVisible();
  await expect(list.getByRole('option', { name: /Sample Household Plan/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await screenshot(page, 'horizon-plan-popover', { fullPage: false });

  await list.getByRole('option', { name: /Sample Starter Plan/ }).click();
  await expect(list).toBeHidden();
  await expect(page.getByTestId('plan-button')).toContainText('Sample Starter Plan');

  // Escape closes it too
  await page.getByTestId('plan-button').click();
  await expect(list).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
});

test('settings open from the bottom of the rail', async ({ page }) => {
  await openHorizon(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await expect(settings.getByTestId('new-look')).toHaveAttribute('aria-checked', 'true');
  await expect(settings.getByTestId('dummy-data')).toHaveAttribute('aria-checked', 'true');
  await expect(settings.getByRole('button', { name: 'Sign out' })).toBeVisible();
  await screenshot(page, 'horizon-settings', { fullPage: false });
});

test('phone tabs, the More sheet and the plan sheet', async ({ page }) => {
  await openHorizon(page);
  await page.setViewportSize(phone);
  const tabs = page.getByRole('navigation', { name: 'Pages' });
  await expect(tabs).toBeVisible();
  await screenshot(page, 'horizon-phone-net-worth', { fullPage: false });

  await tabs.getByRole('link', { name: 'Forecast' }).click();
  await expect(page).toHaveURL(/\/app\/forecast$/);
  await expect(tabs.getByRole('link', { name: 'Forecast' })).toHaveAttribute('aria-current', 'page');

  await tabs.getByRole('button', { name: 'More' }).click();
  const more = page.getByRole('dialog', { name: 'More' });
  await expect(more).toBeVisible();
  await screenshot(page, 'horizon-phone-more', { fullPage: false });
  await more.getByRole('link', { name: 'Capital gains' }).click();
  await expect(page).toHaveURL(/\/app\/gains$/);
  await expect(more).toBeHidden();

  await page.getByTestId('plan-button').click();
  const plans = page.getByRole('dialog', { name: 'Plans' });
  await expect(plans).toBeVisible();
  await screenshot(page, 'horizon-phone-plans', { fullPage: false });
  await plans.getByRole('option', { name: /Sample Starter Plan/ }).click();
  await expect(plans).toBeHidden();
  await expect(page.getByTestId('plan-button')).toContainText('Sample Starter Plan');
});

test('nothing is cut off at 360px wide', async ({ page }) => {
  await openHorizon(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await expect(page.getByRole('navigation', { name: 'Pages' })).toBeVisible();
  // the graph redraws at the new width a moment after the resize; until then the page scrolls sideways
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await screenshot(page, 'horizon-phone-360', { fullPage: false });
});

test('pages keep a gutter beside the rail and the window edge', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openHorizon(page);
  const railRight = await rail(page).evaluate(el => el.getBoundingClientRect().right);
  const main = page.getByTestId('net-worth-main');
  await expect(main).toBeVisible();
  const box = await main.evaluate(el => el.getBoundingClientRect().toJSON());
  expect(box.left - railRight, 'space between the rail and the page').toBeGreaterThanOrEqual(24);
  expect(1440 - box.right, 'space between the page and the window edge').toBeGreaterThanOrEqual(24);
  await screenshot(page, 'horizon-net-worth-1440', { fullPage: false });
});
