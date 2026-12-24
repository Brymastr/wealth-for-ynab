import { test as base, expect, type Page } from '@playwright/test';

// Signs in as the dummy data backend: a made-up session that the app only checks locally,
// so the app never calls YNAB or the API.
const dummyState = {
  session: { token: 'browser-check', expiration: Date.now() + 24 * 60 * 60 * 1000 },
  backend: { active: 'dummy', previous: 'none' },
  settings: { brynab: false, dummy: true, debug: false },
};

export async function useDummyBackend(page: Page) {
  await page.addInitScript(state => {
    if (!localStorage.getItem('wealthforynab')) localStorage.setItem('wealthforynab', JSON.stringify(state));
  }, dummyState);
}

// Opens the app, picks the first dummy budget and waits for the Net Worth page to load.
export async function openNetWorth(page: Page) {
  await useDummyBackend(page);
  await page.goto('/app');
  await page.getByText('Dummy Budget #1').click();
  await page.getByText('Go!').click();
  await expect(page.getByText('Date Range:')).toBeVisible({ timeout: 15_000 });
}

export async function screenshot(page: Page, name: string) {
  await page.screenshot({ path: `tests/browser/screenshots/${name}.png`, fullPage: true });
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
