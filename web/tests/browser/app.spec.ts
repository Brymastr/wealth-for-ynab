import { test, expect, openNetWorth, screenshot, useDummyBackend } from './fixtures';

test('landing page loads', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#app')).not.toBeEmpty();
  await page.waitForTimeout(800); // let the sample chart finish its first animation
  await screenshot(page, 'landing');
});

test('landing page fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('#app')).not.toBeEmpty();
  await page.waitForTimeout(800);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await screenshot(page, 'landing-phone');
  expect(overflow, 'sideways scroll on a phone').toBeLessThanOrEqual(0);
});

test('the app sends you to the landing page without a session', async ({ page }) => {
  await page.goto('/app');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('#app')).not.toBeEmpty();
});

test('net worth page loads', async ({ page }) => {
  await openNetWorth(page);
  await screenshot(page, 'net-worth');
});

test('clicking the date range opens and closes the slider', async ({ page }) => {
  await openNetWorth(page);
  const threeMonths = page.getByText('3M', { exact: true });
  await expect(threeMonths).toBeHidden();

  await page.getByText('Date Range:').click();
  await expect(threeMonths).toBeVisible();
  await expect(page.locator('#left-slider-item')).toBeVisible();
  await screenshot(page, 'date-range-open');

  await page.getByText('Date Range:').click();
  await expect(threeMonths).toBeHidden();
});

test('nav items show their underline on hover', async ({ page }) => {
  await openNetWorth(page);
  // Income isn't the selected page, so its underline only shows on hover
  const income = page.locator('nav').getByText('Income', { exact: true });
  const underline = income.locator('xpath=..').locator('.underline');

  await expect.poll(() => underline.evaluate(el => el.getBoundingClientRect().width)).toBe(0);
  await income.hover();
  await expect.poll(() => underline.evaluate(el => el.getBoundingClientRect().width)).toBeGreaterThan(0);
  const colour = await underline.evaluate(el => getComputedStyle(el).backgroundColor);
  expect(colour, 'underline colour').not.toBe('rgba(0, 0, 0, 0)');
  await screenshot(page, 'nav-hover');
});

test('income page loads', async ({ page }) => {
  await openNetWorth(page);
  await page.locator('nav').getByText('Income', { exact: true }).click();
  await expect(page).toHaveURL(/\/app\/income$/);
  await expect(page.getByText('Loading YNAB Data...')).toBeHidden({ timeout: 15_000 });
  await expect(page.getByText("Couldn't load income")).toHaveCount(0);
  await screenshot(page, 'income');
});

test('settings open from the nav and toggle', async ({ page }) => {
  await openNetWorth(page);
  await page.locator('nav').getByText('Settings', { exact: true }).click();
  await expect(page.getByText('Settings persist until logout')).toBeVisible();

  const brynab = page.locator('nav').getByText('brynab', { exact: true }).locator('xpath=..');
  await expect(brynab).toContainText('Disabled');
  await brynab.click();
  await expect(brynab).toContainText('Enabled');
  await screenshot(page, 'settings');

  await page.locator('nav').getByText('Done', { exact: true }).click();
  await expect(page.getByText('Settings persist until logout')).toBeHidden();
});

test('mobile nav opens its links', async ({ page }) => {
  await openNetWorth(page);
  // Narrowing the window swaps the desktop nav for the mobile one
  await page.setViewportSize({ width: 400, height: 800 });
  const nav = page.locator('nav');
  const height = () => nav.evaluate(el => el.getBoundingClientRect().height);

  await expect.poll(height).toBe(50);
  await nav.locator('.nav-top').click();
  await expect.poll(height).toBe(100);
  await expect(nav.getByText('Income', { exact: true })).toBeVisible();
  await screenshot(page, 'mobile-nav');
});

