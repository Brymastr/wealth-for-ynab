import { test, expect, fixTheDate, screenshot } from '../fixtures';
import type { Page } from '@playwright/test';

// The tax estimate on the mock data build (/mock, no YNAB login), in both looks. It lives in its own folder so
// it runs with the mock build, next to mock.spec.ts. Screenshots are taken on the fixed day in fixtures.ts
// (December 15, 2026), so the year shown is 2026.

const phone = { width: 390, height: 844 };

function onlyLocalRequests(page: Page) {
  const outside: string[] = [];
  page.on('request', request => {
    const { hostname } = new URL(request.url());
    if (hostname !== 'localhost' && !request.url().startsWith('data:')) outside.push(request.url());
  });
  return outside;
}

async function openMock(page: Page, { horizon = false, onPhone = false } = {}) {
  if (onPhone) await page.setViewportSize(phone);
  await fixTheDate(page);
  await page.goto(horizon ? '/mock?ui=new' : '/mock');
  await expect(page).toHaveURL(/\/app$/, { timeout: 15_000 });
  if (horizon) await expect(page.getByTestId('range-bar')).toBeVisible({ timeout: 15_000 });
  else await expect(page.getByText('Net Change', { exact: true })).toBeVisible({ timeout: 15_000 });
}

// the current look's menu, opened on a phone first
async function openTax(page: Page) {
  await page.locator('nav').getByText('Tax', { exact: true }).click();
  await waitForEstimate(page);
}

async function waitForEstimate(page: Page) {
  await expect(page).toHaveURL(/\/app\/tax$/);
  await expect(page.getByTestId('tax-kpi-total')).toContainText('$', { timeout: 15_000 });
}

// a full-page screenshot taken while scrolled down draws the fixed menu partway down the page
async function shoot(page: Page, name: string) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await screenshot(page, name);
}

const money = (text: string) => Number(text.replace(/[^0-9.]/g, ''));

test('the tax estimate starts from YNAB and the sample settings', async ({ page }) => {
  const outside = onlyLocalRequests(page);
  await openMock(page);
  await openTax(page);

  await expect(page.getByTestId('tax-year-2026')).toHaveAttribute('aria-pressed', 'true');
  // the sample's optimizer is set to BC, and its 2026 income is a guess from take-home pay
  await expect(page.getByTestId('tax-province')).toHaveValue('BC');
  await expect(page.getByTestId('tax-inputs')).toContainText('From the savings optimizer');
  await expect(page.getByTestId('tax-inputs')).toContainText('A guess from');
  await expect(page.getByTestId('tax-breakdown')).toContainText('British Columbia, on 2026 rates');
  await expect(page.getByTestId('tax-breakdown')).not.toContainText('Ontario surtax');
  expect(money((await page.getByTestId('tax-total').textContent()) ?? '')).toBeGreaterThan(0);
  await shoot(page, 'mock-tax');
  expect(outside, 'requests outside the app').toEqual([]);
});

test('typed-in figures change the estimate, and clearing one goes back', async ({ page }) => {
  await openMock(page);
  await openTax(page);

  await page.getByTestId('tax-employment').fill('100000');
  await page.getByTestId('tax-employment').press('Tab');
  await expect(page.getByTestId('tax-inputs')).toContainText('You entered this');
  for (const field of ['tax-rrsp', 'tax-fhsa']) {
    await page.getByTestId(field).fill('0');
    await page.getByTestId(field).press('Tab');
  }
  await page.getByTestId('tax-province').selectOption('ON');

  // $100,000 of employment income in Ontario with no RRSP or FHSA leaves $98,873 after the enhanced CPP
  // deduction (worked out by hand in taxEstimate.test.ts), plus half of the sample's 2026 capital gain
  const gainText = (await page.getByTestId('tax-gains').textContent()) ?? '';
  const gain = /[-−]/.test(gainText) ? 0 : money(gainText);
  const taxable = money((await page.getByTestId('tax-taxable-income').textContent()) ?? '');
  expect(Math.abs(taxable - (98873 + gain / 2))).toBeLessThanOrEqual(1);
  await expect(page.getByTestId('tax-breakdown')).toContainText('Ontario surtax');
  await expect(page.getByTestId('tax-breakdown')).toContainText('Ontario Health Premium');

  // tax already taken off turns the last card into a refund or balance owing
  await page.getByTestId('tax-withheld').fill('22000');
  await page.getByTestId('tax-withheld').press('Tab');
  await expect(page.getByTestId('tax-kpi-balance')).toContainText('Estimated refund');
  await shoot(page, 'mock-tax-ontario');

  await page.getByTestId('tax-employment').fill('');
  await page.getByTestId('tax-employment').press('Tab');
  await expect(page.getByTestId('tax-inputs')).toContainText('A guess from');
});

test('Quebec says it is not covered', async ({ page }) => {
  await openMock(page);
  await openTax(page);
  await page.getByTestId('tax-province').selectOption('QC');
  await expect(page.getByTestId('tax-unsupported')).toContainText("Quebec isn't covered yet");
  await expect(page.getByTestId('tax-kpi-total')).toHaveCount(0);
});

test('the tax estimate on a phone', async ({ page }) => {
  await openMock(page, { onPhone: true });
  const nav = page.locator('nav');
  await nav.locator('.nav-top').click();
  await expect(nav.getByText('Tax', { exact: true })).toBeVisible();
  await screenshot(page, 'mock-tax-phone-nav', { fullPage: false });
  await nav.getByText('Tax', { exact: true }).click();
  await waitForEstimate(page);
  await shoot(page, 'mock-tax-phone');
});

test('the tax estimate in Horizon, from the rail and the More sheet', async ({ page }) => {
  await openMock(page, { horizon: true });
  const rail = page.getByRole('complementary', { name: 'Main menu' });
  await rail.getByRole('link', { name: 'Tax estimate', exact: true }).click();
  await waitForEstimate(page);
  await expect(rail.getByRole('link', { name: 'Tax estimate', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await shoot(page, 'mock-tax-horizon');

  await page.setViewportSize(phone);
  const tabs = page.getByRole('navigation', { name: 'Pages' });
  await tabs.getByRole('button', { name: 'More' }).click();
  const more = page.getByRole('dialog', { name: 'More' });
  await expect(more.getByRole('link', { name: 'Tax estimate' })).toBeVisible();
  await screenshot(page, 'mock-tax-horizon-phone-more', { fullPage: false });
  await more.getByRole('link', { name: 'Tax estimate' }).click();
  await waitForEstimate(page);
  await shoot(page, 'mock-tax-horizon-phone');
});
