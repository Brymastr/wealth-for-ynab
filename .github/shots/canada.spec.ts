import { test } from '@playwright/test';
import * as fs from 'node:fs';

// Throwaway: landing page screenshots for the Canada flag PR.
const ref = process.env.SHOT_REF ?? 'x';
fs.mkdirSync('shots', { recursive: true });

for (const size of [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'phone', width: 390, height: 844 },
]) {
  test(`landing ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto('/');
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `shots/${ref}-landing-${size.name}.png` });
  });
}
