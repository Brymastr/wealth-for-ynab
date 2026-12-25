import { test, fixTheDate } from './fixtures';
import type { Page } from '@playwright/test';
import { writeFileSync } from 'fs';

const out: string[] = [];
async function state(page: Page, label: string) {
  const info = await page.evaluate(() =>
    [...document.querySelectorAll('canvas')].map(c => {
      const ctx = c.getContext('2d');
      let painted = 0;
      if (ctx && c.width > 0 && c.height > 0) {
        const d = ctx.getImageData(0, 0, c.width, c.height).data;
        for (let i = 3; i < d.length; i += 4) if (d[i] > 0) painted++;
      }
      return { id: c.id, w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight, painted };
    }),
  );
  out.push(`${label}: ${JSON.stringify(info)}`);
}

for (const plan of ['Sample Starter Plan', 'Sample New Plan']) {
  test(`debug ${plan}`, async ({ page }) => {
    page.on('console', m => out.push(`[${plan}] console.${m.type()}: ${m.text()}`));
    page.on('pageerror', e => out.push(`[${plan}] pageerror: ${e.message}`));
    await fixTheDate(page);
    await page.goto('/mock');
    await page.waitForURL(/\/app$/);
    await page.getByText('Net Change', { exact: true }).waitFor({ timeout: 15000 });
    if (true) {
      await page.locator('nav').getByText('Budgets', { exact: true }).click();
      await page.getByText(plan).click();
      await page.getByText('Go!').click();
      await page.getByText('Net Change', { exact: true }).waitFor({ timeout: 15000 });
    }
    await state(page, `${plan} net worth`);
    await page.locator('nav').getByText('Forecast', { exact: true }).first().click();
    await page.getByText('Cash today').waitFor({ timeout: 15000 });
    for (const ms of [300, 700, 1000, 1500, 3000, 6000]) {
      await page.waitForTimeout(ms);
      await state(page, `${plan} forecast +${ms}ms`);
    }
    await page.locator('nav').getByText('Income', { exact: true }).first().click();
    await page.getByText('Employer Inc.').first().waitFor({ timeout: 15000 });
    for (const ms of [300, 1500, 3000]) {
      await page.waitForTimeout(ms);
      await state(page, `${plan} income +${ms}ms`);
    }
    writeFileSync(`/tmp/debug-${plan.replace(/ /g, '-')}.txt`, out.join('\n'));
  });
}
