import { test as base, expect, type Page } from '@playwright/test';

// Signs in as the dummy data backend: a made-up session that the app only checks locally,
// so the app never calls YNAB or the API.
const dummyState = {
  session: { token: 'browser-check', expiration: Date.now() + 24 * 60 * 60 * 1000 },
  backend: { active: 'dummy', previous: 'none' },
  settings: { brynab: false, dummy: true, debug: false },
};

// Screenshots are taken on a fixed day, so the sample data (seeded, and dated back from today) looks the
// same in every run and before and after screenshots line up. The clock still runs from that day, because the
// charts animate by it (Playwright's setFixedTime stops them mid-animation).
export const SCREENSHOT_DAY = new Date('2026-12-15T12:00:00Z');

export async function fixTheDate(page: Page) {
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
  }, SCREENSHOT_DAY.getTime());
}

export async function useDummyBackend(page: Page) {
  await fixTheDate(page);
  await page.addInitScript(state => {
    if (!localStorage.getItem('wealthforynab')) localStorage.setItem('wealthforynab', JSON.stringify(state));
  }, dummyState);
}

// Opens the app, picks the first sample plan and waits for the Net Worth page to load.
export async function openNetWorth(page: Page) {
  await useDummyBackend(page);
  await page.goto('/app');
  await page.getByText('Sample Household Plan').click();
  await page.getByText('Go!').click();
  await expect(page.getByTestId('date-range')).toBeVisible({ timeout: 15_000 });
}

// The Horizon look (composables/look.ts): turns it on with its link, then picks the first sample plan from the
// plan list that Horizon shows until a plan is picked, and waits for the Net Worth page.
export async function openHorizon(page: Page) {
  await useDummyBackend(page);
  await page.goto('/?ui=new');
  await page.goto('/app');
  await expect(page.getByRole('heading', { name: 'Pick a plan' })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('option', { name: /Sample Household Plan/ }).click();
  await expect(page.getByTestId('date-range')).toBeVisible({ timeout: 15_000 });
}

export async function screenshot(
  page: Page,
  name: string,
  { fullPage = true, settle = true }: { fullPage?: boolean; settle?: boolean } = {},
) {
  // let the charts finish animating, so the line in the picture matches the numbers
  if (settle) await page.waitForTimeout(1500);
  await page.screenshot({ path: `tests/browser/screenshots/${name}.png`, fullPage });
}

// Every test fails if the page logs a console error or throws.
export const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('console', message => {
        if (message.type() === 'error') errors.push(message.text());
      });
      page.on('pageerror', error => errors.push(error.message));
      await use(errors);
      expect(errors, 'console errors').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
