import { test, expect, fixTheDate, screenshot } from '../fixtures';
import type { Page } from '@playwright/test';

// The Ask page on the mock data build: suggested questions get made-up sample answers, and nothing leaves the
// browser (no Claude call, no API).

function onlyLocalRequests(page: Page) {
  const outside: string[] = [];
  page.on('request', request => {
    const { hostname } = new URL(request.url());
    if (hostname !== 'localhost' && !request.url().startsWith('data:')) outside.push(request.url());
  });
  return outside;
}

async function openAsk(page: Page) {
  await fixTheDate(page);
  await page.goto('/mock');
  await expect(page).toHaveURL(/\/app$/, { timeout: 15_000 });
  await expect(page.getByText('Net Change', { exact: true })).toBeVisible({ timeout: 15_000 });
  await page.locator('nav').getByText('Ask', { exact: true }).first().click();
  await expect(page).toHaveURL(/\/app\/ask$/);
  await expect(page.getByTestId('ask-suggestions')).toBeVisible();
}

test('ask page answers a suggested question on the sample plan', async ({ page }) => {
  const outside = onlyLocalRequests(page);
  await openAsk(page);
  await expect(page.getByTestId('ask-sample-badge')).toHaveText('Sample answers');
  await screenshot(page, 'mock-ask-empty');

  await page.getByTestId('ask-suggestion').first().click();
  const turn = page.getByTestId('ask-turn');
  await expect(turn.getByTestId('ask-turn-question')).toHaveText('What did I spend on takeout this fall?');
  await expect(turn.getByTestId('ask-turn-answer')).toContainText('September 1 to November 30, 2026', {
    timeout: 5_000,
  });
  await expect(page.getByTestId('ask-suggestions')).toHaveCount(0);

  await turn.getByTestId('ask-turn-steps').locator('summary').click();
  await expect(turn.getByTestId('ask-turn-steps')).toContainText(
    'Totals of dining, 2026-09-01 to 2026-11-30',
  );
  await screenshot(page, 'mock-ask-answer');
  expect(outside, 'requests outside the app').toEqual([]);
});

test('ask page keeps a conversation and starts over', async ({ page }) => {
  await openAsk(page);
  const input = page.getByTestId('ask-input');
  await expect(page.getByTestId('ask-send')).toBeDisabled();

  await input.fill('What were my five biggest purchases last month?');
  await input.press('Enter');
  await expect(page.getByTestId('ask-turn-answer').first()).toContainText('November 2026');
  await expect(input).toHaveValue('');

  await input.fill('Can I afford a boat?');
  await page.getByTestId('ask-send').click();
  await expect(page.getByTestId('ask-turn')).toHaveCount(2);
  await expect(page.getByTestId('ask-turn-answer').nth(1)).toContainText(
    'only answer the suggested questions',
  );

  await page.getByTestId('ask-start-over').click();
  await expect(page.getByTestId('ask-turn')).toHaveCount(0);
  await expect(page.getByTestId('ask-suggestions')).toBeVisible();
});

test('ask page fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await fixTheDate(page);
  await page.goto('/mock');
  await expect(page).toHaveURL(/\/app$/, { timeout: 15_000 });
  const nav = page.locator('nav');
  // on phones Ask sits in the top row beside Logout
  const ask = nav.locator('.nav-top').getByText('Ask', { exact: true });
  await ask.click();
  await expect(page).toHaveURL(/\/app\/ask$/);
  const logout = await nav.locator('.nav-top').getByText('Logout', { exact: true }).boundingBox();
  expect((logout?.x ?? 0) + (logout?.width ?? 0)).toBeLessThanOrEqual(360);

  await page.getByTestId('ask-suggestion').nth(1).click();
  await expect(page.getByTestId('ask-turn-answer')).toContainText('Dining out');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, 'sideways scroll on a phone').toBeLessThanOrEqual(0);
  await screenshot(page, 'mock-ask-phone');
});
