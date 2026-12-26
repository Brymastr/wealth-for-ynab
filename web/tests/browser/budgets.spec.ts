import { test, expect, useDummyBackend, screenshot } from './fixtures';
import type { Page } from '@playwright/test';

// The Budgets page (budget selection) with more plans than fit on one screen, like a real YNAB account with
// archived plans. The plans are put straight into the dummy backend's saved state, so the app shows them
// without loading anything.
const names = [
  'x (archived)',
  'The Plan',
  'test',
  'Brycen (archived)',
  'Super Budget (archived)',
  "Cristionna's Budget",
  'Old Plan (archived)',
  'Another Plan',
];

async function openBudgets(page: Page) {
  await useDummyBackend(page);
  await page.addInitScript(names => {
    const state = JSON.parse(localStorage.getItem('wealthforynab') ?? '{}');
    if (state.dummy) return;
    state.dummy = {
      selectedBudgetId: null,
      budgets: names.map((name, i) => ({
        id: `plan-${i}`,
        name,
        firstMonth: '2020-01-31',
        lastMonth: '2026-12-31',
        lastModified: new Date(Date.UTC(2026, 11, 14 - i)).toISOString(),
        monthlyNetWorth: [],
        forecast: [],
      })),
    };
    localStorage.setItem('wealthforynab', JSON.stringify(state));
  }, names);
  // With no plan picked, the app opens straight on Budgets
  await page.goto('/app');
  await expect(page.getByText('Select a budget to analyze')).toBeVisible();
  await expect(page.getByText(names[0], { exact: true })).toBeVisible();
}

// The last plan in the list (sorted newest first)
const lastPlan = (page: Page) => page.locator('nav').getByText('Another Plan', { exact: true });

async function scrollTheList(page: Page, width: number, height: number) {
  await page.mouse.move(width / 2, height - 100);
  for (let i = 0; i < 10; i++) await page.mouse.wheel(0, 400);
}

const sizes = [
  { name: 'phone-360', width: 360, height: 740 },
  { name: 'phone-412', width: 412, height: 860 },
  { name: 'desktop', width: 1280, height: 800 },
];

for (const { name, width, height } of sizes) {
  test(`budget list scrolls to the last plan (${name})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openBudgets(page);
    await screenshot(page, `budgets-${name}-top`, { fullPage: false });

    await scrollTheList(page, width, height);
    await expect
      .poll(
        async () => {
          const box = await lastPlan(page).boundingBox();
          return box === null ? Infinity : box.y + box.height;
        },
        { timeout: 5_000 },
      )
      .toBeLessThanOrEqual(height);
    await screenshot(page, `budgets-${name}-scrolled`, { fullPage: false });

    // and it can be picked
    await lastPlan(page).click();
    await expect
      .poll(() =>
        page.evaluate(
          () => JSON.parse(localStorage.getItem('wealthforynab') ?? '{}').dummy?.selectedBudgetId,
        ),
      )
      .toBe(`plan-${names.length - 1}`);
    // and Go is still on screen to open it, without scrolling back up
    await expect(page.getByTestId('budgets-go').filter({ visible: true })).toBeInViewport();
    await screenshot(page, `budgets-${name}-picked`, { fullPage: false, settle: false });
  });
}

for (const width of [360, 412]) {
  test(`budgets heading and loading fit a ${width}px wide phone`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openBudgets(page);

    // Refresh the list, and look while it is still loading
    await page.locator('#reload-budgets-small').click();
    await expect(page.locator('#reload-budgets-small')).toHaveClass(/rotate/);
    await screenshot(page, `budgets-loading-${width}`, { fullPage: false, settle: false });

    const nav = page.locator('nav');
    const overflow = await nav.evaluate(el => el.scrollWidth - el.clientWidth);
    expect(overflow, 'sideways overflow in the nav').toBeLessThanOrEqual(0);

    const reload = await page.locator('#reload-budgets-small').boundingBox();
    expect((reload?.x ?? 0) + (reload?.width ?? 0), 'reload icon right edge').toBeLessThanOrEqual(width);

    // The heading row stays one heading tall: the loading label doesn't push it wider or taller
    const heading = await nav.getByText('Select a budget to analyze').boundingBox();
    const firstPlan = await nav.getByText(names[0], { exact: true }).boundingBox();
    expect((firstPlan?.y ?? 0) - (heading?.y ?? 0), 'gap from heading to first plan').toBeLessThan(80);
  });
}
