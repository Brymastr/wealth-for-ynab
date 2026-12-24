import { test, expect, type Page } from '@playwright/test';
import { writeFileSync } from 'node:fs';

// Throwaway: before and after screenshots for the restyle PRs. Works on old and new markup.
const state = {
  session: { token: 'browser-check', expiration: Date.now() + 24 * 60 * 60 * 1000 },
  backend: { active: 'dummy', previous: 'none' },
  settings: { brynab: false, dummy: true, debug: false },
};
const DAY = new Date('2026-12-15T12:00:00Z').getTime();
const ref = process.env.SHOT_REF ?? 'ref';

async function open(page: Page, plan: string, phone = false) {
  await page.addInitScript(day => {
    const RealDate = Date;
    const offset = day - RealDate.now();
    class ShiftedDate extends RealDate {
      constructor(...args: unknown[]) {
        super(...((args.length > 0 ? args : [RealDate.now() + offset]) as [number]));
      }
      static now() {
        return RealDate.now() + offset;
      }
    }
    globalThis.Date = ShiftedDate as DateConstructor;
  }, DAY);
  await page.addInitScript(s => {
    if (!localStorage.getItem('wealthforynab')) localStorage.setItem('wealthforynab', JSON.stringify(s));
  }, state);
  await page.goto('/app');
  await page.getByText(plan).first().click();
  await page.getByText('Go!').click();
  await expect(page.getByText('Net Change', { exact: true })).toBeVisible({ timeout: 20_000 });
  // Budgets only shows "Go!" on wide screens, so phones open the plan wide, then narrow the window
  if (phone) await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1500);
}

async function shot(page: Page, name: string, device: string, fullPage = true) {
  await page.waitForTimeout(900);
  const size = page.viewportSize()!;
  if (fullPage) {
    // A full-page screenshot stretches the window as it shoots, and charts sized by the window are caught blank
    // mid-redraw; stretch it first and let them redraw
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    if (height > size.height) {
      await page.setViewportSize({ width: size.width, height });
      await page.waitForTimeout(1500);
    }
  }
  await page.screenshot({ path: `shots/${ref}-${name}-${device}.png` });
  await page.setViewportSize(size);
  await page.waitForTimeout(300);
}

const dateRange = (page: Page) => page.locator('[data-testid=date-range], .bg-blue-400.h-header .h-header').first();

async function navLink(page: Page, phone: boolean, text: string) {
  if (phone) {
    const link = page.locator('nav').getByText(text, { exact: true }).first();
    if (!(await link.isVisible())) {
      await page.locator('nav .nav-top').click();
      await page.waitForTimeout(400);
    }
  }
  await page.locator('nav').getByText(text, { exact: true }).first().click();
  await page.waitForTimeout(700);
}

for (const [device, width, height] of [
  ['desktop', 1280, 800],
  ['phone', 390, 844],
] as const) {
  const phone = device === 'phone';
  test.describe(device, () => {
    test.use({ viewport: phone ? { width: 1280, height: 800 } : { width, height } });

    test(`${device} net worth and date range`, async ({ page }) => {
      await open(page, 'Sample Household Plan', phone);
      await shot(page, 'net-worth', device);
      await dateRange(page).click();
      await page.getByText('1Y', { exact: true }).click();
      await shot(page, 'date-range', device, false);
    });

    test(`${device} budgets and settings`, async ({ page }) => {
      await open(page, 'Sample Household Plan', phone);
      await navLink(page, phone, 'Budgets');
      await shot(page, 'budgets', device, false);
      await navLink(page, phone, 'Budgets');
      await navLink(page, phone, 'Settings');
      await shot(page, 'settings', device, false);
    });

    test(`${device} income`, async ({ page }) => {
      await open(page, 'Sample Household Plan', phone);
      await navLink(page, phone, 'Income');
      await expect(page.getByText('Loading YNAB Data...')).toBeHidden({ timeout: 20_000 });
      const logs: string[] = [];
      page.on('console', m => logs.push(`${m.type()}: ${m.text()}`));
      page.on('pageerror', e => logs.push(`pageerror: ${e.message}`));
      await page.waitForTimeout(1500);
      await shot(page, 'income', device);
      writeFileSync(`shots/${ref}-income-${device}-console.txt`, logs.join('\n') + '\n');
    });

    test(`${device} short plan 1Y`, async ({ page }) => {
      await open(page, 'Sample Household Plan', phone);
      if (phone) await page.setViewportSize({ width: 1280, height: 800 });
      await navLink(page, false, 'Budgets');
      const plan = page.getByText('Sample New Plan');
      test.skip((await plan.count()) === 0, 'no short sample plan in this version');
      if (phone) await page.setViewportSize({ width: 1280, height: 800 });
      await plan.click();
      await page.getByText('Go!').click();
      if (phone) await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(3500);
      await dateRange(page).click();
      const oneYear = page.getByText('1Y', { exact: true });
      if (await oneYear.isEnabled()) await oneYear.click();
      else await page.getByText('All Time', { exact: true }).click();
      await shot(page, 'short-plan-1y', device, false);
    });
  });
}
