import { test, fixTheDate } from './fixtures';
import { writeFileSync } from 'fs';

test('debug starter screenshots', async ({ page }) => {
  await fixTheDate(page);
  await page.goto('/mock');
  await page.waitForURL(/\/app$/);
  await page.getByText('Net Change', { exact: true }).waitFor({ timeout: 15000 });
  await page.locator('nav').getByText('Budgets', { exact: true }).click();
  await page.getByText('Sample Starter Plan').click();
  await page.getByText('Go!').click();
  await page.getByText('Net Change', { exact: true }).waitFor({ timeout: 15000 });
  await page.locator('nav').getByText('Forecast', { exact: true }).first().click();
  await page.getByText('Cash today').waitFor({ timeout: 15000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: '/tmp/dbg-viewport.png' });
  await page.screenshot({ path: '/tmp/dbg-full.png', fullPage: true });
  const url = await page.evaluate(() => (document.getElementById('cash-flow-balance-graph') as HTMLCanvasElement).toDataURL());
  writeFileSync('/tmp/dbg-canvas.png', Buffer.from(url.split(',')[1], 'base64'));
  const overlays = await page.evaluate(() =>
    [...document.querySelectorAll('body *')]
      .filter(el => {
        const s = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return (s.position === 'fixed' || s.position === 'absolute') && r.width > 300 && r.height > 300;
      })
      .map(el => `${el.tagName}.${el.className} ${JSON.stringify(el.getBoundingClientRect())} op=${getComputedStyle(el).opacity} bf=${getComputedStyle(el).backdropFilter} z=${getComputedStyle(el).zIndex}`),
  );
  writeFileSync('/tmp/dbg-overlays.txt', overlays.join('\n'));
});
