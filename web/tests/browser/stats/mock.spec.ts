import { test, expect, fixTheDate, screenshot } from '../fixtures';
import type { Page } from '@playwright/test';

// The stats page on the mock data build (/mock, no YNAB login). It lives in its own folder so it runs with the
// mock build, next to mock.spec.ts. Screenshots are taken on the fixed day in fixtures.ts.

function onlyLocalRequests(page: Page) {
  const outside: string[] = [];
  page.on('request', request => {
    const { hostname } = new URL(request.url());
    if (hostname !== 'localhost' && !request.url().startsWith('data:')) outside.push(request.url());
  });
  return outside;
}

async function openStats(page: Page, phone = false) {
  if (phone) await page.setViewportSize({ width: 390, height: 844 });
  await fixTheDate(page);
  await page.goto('/mock');
  await expect(page).toHaveURL(/\/app$/, { timeout: 15_000 });
  await expect(page.getByText('Net Change', { exact: true })).toBeVisible({ timeout: 15_000 });
  const nav = page.locator('nav');
  if (phone) await nav.locator('.nav-top').click();
  await nav.getByText('Stats', { exact: true }).click();
  await expect(page).toHaveURL(/\/app\/stats/);
  await expect(page.getByText('Loading YNAB Data...')).toBeHidden({ timeout: 15_000 });
}

async function openTab(page: Page, view: string) {
  await page.getByTestId(`stats-tab-${view}`).click();
  await expect(page).toHaveURL(new RegExp(`/app/stats/${view}$`));
  await expect(page.getByTestId(`stats-${view}`)).toBeVisible({ timeout: 15_000 });
}

const VIEWS = ['savings', 'breakdown', 'spending', 'review', 'runway', 'income', 'real', 'debt'];

test('every stats tab works on mock data', async ({ page }) => {
  const outside = onlyLocalRequests(page);
  await openStats(page);
  await expect(page.locator('nav').getByText('Stats', { exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );

  await openTab(page, 'savings');
  await expect(page.getByTestId('savings-last12')).toContainText('%');
  await screenshot(page, 'stats-savings');

  await openTab(page, 'breakdown');
  await expect(page.getByTestId('breakdown-totals')).toContainText('Property');
  await screenshot(page, 'stats-breakdown');

  await openTab(page, 'spending');
  await expect(page.getByTestId('creeping').first()).toBeVisible();
  await expect(page.getByTestId('spending-trends')).toContainText('Groceries');
  await screenshot(page, 'stats-spending');

  await openTab(page, 'review');
  await expect(page.getByTestId('review-card')).toContainText('2026 so far, through November');
  await screenshot(page, 'stats-review');

  await openTab(page, 'runway');
  await expect(page.getByTestId('runway-months')).toContainText('months');
  await screenshot(page, 'stats-runway');

  await openTab(page, 'income');
  await expect(page.getByTestId('income-stability-label')).not.toContainText('Not enough history', {
    timeout: 15_000,
  });
  await screenshot(page, 'stats-income');

  await openTab(page, 'real');
  await expect(page.getByTestId('real-growth')).toContainText('%');
  await expect(page.getByTestId('cpi-source')).toContainText('made up for mock data');
  await screenshot(page, 'stats-real');

  await openTab(page, 'debt');
  await expect(page.getByTestId('plan-avalanche')).toContainText('Debt-free');
  await expect(page.getByTestId('plan-snowball')).toContainText('Debt-free');
  await screenshot(page, 'stats-debt');

  expect(outside, 'requests outside the app').toEqual([]);
});

test('stats tabs fit a phone', async ({ page }) => {
  await openStats(page, true);
  for (const view of VIEWS) {
    await openTab(page, view);
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth), {
        message: `${view} scrolls sideways`,
      })
      .toBeLessThanOrEqual(390);
    await screenshot(page, `stats-${view}-phone`);
  }
});

test('changing an account group changes the breakdown', async ({ page }) => {
  await openStats(page);
  await openTab(page, 'breakdown');
  const totals = page.getByTestId('breakdown-totals');
  await expect(totals).not.toContainText(/Property\s*\$0/);
  await page.getByRole('combobox', { name: 'Group for Home' }).selectOption('exclude');
  await expect(totals).toContainText(/Property\s*\$0/);
});

test('a bigger extra payment pays debt off sooner', async ({ page }) => {
  await openStats(page);
  await openTab(page, 'debt');
  const avalanche = page.getByTestId('plan-avalanche');
  const before = await avalanche.innerText();
  await page.getByTestId('extra-payment').fill('3000');
  await page.getByTestId('extra-payment').press('Enter');
  await page.getByTestId('extra-payment').blur();
  await expect.poll(() => avalanche.innerText()).not.toBe(before);
});

test('year in review can hide dollar amounts', async ({ page }) => {
  await openStats(page);
  await openTab(page, 'review');
  const card = page.getByTestId('review-card');
  await expect(card).toContainText('$');
  await page.getByTestId('hide-amounts').check();
  await expect(page.getByTestId('review-change')).not.toContainText('$');
  await screenshot(page, 'stats-review-hidden');
});

test('the starter plan has stats too', async ({ page }) => {
  await openStats(page);
  const nav = page.locator('nav');
  await nav.getByText('Budgets', { exact: true }).click();
  // The plan list's row comes first in the page. Once the plan is picked its name also shows in the menu's title
  // and on the page, so an unscoped getByText can match three elements if the click is retried.
  await page.getByText('Sample Starter Plan', { exact: true }).first().click();
  await page.getByText('Go!').click();
  await nav.getByText('Stats', { exact: true }).click();
  await openTab(page, 'debt');
  await expect(page.getByTestId('debt-sample-student-loan')).toBeVisible({ timeout: 15_000 });
  await screenshot(page, 'stats-starter-debt');
});
