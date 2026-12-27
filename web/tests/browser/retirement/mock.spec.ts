import { test, expect, fixTheDate, screenshot } from '../fixtures';
import type { Page } from '@playwright/test';

// The retirement planner on the mock data build (/mock, no YNAB login). It lives in its own folder so it runs
// with the mock build, next to mock.spec.ts. Screenshots are taken on the fixed day in fixtures.ts.

function onlyLocalRequests(page: Page) {
  const outside: string[] = [];
  page.on('request', request => {
    const { hostname } = new URL(request.url());
    if (hostname !== 'localhost' && !request.url().startsWith('data:')) outside.push(request.url());
  });
  return outside;
}

async function openPlanner(page: Page, phone = false) {
  if (phone) await page.setViewportSize({ width: 390, height: 844 });
  await fixTheDate(page);
  await page.goto('/mock');
  await expect(page).toHaveURL(/\/app$/, { timeout: 15_000 });
  await expect(page.getByText('Net Change', { exact: true })).toBeVisible({ timeout: 15_000 });
  const nav = page.locator('nav');
  if (phone) {
    await nav.locator('.nav-top').click();
    await expect(nav.getByText('Retire', { exact: true })).toBeVisible();
    await screenshot(page, 'mock-retirement-phone-nav', { fullPage: false });
  }
  await nav.getByText(phone ? 'Retire' : 'Retirement', { exact: true }).click();
  await expect(page).toHaveURL(/\/app\/retirement$/);
  await expect(page.getByTestId('retirement-success')).toContainText('%', { timeout: 15_000 });
}

// a full-page screenshot taken while scrolled down draws the fixed menu partway down the page
async function shoot(page: Page, name: string) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await screenshot(page, name);
}

const compareRows = (page: Page) => page.getByTestId('retirement-compare').locator('tbody tr');

test('the planner shows the plan and its sample scenarios', async ({ page }) => {
  const outside = onlyLocalRequests(page);
  await openPlanner(page);
  await expect(page.locator('nav').getByText('Retirement', { exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.getByTestId('retirement-earliest')).toContainText(/\d\d|Past 80/);
  await expect(compareRows(page)).toHaveCount(3);
  await expect(page.getByTestId('retirement-compare')).toContainText('Buy a cottage');
  await expect(page.getByTestId('retirement-inputs')).toContainText('finished months in YNAB');
  await shoot(page, 'mock-retirement');
  expect(outside, 'requests outside the app').toEqual([]);
});

test('adding a scenario adds it to the comparison, and hiding it takes it out', async ({ page }) => {
  await openPlanner(page);
  await page.getByTestId('scenario-add-retireEarly').click();
  await expect(compareRows(page)).toHaveCount(4);
  const row = compareRows(page).filter({ hasText: 'Retire five years earlier' });
  await expect(row).toContainText('at 53');
  await shoot(page, 'mock-retirement-scenario');

  await page.getByRole('button', { name: 'Shown' }).last().click();
  await expect(compareRows(page)).toHaveCount(3);
});

test('a later retirement age raises the chance the money lasts', async ({ page }) => {
  await openPlanner(page);
  const success = page.getByTestId('retirement-success');
  const before = Number((await success.innerText()).match(/(\d+)%/)?.[1]);
  const box = page.getByRole('textbox', { name: 'Retirement age' });
  await box.fill('66');
  await box.press('Enter');
  await expect
    .poll(async () => Number((await success.innerText()).match(/(\d+)%/)?.[1]))
    .toBeGreaterThanOrEqual(before);
  await expect(page.getByTestId('retirement-graph')).toContainText('Retiring at 66');
});

test('a plan with no birth year asks for one first', async ({ page }) => {
  await openPlanner(page);
  const nav = page.locator('nav');
  await nav.getByText('Budgets', { exact: true }).click();
  await page.getByText('Sample New Plan', { exact: true }).first().click();
  await page.getByText('Go!').click();
  await nav.getByText('Retirement', { exact: true }).click();
  await expect(page.getByTestId('retirement-start')).toBeVisible({ timeout: 15_000 });
  await shoot(page, 'mock-retirement-start');
  await page.getByRole('textbox', { name: 'Year you were born' }).fill('1988');
  await page.getByTestId('retirement-start-button').click();
  await expect(page.getByTestId('retirement-success')).toContainText('%');
});

test('the planner fits a phone', async ({ page }) => {
  await openPlanner(page, true);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth), { message: 'scrolls sideways' })
    .toBeLessThanOrEqual(390);
  await shoot(page, 'mock-retirement-phone');
});

test('the planner works in the Horizon look', async ({ page }) => {
  await fixTheDate(page);
  await page.goto('/?ui=new');
  await page.goto('/mock');
  await expect(page).toHaveURL(/\/app$/, { timeout: 15_000 });
  const rail = page.getByRole('complementary', { name: 'Main menu' });
  await rail.getByRole('link', { name: 'Retirement', exact: true }).click();
  await expect(page).toHaveURL(/\/app\/retirement$/);
  await expect(page.getByTestId('retirement-success')).toContainText('%', { timeout: 15_000 });
  await shoot(page, 'mock-retirement-horizon');

  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth), { message: 'scrolls sideways' })
    .toBeLessThanOrEqual(390);
  await shoot(page, 'mock-retirement-horizon-phone');
});
