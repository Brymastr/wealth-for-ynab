import { test, expect, fixTheDate, screenshot } from '../fixtures';
import type { Page } from '@playwright/test';

// Throwaway: the menus before the tax page, to compare with the after screenshots.
const phone = { width: 390, height: 844 };

async function openMock(page: Page, horizon = false) {
  await fixTheDate(page);
  await page.goto(horizon ? '/mock?ui=new' : '/mock');
  await expect(page).toHaveURL(/\/app$/, { timeout: 15_000 });
  if (horizon) await expect(page.getByTestId('range-bar')).toBeVisible({ timeout: 15_000 });
  else await expect(page.getByText('Net Change', { exact: true })).toBeVisible({ timeout: 15_000 });
}

test('menus', async ({ page }) => {
  await openMock(page);
  await screenshot(page, 'nav-desktop', { fullPage: false });
  await page.setViewportSize(phone);
  await page.locator('nav').locator('.nav-top').click();
  await screenshot(page, 'nav-phone', { fullPage: false });
});

test('horizon menus', async ({ page }) => {
  await openMock(page, true);
  await screenshot(page, 'horizon-rail', { fullPage: false });
  await page.setViewportSize(phone);
  const tabs = page.getByRole('navigation', { name: 'Pages' });
  await tabs.getByRole('button', { name: 'More' }).click();
  await expect(page.getByRole('dialog', { name: 'More' })).toBeVisible();
  await screenshot(page, 'horizon-phone-more', { fullPage: false });
});