for (const width of [360, 412, 768, 1280]) {
  test(`net worth summary and stat cards fit a ${width}px wide screen`, async ({ page }) => {
    await openNetWorth(page);
    await page.setViewportSize({ width, height: 900 });
    const cards = page.getByTestId('net-worth-main').locator(':scope > div');
    await expect(cards.first()).toBeVisible();
    // The graph redraws at the new width a moment after the resize; until then the page scrolls sideways
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);
    await screenshot(page, `summary-cards-${width}`);

    // A card whose text runs past its edge is wider inside than out
    const overflowing = await cards.evaluateAll(els =>
      els
        .filter(el => el.scrollWidth > el.clientWidth + 1)
        .map(el => (el.textContent ?? '').replace(/\s+/g, ' ').trim()),
    );
    expect(overflowing, 'cards whose text runs past their edge').toEqual([]);

    // Every stat title fits on one line, and all of them are the same size
    const titles = await page.getByTestId('stat-title').evaluateAll(els =>
      els.map(el => {
        const style = getComputedStyle(el);
        return {
          text: el.textContent?.trim(),
          fontSize: style.fontSize,
          fits: el.scrollWidth <= el.clientWidth + 1,
          oneLine: el.getBoundingClientRect().height < parseFloat(style.lineHeight) * 1.5,
        };
      }),
    );
    expect(titles).toHaveLength(6);
    expect(
      titles.filter(t => !t.fits || !t.oneLine).map(t => t.text),
      'titles that wrap or overflow',
    ).toEqual([]);
    // Cards can differ in width by a fraction of a pixel, and their titles' sizes with them
    const sizes = titles.map(t => parseFloat(t.fontSize));
    expect(Math.max(...sizes) - Math.min(...sizes), 'difference in title sizes (px)').toBeLessThan(0.5);

    // Stat values in the same row sit at the same height
    const values = await page.getByTestId('stat-value').evaluateAll(els =>
      els.map(el => ({
        cardTop: el.parentElement!.getBoundingClientRect().top,
        top: el.getBoundingClientRect().top,
      })),
    );
    for (const value of values) {
      const row = values.filter(other => Math.abs(other.cardTop - value.cardTop) < 1);
      expect(
        Math.max(...row.map(v => v.top)) - Math.min(...row.map(v => v.top)),
        'value heights in a row',
      ).toBeLessThan(1);
    }
  });
}

test('1Y on a plan with less than a year of history keeps the slider on screen', async ({ page }) => {
  await useDummyBackend(page);
  await page.goto('/app');
  await page.getByText('Sample New Plan').click();
  await page.getByText('Go!').click();
  await expect(page.getByText('Date Range:')).toBeVisible({ timeout: 15_000 });

  await page.getByText('Date Range:').click();
  await page.getByText('3M', { exact: true }).click();
  await page.getByText('1Y', { exact: true }).click();

  // 1Y reaches back past the plan's first month, so the range is the whole plan
  const left = page.locator('#left-slider-item');
  const box = await left.boundingBox();
  expect(box, 'left slider handle').not.toBeNull();
  expect(box!.x, 'left handle inside the window').toBeGreaterThanOrEqual(0);
  const range = await page.locator('.h-header .h-header').first().innerText();
  await screenshot(page, 'date-range-short-plan');
  expect(range).not.toContain('Invalid');
  await expect(page.getByTestId('net-worth-main')).toBeVisible();
});

test('on a phone the date slider takes the whole width, with its buttons below it', async ({ page }) => {
  await openNetWorth(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.bg-blue-400.h-header .h-header').first().click();
  const slider = page.locator('.slider-grid .slider');
  const buttons = page.locator('.slider-grid .buttons');
  await expect(buttons).toBeVisible();

  const track = (await slider.boundingBox())!;
  const row = (await buttons.boundingBox())!;
  expect(row.y, 'buttons below the slider').toBeGreaterThanOrEqual(track.y + track.height);
  // the slider spans the screen, less a 2rem margin on each side for the handles
  expect(track.width, 'slider width').toBeGreaterThan(390 - 2 * 32 - 30);

  await page.getByText('1Y', { exact: true }).click();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await screenshot(page, 'date-range-phone');
  expect(overflow, 'sideways scroll on a phone').toBeLessThanOrEqual(0);
});
