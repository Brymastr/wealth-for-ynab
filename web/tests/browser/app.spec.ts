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

test('landing page shows the maple leaf and Canada note', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('canada-leaf')).toBeVisible();
  await expect(page.getByTestId('canada-note')).toContainText('Canadians');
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

  await page.getByTestId('date-range').click();
  await expect(threeMonths).toBeVisible();
  await expect(page.locator('#left-slider-item')).toBeVisible();
  await screenshot(page, 'date-range-open');

  await page.getByTestId('date-range').click();
  await expect(threeMonths).toBeHidden();
});

test('nav items light up on hover', async ({ page }) => {
  await openNetWorth(page);
  // Income isn't the selected page, so it only gets a background on hover
  const income = page.locator('nav').getByText('Income', { exact: true });
  const background = () => income.evaluate(el => getComputedStyle(el).backgroundColor);

  expect(await background()).toBe('rgba(0, 0, 0, 0)');
  await income.hover();
  await expect.poll(background).not.toBe('rgba(0, 0, 0, 0)');
  await expect(page.locator('nav').getByText('Net Worth', { exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await screenshot(page, 'nav-hover');
});

test('income page loads', async ({ page }) => {
  await openNetWorth(page);
  await page.locator('nav').getByText('Income', { exact: true }).click();
  await expect(page).toHaveURL(/\/app\/income$/);
  await expect(page.getByText('Loading YNAB Data...')).toBeHidden({ timeout: 15_000 });
  await expect(page.getByText("Couldn't load income")).toHaveCount(0);
  await screenshot(page, 'income');

  // Both charts have drawn their data, not just their axes: count the bright, saturated pixels on each canvas
  for (const id of ['income-by-year-graph', 'regular-pay-graph']) {
    const coloured = await page.locator(`#${id}`).evaluate((canvas: HTMLCanvasElement) => {
      const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
      let count = 0;
      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
        if (a > 200 && Math.max(r, g, b) - Math.min(r, g, b) > 80) count++;
      }
      return count;
    });
    expect(coloured, `coloured pixels on ${id}`).toBeGreaterThan(500);
  }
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
  // the open menu is as tall as its two rows of links
  const linksBottom = () => nav.locator('.links').evaluate(el => el.getBoundingClientRect().bottom);
  await expect.poll(async () => (await height()) - (await linksBottom())).toBeGreaterThanOrEqual(0);
  expect(await height()).toBeGreaterThan(100);
  await expect(nav.getByText('Income', { exact: true })).toBeVisible();
  await expect(nav.getByText('Room', { exact: true })).toBeVisible();
  await screenshot(page, 'mobile-nav');
});

test('the mobile nav links fit a 360px wide phone', async ({ page }) => {
  await openNetWorth(page);
  await page.setViewportSize({ width: 360, height: 800 });
  const nav = page.locator('nav');
  await nav.locator('.nav-top').click();
  const links = nav.locator('.links');
  await expect(links.getByText('Room', { exact: true })).toBeVisible();
  // wait for the menu to finish opening
  let last = -1;
  await expect
    .poll(async () => {
      const h = await nav.evaluate(el => el.getBoundingClientRect().height);
      const settled = h === last;
      last = h;
      return settled;
    })
    .toBe(true);
  const navBottom = await nav.evaluate(el => el.getBoundingClientRect().bottom);
  const overflow = await links.evaluate(el => el.scrollWidth - el.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  for (const name of ['Income', 'Stats']) {
    const box = await links.getByText(name, { exact: true }).boundingBox();
    expect((box?.x ?? 0) + (box?.width ?? 0), name).toBeLessThanOrEqual(360);
    // every link shows inside the open nav, none cut off at the bottom
    expect((box?.y ?? 0) + (box?.height ?? 0), name).toBeLessThanOrEqual(navBottom);
  }
  // logout moved up beside the title
  const logout = await nav.locator('.nav-top').getByText('Logout', { exact: true }).boundingBox();
  expect((logout?.x ?? 0) + (logout?.width ?? 0)).toBeLessThanOrEqual(360);
});

test('contribution room page loads on dummy data', async ({ page }) => {
  await openNetWorth(page);
  await page.locator('nav').getByText('Contribution Room', { exact: true }).click();
  await expect(page).toHaveURL(/\/app\/room$/);
  await expect(page.getByTestId('room-card-tfsa')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('room-card-tfsa').getByTestId('room-left')).toHaveText('$19,900');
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
  await expect(page.getByTestId('date-range')).toBeVisible({ timeout: 15_000 });

  await page.getByTestId('date-range').click();
  await page.getByText('3M', { exact: true }).click();
  await expect(page.getByTestId('date-slider-length')).toHaveText('4');

  // The plan is eight months long, so 1Y reaches back past its start and is switched off
  await expect(page.getByRole('button', { name: '1Y', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: '6M', exact: true }).click();
  await expect(page.getByTestId('date-slider-length')).toHaveText('7');
  await page.getByRole('button', { name: 'All Time', exact: true }).click();
  await expect(page.getByTestId('date-slider-length')).toHaveText('8');

  const left = await page.locator('#left-slider-item').boundingBox();
  const right = await page.locator('#right-slider-item').boundingBox();
  expect(left, 'left slider handle').not.toBeNull();
  expect(left!.x, 'left handle inside the window').toBeGreaterThanOrEqual(0);
  expect(right!.x + right!.width, 'right handle inside the window').toBeLessThanOrEqual(1280);
  await screenshot(page, 'date-range-short-plan');
  await expect(page.getByTestId('net-worth-main')).toBeVisible();
});

test('the date slider handles can be dragged and moved with the keyboard', async ({ page }) => {
  await openNetWorth(page);
  await page.getByTestId('date-range').click();
  const length = page.getByTestId('date-slider-length');
  await expect(length).toHaveText('60');

  // drag the start handle to the middle of the track
  const left = page.locator('#left-slider-item');
  const track = await left.locator('xpath=..').boundingBox();
  const handle = await left.boundingBox();
  await page.mouse.move(handle!.x + handle!.width / 2, handle!.y + handle!.height / 2);
  await page.mouse.down();
  await page.mouse.move(track!.x + track!.width / 2, track!.y + track!.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(length).toHaveText('30');

  // one month later with the arrow key, then back to the start with Home
  await left.press('ArrowRight');
  await expect(length).toHaveText('29');
  await screenshot(page, 'date-range-dragged');
  await left.press('Home');
  await expect(length).toHaveText('60');
});

test('the date slider fits a phone', async ({ page }) => {
  // Budgets only shows "Go!" on wider screens, so open the plan first, then narrow the window
  await openNetWorth(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId('date-range').click();
  await page.getByText('1Y', { exact: true }).click();
  await expect(page.getByTestId('date-slider-length')).toHaveText('13');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await screenshot(page, 'date-range-phone');
  expect(overflow, 'sideways scroll on a phone').toBeLessThanOrEqual(0);
});
