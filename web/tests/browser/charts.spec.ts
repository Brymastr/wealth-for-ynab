import { test, expect, openHorizon, screenshot } from './fixtures';
import type { Page } from '@playwright/test';

// Horizon's net worth chart (components/Graphs/NetWorth.vue with horizonLines.ts): the summary follows the pointer,
// goes back to the latest month when it leaves, and six projected months follow the latest one in coral.
// The Sample Household Plan runs Jan 2022 to Dec 2026. Screenshots are named horizon-chart-*.

const month = (page: Page) => page.getByTestId('summary-month');

async function chartBox(page: Page) {
  const box = await page.locator('#monthly-net-worth-graph').boundingBox();
  expect(box, 'net worth chart').not.toBeNull();
  return box!;
}

test('the summary follows the pointer and goes back to the latest month', async ({ page }) => {
  await openHorizon(page);
  await expect(month(page)).toHaveText('Dec 2026');
  const box = await chartBox(page);

  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height / 2);
  await expect(month(page)).not.toHaveText('Dec 2026');
  await expect(month(page)).toHaveText(/20(23|24)/);
  await screenshot(page, 'horizon-chart-hover', { fullPage: false });

  // the pointer leaves the chart
  await page.mouse.move(box.x + box.width / 2, box.y - 80);
  await expect(month(page)).toHaveText('Dec 2026');
});

test('projected months show their likely range', async ({ page }) => {
  await openHorizon(page);
  const box = await chartBox(page);

  await page.mouse.move(box.x + box.width - 14, box.y + box.height / 2);
  await expect(month(page)).toHaveText(/2027$/);
  await expect(page.getByText('Projected month')).toBeVisible();
  await expect(page.getByTestId('summary-range')).toContainText(' and ');
  await screenshot(page, 'horizon-chart-projected', { fullPage: false });
});

test('a range that ends before the latest month has no projection', async ({ page }) => {
  await openHorizon(page);
  await page.getByTestId('timeline-end').press('PageDown');
  await expect(page.getByTestId('range-length')).toHaveText('48 months');
  const box = await chartBox(page);

  await page.mouse.move(box.x + box.width - 14, box.y + box.height / 2);
  await expect(month(page)).toHaveText('Dec 2025');
  await expect(page.getByTestId('summary-range')).toHaveCount(0);
});

test('figures count to a new range and land on its numbers', async ({ page }) => {
  await openHorizon(page);
  const netChange = page.getByTestId('stat-value').first();
  const before = await netChange.textContent();
  await page
    .getByRole('group', { name: 'Quick date ranges' })
    .getByRole('button', { name: '1Y', exact: true })
    .click();
  await expect(netChange).not.toHaveText(before ?? '');
  // after the count the figure holds still
  await page.waitForTimeout(600);
  const settled = await netChange.textContent();
  await page.waitForTimeout(300);
  await expect(netChange).toHaveText(settled ?? '');
  await screenshot(page, 'horizon-chart-1y');
});
