import { test, expect, openHorizon, screenshot } from './fixtures';
import type { Page } from '@playwright/test';

// Horizon's timeline on Net worth (components/Horizon/RangeBar.vue and Timeline.vue). The Sample Household Plan has
// sixty months, Jan 2022 to Dec 2026. Screenshots are named horizon-timeline-*.

const length = (page: Page) => page.getByTestId('range-length');
const preset = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Quick date ranges' }).getByRole('button', { name, exact: true });

test('presets set the range and keep it in the address', async ({ page }) => {
  await openHorizon(page);
  await expect(length(page)).toHaveText('60 months');
  await expect(preset(page, 'All')).toHaveAttribute('aria-pressed', 'true');
  await screenshot(page, 'horizon-timeline');

  await preset(page, '1Y').click();
  await expect(length(page)).toHaveText('13 months');
  await expect(page).toHaveURL(/\/app\?from=2025-12&to=2026-12$/);
  await screenshot(page, 'horizon-timeline-1y');

  // a refresh keeps it
  await page.reload();
  await expect(length(page)).toHaveText('13 months', { timeout: 15_000 });
  await expect(preset(page, '1Y')).toHaveAttribute('aria-pressed', 'true');

  // the whole plan clears the address
  await preset(page, 'All').click();
  await expect(length(page)).toHaveText('60 months');
  await expect(page).toHaveURL(/\/app$/);
});

test('a link with a range opens on its months', async ({ page }) => {
  await openHorizon(page);
  await page.goto('/app?from=2024-01&to=2025-12');
  await expect(length(page)).toHaveText('24 months', { timeout: 15_000 });
  await expect(page.getByTestId('range-bar')).toContainText('Jan 2024 – Dec 2025');
  for (const name of ['1Y', '3Y', '5Y', 'All'])
    await expect(preset(page, name)).toHaveAttribute('aria-pressed', 'false');
});

test('the handles drag and move with the keyboard', async ({ page }) => {
  await openHorizon(page);
  const start = page.getByTestId('timeline-start');
  const strip = await page.getByTestId('timeline').boundingBox();
  const handle = await start.boundingBox();

  // drag the start handle to Jul 2024, month 30 of 59 (the strip keeps 10px clear at each end)
  const month30 = strip!.x + 10 + (30 / 59) * (strip!.width - 20);
  await page.mouse.move(handle!.x + handle!.width / 2, handle!.y + handle!.height / 2);
  await page.mouse.down();
  await page.mouse.move(month30, strip!.y + strip!.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(length(page)).toHaveText('30 months');

  // a month later with the arrow key, a year with Page Up, then back to the start with Home
  await start.press('ArrowRight');
  await expect(length(page)).toHaveText('29 months');
  await start.press('PageUp');
  await expect(length(page)).toHaveText('17 months');
  await expect(start).toHaveAttribute('aria-valuetext', 'Aug 2025');
  await screenshot(page, 'horizon-timeline-dragged');
  await start.press('Home');
  await expect(length(page)).toHaveText('60 months');

  // the end handle stops three months after the start
  const end = page.getByTestId('timeline-end');
  await start.press('End');
  await expect(length(page)).toHaveText('4 months');
  await end.press('Home');
  await expect(length(page)).toHaveText('4 months');
});

test('dragging inside the window slides the whole range', async ({ page }) => {
  await openHorizon(page);
  await preset(page, '1Y').click();
  await expect(length(page)).toHaveText('13 months');
  const strip = await page.getByTestId('timeline').boundingBox();
  const end = await page.getByTestId('timeline-end').boundingBox();
  const startBox = await page.getByTestId('timeline-start').boundingBox();
  const middle = (startBox!.x + end!.x) / 2 + end!.width / 2;
  await page.mouse.move(middle, strip!.y + strip!.height / 2);
  await page.mouse.down();
  await page.mouse.move(middle - strip!.width / 4, strip!.y + strip!.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(length(page)).toHaveText('13 months');
  await expect(page.getByTestId('timeline-end')).not.toHaveAttribute('aria-valuetext', 'Dec 2026');
});

test('presets longer than a short plan are switched off', async ({ page }) => {
  await openHorizon(page);
  await page.getByTestId('plan-button').click();
  await page
    .getByRole('dialog', { name: 'Plans' })
    .getByRole('option', { name: /Sample New Plan/ })
    .click();
  await expect(length(page)).toHaveText('8 months', { timeout: 15_000 });
  for (const name of ['1Y', '3Y', '5Y']) await expect(preset(page, name)).toBeDisabled();
  await expect(preset(page, 'All')).toHaveAttribute('aria-pressed', 'true');
  await screenshot(page, 'horizon-timeline-short-plan');
});

test('on a phone the range opens in a sheet', async ({ page }) => {
  await openHorizon(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const pill = page.getByTestId('range-pill');
  await expect(pill).toContainText('Jan 2022 – Dec 2026');
  await screenshot(page, 'horizon-timeline-phone', { fullPage: false });

  await pill.click();
  const sheet = page.getByRole('dialog', { name: 'Date range' });
  await expect(sheet).toBeVisible();
  await sheet.getByRole('button', { name: '3Y', exact: true }).click();
  await expect(sheet.getByTestId('range-length')).toHaveText('37 months');
  await screenshot(page, 'horizon-timeline-phone-sheet', { fullPage: false });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, 'sideways scroll on a phone').toBeLessThanOrEqual(0);

  await sheet.getByRole('button', { name: 'Done' }).click();
  await expect(sheet).toBeHidden();
  await expect(pill).toContainText('Dec 2023 – Dec 2026');
});
