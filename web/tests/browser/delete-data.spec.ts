import { test, expect, openHorizon, openNetWorth, fixTheDate, screenshot } from './fixtures';
import type { Page } from '@playwright/test';

// Deleting your data (views/DeleteData.vue, composables/deleteData.ts): a page reached from Settings in both
// looks. Screenshots are named delete-*. No real data is touched: the API is either never called (sample data) or
// answered here.

const phone = { width: 390, height: 844 };

// A signed-in YNAB user, with this browser's copies of their plans and trades, and an API answered here.
async function signedInUser(page: Page, deleteStatus = 200) {
  await fixTheDate(page);
  // Seeds the sign-in once per tab, so a reload after deleting doesn't bring it back.
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', 'yes');
    localStorage.setItem(
      'wealthforynab',
      JSON.stringify({
        session: { token: 'real-looking-session', expiration: Date.now() + 24 * 60 * 60 * 1000 },
        backend: { active: 'ynab', previous: 'none' },
        settings: { brynab: false, dummy: false, debug: false },
      }),
    );
    localStorage.setItem('wealth-acb:ynab', JSON.stringify({ transactions: [], names: {} }));
    localStorage.setItem('wealthforynab-look', 'horizon');
  });
  const deletes: string[] = [];
  await page.route(/\/ynab\//, route => {
    const request = route.request();
    if (request.method() === 'DELETE' && request.url().endsWith('/ynab/user-data')) {
      deletes.push(request.headers()['wealth-session-token'] ?? '');
      return route.fulfill({
        status: deleteStatus,
        json: deleteStatus === 200 ? { deleted: true } : { message: 'x' },
      });
    }
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 200 });
    return route.fulfill({ status: 200, json: [] });
  });
  return deletes;
}

const confirmAndDelete = async (page: Page) => {
  const submit = page.getByTestId('delete-submit');
  await expect(submit).toBeDisabled();
  await page.getByTestId('delete-confirm').fill('delete');
  await expect(submit).toBeEnabled();
  await submit.click();
};

test('Horizon settings link to the delete page, which lists what goes', async ({ page }) => {
  await openHorizon(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await expect(settings.getByTestId('delete-data-link')).toHaveText(/Delete my data/);
  await screenshot(page, 'delete-settings-desktop', { fullPage: false });

  await settings.getByTestId('delete-data-link').click();
  await expect(page).toHaveURL(/\/app\/delete-data$/);
  await expect(settings).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Delete my data' })).toBeVisible();
  // Questrade is off in the production build, and Ask your money is gone, so the list names neither
  await expect(page.getByTestId('delete-list')).not.toContainText('Questrade');
  await expect(page.getByTestId('delete-list')).not.toContainText('questions');
});

test('the old look has the link too', async ({ page }) => {
  await openNetWorth(page);
  await page.locator('nav').getByText('Settings', { exact: true }).click();
  await expect(page.getByTestId('delete-data-link')).toBeVisible();
  await screenshot(page, 'delete-settings-current', { fullPage: false });
  await page.getByTestId('delete-data-link').click();
  await expect(page).toHaveURL(/\/app\/delete-data$/);
  await expect(page.getByText('Settings persist until logout')).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Delete my data' })).toBeVisible();
});

test('sample data is only cleared from the browser, with no request to the API', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/ynab/')) requests.push(request.url());
  });
  await openHorizon(page);
  await page.goto('/app/delete-data');
  await expect(page.getByText("You're looking at sample data")).toBeVisible();
  await confirmAndDelete(page);

  await expect(page.getByRole('heading', { name: 'Your data is deleted' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('wealthforynab'))).toBeNull();
  expect(requests).toEqual([]);
});

test('a signed-in user deletes everything, is signed out, and the app forgets them', async ({ page }) => {
  const deletes = await signedInUser(page);
  await page.goto('/app/delete-data');
  await expect(page.getByText('This deletes everything wealth for ynab keeps about you')).toBeVisible();
  await screenshot(page, 'delete-page-desktop');

  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page).toHaveURL(/\/app$/);
  expect(deletes).toEqual([]);

  await page.goto('/app/delete-data');
  await confirmAndDelete(page);
  await expect(page.getByRole('heading', { name: 'Your data is deleted' })).toBeVisible();
  expect(deletes).toEqual(['real-looking-session']);
  await screenshot(page, 'delete-done-desktop');

  const stored = await page.evaluate(() => ({
    app: localStorage.getItem('wealthforynab'),
    trades: localStorage.getItem('wealth-acb:ynab'),
    look: localStorage.getItem('wealthforynab-look'),
  }));
  expect(stored.trades).toBeNull();
  expect(stored.look).toBe('horizon');
  expect(stored.app === null || !stored.app.includes('real-looking-session')).toBe(true);

  await page.getByRole('button', { name: 'Back to the home page' }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/app');
  await expect(page).toHaveURL(/\/$/);
});

test('on a phone, from the settings sheet', async ({ page }) => {
  const deletes = await signedInUser(page);
  await page.setViewportSize(phone);
  await page.goto('/app/delete-data');
  await expect(page.getByRole('heading', { name: 'Delete my data' })).toBeVisible();
  await screenshot(page, 'delete-page-phone');
  await confirmAndDelete(page);
  await expect(page.getByRole('heading', { name: 'Your data is deleted' })).toBeVisible();
  expect(deletes).toHaveLength(1);
  await screenshot(page, 'delete-done-phone');
});

test('the phone settings sheet links to the delete page and closes', async ({ page }) => {
  await openHorizon(page);
  await page.setViewportSize(phone);
  await page.getByRole('button', { name: 'Settings' }).click();
  const sheet = page.getByRole('dialog', { name: 'Settings' });
  await expect(sheet.getByTestId('delete-data-link')).toBeVisible();
  await screenshot(page, 'delete-settings-phone', { fullPage: false });
  await sheet.getByTestId('delete-data-link').click();
  await expect(page).toHaveURL(/\/app\/delete-data$/);
  await expect(sheet).toBeHidden();
});

test('a failed delete keeps everything and says so', async ({ page, consoleErrors }) => {
  const deletes = await signedInUser(page, 500);
  await page.goto('/app/delete-data');
  await confirmAndDelete(page);
  await expect(page.getByRole('alert')).toContainText("I couldn't delete your data");
  expect(deletes).toHaveLength(1);
  expect(await page.evaluate(() => localStorage.getItem('wealth-acb:ynab'))).not.toBeNull();
  // the browser logs the failed request itself; that's expected here
  consoleErrors.splice(0, consoleErrors.length);
});

test('an expired sign-in asks to sign in again', async ({ page, consoleErrors }) => {
  await signedInUser(page, 401);
  await page.goto('/app/delete-data');
  await confirmAndDelete(page);
  await expect(page.getByRole('alert')).toContainText('Sign in again');
  consoleErrors.splice(0, consoleErrors.length);
});
