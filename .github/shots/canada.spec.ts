import { test } from '@playwright/test';
import * as fs from 'node:fs';
import { openHorizon, openNetWorth } from './fixtures';

// Throwaway: screenshots for the Canada / logo PR, in both looks.
const ref = process.env.SHOT_REF ?? 'x';
fs.mkdirSync('shots', { recursive: true });
const sizes = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'phone', width: 390, height: 844 },
];

for (const look of [
  { name: 'current', ui: 'current' },
  { name: 'horizon', ui: 'new' },
]) {
  for (const size of sizes) {
    test(`landing ${look.name} ${size.name}`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.goto(`/?ui=${look.ui}`);
      await page.waitForTimeout(1200);
      await page.screenshot({ path: `shots/${ref}-landing-${look.name}-${size.name}.png` });
    });
  }
}

for (const size of sizes) {
  test(`app horizon ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await openHorizon(page);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `shots/${ref}-app-horizon-${size.name}.png` });
  });
}

test('app current desktop', async ({ page }) => {
  await openNetWorth(page);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `shots/${ref}-app-current-desktop.png` });
});
