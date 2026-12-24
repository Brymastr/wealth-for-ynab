import { test, expect, fixTheDate, screenshot } from './fixtures';
import type { Page } from '@playwright/test';

// The mock data build: /mock opens the app on made-up sample plans with no YNAB login.

// Fails the test if the page reaches anything but this app's own server (YNAB, the API, anywhere else).
function onlyLocalRequests(page: Page) {
  const outside: string[] = [];
  page.on('request', request => {
    const { hostname } = new URL(request.url());
    if (hostname !== 'localhost' && !request.url().startsWith('data:')) outside.push(request.url());
  });
  return outside;
}

async function openMock(page: Page) {
  await fixTheDate(page);
  await page.goto('/mock');
  await expect(page).toHaveURL(/\/app$/, { timeout: 15_000 });
  await netWorthLoaded(page);
}

// The stat cards show once the plan's net worth has loaded (the Date Range label is hidden on phones).
async function netWorthLoaded(page: Page) {
  await expect(page.getByText('Net Change', { exact: true })).toBeVisible({ timeout: 15_000 });
}

const summary = (page: Page) => page.locator('main section').first();

test('mock page opens net worth on a sample plan with no login', async ({ page }) => {
  const outside = onlyLocalRequests(page);
  await openMock(page);

  const nav = page.locator('nav');
  await expect(nav.getByText('Sample Household Plan')).toBeVisible();
  await expect(nav.getByTestId('mock-badge')).toHaveText('Mock data');
  await screenshot(page, 'mock-net-worth');
  expect(outside, 'requests outside the app').toEqual([]);
});

test('mock data is the same every time', async ({ page }) => {
  await openMock(page);
  const first = await summary(page).innerText();

  await page.goto('/mock');
  await expect(page).toHaveURL(/\/app$/, { timeout: 15_000 });
  await netWorthLoaded(page);
  await expect.poll(() => summary(page).innerText()).toBe(first);
});

test('income page works on mock data', async ({ page }) => {
  const outside = onlyLocalRequests(page);
  await openMock(page);
  await page.locator('nav').getByText('Income', { exact: true }).click();
  await expect(page).toHaveURL(/\/app\/income$/);
  await expect(page.getByText('Loading YNAB Data...')).toBeHidden({ timeout: 15_000 });
  await expect(page.getByText("Couldn't load income")).toHaveCount(0);
  await expect(page.getByText('Employer Inc.').first()).toBeVisible();
  await screenshot(page, 'mock-income');
  expect(outside, 'requests outside the app').toEqual([]);
});

test('the second sample plan can be picked from Budgets', async ({ page }) => {
  await openMock(page);
  const household = await summary(page).innerText();
  const nav = page.locator('nav');
  await nav.getByText('Budgets', { exact: true }).click();
  await screenshot(page, 'mock-budgets');
  await page.getByText('Sample Starter Plan').click();
  await page.getByText('Go!').click();
  await expect(nav.getByText('Sample Starter Plan', { exact: true }).first()).toBeVisible();
  await netWorthLoaded(page);
  await expect.poll(() => summary(page).innerText(), { timeout: 15_000 }).not.toBe(household);
  await screenshot(page, 'mock-starter-plan');
});

test('mock data on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openMock(page);
  await screenshot(page, 'mock-phone');
});

test('turning dummy data off in a mock session signs out', async ({ page }) => {
  await openMock(page);
  const nav = page.locator('nav');
  await nav.getByText('Settings', { exact: true }).click();
  await nav.getByText('dummy data', { exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  const session = await page.evaluate(
    () => JSON.parse(localStorage.getItem('wealthforynab') ?? '{}').session,
  );
  expect(session?.token ?? null).toBeNull();
});
