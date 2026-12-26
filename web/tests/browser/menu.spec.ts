import { test, expect, openNetWorth, screenshot } from './fixtures';
import type { Locator, Page } from '@playwright/test';

// Every link in the top menu, at phone, tablet and desktop widths: it shows on screen, nothing else sits on
// top of it, and pressing it does what it says. The links are pressed in a row, so each check starts from the
// page the last link opened.

type Link = { name: RegExp; url?: RegExp; panel?: string };

const pageLinks: Link[] = [
  { name: /^Income$/, url: /\/app\/income$/ },
  { name: /Room$/, url: /\/app\/room$/ },
  { name: /Gains$/, url: /\/app\/gains$/ },
  { name: /^Stats$/, url: /\/app\/stats/ },
  { name: /^Forecast$/, url: /\/app\/forecast$/ },
  { name: /^Ask$/, url: /\/app\/ask$/ },
  { name: /^Net Worth$/, url: /\/app$/ },
];

// These two open a panel inside the menu; pressing them again closes it
const panelLinks: Link[] = [
  { name: /^Settings$/, panel: 'Settings persist until logout' },
  { name: /^Budgets$/, panel: 'Select a budget to analyze' },
];

const sizes = [
  { name: 'phone-360', width: 360, height: 740, touch: true },
  { name: 'phone-412', width: 412, height: 860, touch: true },
  { name: 'tablet-768', width: 768, height: 1024, touch: true },
  { name: 'desktop-1024', width: 1024, height: 768, touch: false },
  { name: 'desktop-1280', width: 1280, height: 800, touch: false },
];

const nav = (page: Page) => page.locator('nav');
const menuButton = (page: Page) => nav(page).getByLabel('Menu');
const link = (page: Page, name: RegExp) => nav(page).getByRole('button', { name });

// The nav animates its height; wait until it holds still
async function navSettled(page: Page) {
  let last = -1;
  await expect
    .poll(async () => {
      const height = await nav(page).evaluate(el => el.getBoundingClientRect().height);
      const settled = height === last;
      last = height;
      return settled;
    })
    .toBe(true);
}

// On phones the links sit behind the menu button; open the menu if the link isn't showing
async function showLink(page: Page, target: Locator) {
  await navSettled(page);
  if ((await menuButton(page).isVisible()) && !(await isPressable(target))) {
    await menuButton(page).click();
    await navSettled(page);
  }
}

// The points a finger or mouse would press (the middle, and near each corner): does each one land on the link?
async function pointsOff(target: Locator) {
  return target.evaluate(el => {
    const r = el.getBoundingClientRect();
    const inset = Math.min(4, r.width / 4, r.height / 4);
    const points = [
      ['middle', r.left + r.width / 2, r.top + r.height / 2],
      ['top left', r.left + inset, r.top + inset],
      ['top right', r.right - inset, r.top + inset],
      ['bottom left', r.left + inset, r.bottom - inset],
      ['bottom right', r.right - inset, r.bottom - inset],
    ] as const;
    return points
      .filter(([, x, y]) => {
        if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) return true;
        const hit = document.elementFromPoint(x, y);
        return !hit || !el.contains(hit);
      })
      .map(([where]) => where);
  });
}

async function isPressable(target: Locator) {
  if (!(await target.isVisible())) return false;
  return (await pointsOff(target)).length === 0;
}

async function press(page: Page, target: Locator, touch: boolean) {
  const box = await target.boundingBox();
  if (!box) return;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

// Picks the sample plan at desktop width (the Budgets page shows Go! there), then sets the size under test
async function openNetWorthAt(page: Page, width: number, height: number) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openNetWorth(page);
  await page.setViewportSize({ width, height });
}

for (const { name, width, height, touch } of sizes) {
  test.describe(name, () => {
    test.use({ viewport: { width, height }, hasTouch: touch });

    test(`every menu link can be pressed (${name})`, async ({ page }) => {
      await openNetWorthAt(page, width, height);

      for (const { name: linkName, url } of pageLinks) {
        const target = link(page, linkName);
        await showLink(page, target);
        const off = await pointsOff(target);
        expect.soft(off, `${linkName}: points that miss the link`).toEqual([]);

        await press(page, target, touch);
        await expect.soft(page, `${linkName} opens its page`).toHaveURL(url!, { timeout: 5_000 });

        // the page doesn't scroll sideways because of the menu
        const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect.soft(sideways, `${linkName}: page wider than the screen`).toBeLessThanOrEqual(0);
      }

      for (const { name: linkName, panel } of panelLinks) {
        const target = link(page, linkName);
        await showLink(page, target);
        expect.soft(await pointsOff(target), `${linkName}: points that miss the link`).toEqual([]);

        await press(page, target, touch);
        await expect.soft(page.getByText(panel!), `${linkName} opens`).toBeVisible({ timeout: 5_000 });
        await navSettled(page);
        if (name === 'tablet-768')
          await screenshot(page, `menu-${name}-${linkName.source.replace(/\W/g, '')}`, { fullPage: false });
        // with the panel open, the link that closes it can still be pressed
        expect.soft(await pointsOff(target), `${linkName} (open): points that miss the link`).toEqual([]);
        await press(page, target, touch);
        await expect.soft(page.getByText(panel!), `${linkName} closes`).toBeHidden({ timeout: 5_000 });
      }
    });

    test(`menu screenshot (${name})`, async ({ page }) => {
      await openNetWorthAt(page, width, height);
      await link(page, /^Stats$/).evaluate((el: HTMLElement) => el.click());
      await expect(page).toHaveURL(/\/app\/stats/);
      await navSettled(page);
      if (await menuButton(page).isVisible()) {
        await menuButton(page).click();
        await navSettled(page);
      }
      await screenshot(page, `menu-${name}`, { fullPage: false });
    });
  });
}

// Phones let people set a bigger text size; the open menu still shows every link whole
test.describe('phone with bigger text', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

  test('menu links fit with text at 130%', async ({ page }) => {
    await openNetWorthAt(page, 360, 740);
    await page.addStyleTag({ content: 'html { font-size: 130% !important; }' });
    await navSettled(page);
    await menuButton(page).click();
    await navSettled(page);
    const navBox = (await nav(page).boundingBox())!;
    for (const { name: linkName } of [...panelLinks, ...pageLinks]) {
      const box = (await link(page, linkName).boundingBox())!;
      expect
        .soft(box.y + box.height, `${linkName} bottom inside the menu`)
        .toBeLessThanOrEqual(navBox.y + navBox.height);
      expect
        .soft(await pointsOff(link(page, linkName)), `${linkName}: points that miss the link`)
        .toEqual([]);
    }
    await screenshot(page, 'menu-phone-big-text', { fullPage: false });
  });
});
