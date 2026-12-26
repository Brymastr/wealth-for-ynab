import { test, expect, openNetWorth } from './fixtures';

// The production build with the dummy data backend: the stats page opens and shows each tab.
test('stats page loads on dummy data', async ({ page }) => {
  await openNetWorth(page);
  await page.locator('nav').getByText('Stats', { exact: true }).click();
  await expect(page).toHaveURL(/\/app\/stats/);
  await expect(page.getByTestId('stats-savings')).toBeVisible({ timeout: 15_000 });
  await page.getByTestId('stats-tab-debt').click();
  await expect(page.getByTestId('stats-debt')).toBeVisible();
});
