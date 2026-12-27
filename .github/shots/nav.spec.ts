import { test, expect, type Page } from '@playwright/test';
import * as fs from 'node:fs';
import { fixTheDate } from './fixtures';

// Throwaway: before and after screenshots of the menus on the mock build, for the Ask removal PR.
test.use({ baseURL: 'http://localhost:4174' });
const ref = process.env.SHOT_REF ?? 'x';
fs.mkdirSync('shots', { recursive: true });
const sizes = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'phone', width: 390, height: 844 },
];

async function openMock(page: Page, ui: 'current' | 'new') {
  await fixTheDate(page);
  await page.goto(`/?ui=${ui}`);
  await page.goto('/mock');
  await expect(page).toHaveURL(/\/app/, { timeout: 15_000 });
  const pick = page.getByRole('option', { name: /Sample Household Plan/ });
  if (await pick.isVisible({ timeout: 4000 }).catch(() => false)) await pick.click();
  await page.waitForTimeout(2000);
}

for (const look of [
  { name: 'current', ui: 'current' as const },
  { name: 'horizon', ui: 'new' as const },
]) {
  for (const size of sizes) {
    test(`nav ${look.name} ${size.name}`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await openMock(page, look.ui);
      await page.screenshot({ path: `shots/${ref}-nav-${look.name}-${size.name}.png` });
      if (size.name === 'phone') {
        if (look.ui === 'new') {
          await page.getByRole('navigation', { name: 'Pages' }).getByText('More', { exact: true }).click();
        } else {
          await page.getByRole('button', { name: 'Menu' }).click();
        }
        await page.waitForTimeout(800);
        await page.screenshot({ path: `shots/${ref}-nav-${look.name}-phone-menu.png` });
      }
    });
  }
}
