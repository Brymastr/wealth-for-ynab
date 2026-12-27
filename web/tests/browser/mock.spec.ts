import { test, expect, fixTheDate, screenshot } from './fixtures';
import type { Page } from '@playwright/test';

// The mock data build: /mock opens the app on made-up sample plans with no YNAB login.

// Fails the test if the page reaches anything but this app's own server (YNAB, the API, anywhere else).
function onlyLocalRequests(page: Page) {
  const outside: string[] = [];
  page.on('request', request => {
    const { hostname } = new URL(request.url());
    if (hostname !== 'localhost' && !request.url().startsWith('data:')) outside.push(request.url());
  });
  return outside;
}

async function openMock(page: Page) {
  await fixTheDate(page);
  await page.goto('/mock');
  await expect(page).toHaveURL(/\/app$/, { timeout: 15_000 });
  await netWorthLoaded(page);
}

// The stat cards show once the plan's net worth has loaded (the Date Range label is hidden on phones).
async function netWorthLoaded(page: Page) {
  await expect(page.getByText('Net Change', { exact: true })).toBeVisible({ timeout: 15_000 });
}

const summary = (page: Page) => page.locator('main section').first();

test('mock page opens net worth on a sample plan with no login', async ({ page }) => {
  const outside = onlyLocalRequests(page);
  await openMock(page);

  const nav = page.locator('nav');
  await expect(nav.getByText('Sample Household Plan')).toBeVisible();
  await expect(nav.getByTestId('mock-badge')).toHaveText('Mock data');
  await screenshot(page, 'mock-net-worth');
  expect(outside, 'requests outside the app').toEqual([]);
});

test('mock data is the same every time', async ({ page }) => {
  await openMock(page);
  const first = await summary(page).innerText();

  await page.goto('/mock');
  await expect(page).toHaveURL(/\/app$/, { timeout: 15_000 });
  await netWorthLoaded(page);
  await expect.poll(() => summary(page).innerText()).toBe(first);
});

test('income page works on mock data', async ({ page }) => {
  const outside = onlyLocalRequests(page);
  await openMock(page);
  await page.locator('nav').getByText('Income', { exact: true }).click();
  await expect(page).toHaveURL(/\/app\/income$/);
  await expect(page.getByText('Loading YNAB Data...')).toBeHidden({ timeout: 15_000 });
  await expect(page.getByText("Couldn't load income")).toHaveCount(0);
  await expect(page.getByText('Employer Inc.').first()).toBeVisible();
  await screenshot(page, 'mock-income');
  expect(outside, 'requests outside the app').toEqual([]);
});

test('the second sample plan can be picked from Budgets', async ({ page }) => {
  await openMock(page);
  const household = await summary(page).innerText();
  const nav = page.locator('nav');
  await nav.getByText('Budgets', { exact: true }).click();
  await screenshot(page, 'mock-budgets');
  // The plan list's row comes first in the page. Once the plan is picked its name also shows in the menu's title
  // and on the page, so an unscoped getByText can match three elements if the click is retried.
  await page.getByText('Sample Starter Plan', { exact: true }).first().click();
  await page.getByText('Go!').click();
  await expect(nav.getByText('Sample Starter Plan', { exact: true }).first()).toBeVisible();
  await netWorthLoaded(page);
  await expect.poll(() => summary(page).innerText(), { timeout: 15_000 }).not.toBe(household);
  await screenshot(page, 'mock-starter-plan');
});

test('mock data on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openMock(page);
  await screenshot(page, 'mock-phone');
});

test('turning dummy data off in a mock session signs out', async ({ page }) => {
  await openMock(page);
  const nav = page.locator('nav');
  await nav.getByText('Settings', { exact: true }).click();
  await nav.getByText('dummy data', { exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  const session = await page.evaluate(
    () => JSON.parse(localStorage.getItem('wealthforynab') ?? '{}').session,
  );
  expect(session?.token ?? null).toBeNull();
});

// Contribution room. The sample household has a TFSA, two RRSPs and an FHSA with starting figures already
// filled in; the sample starter plan has a TFSA and no figures yet. Numbers are for the fixed screenshot day.
async function openRoom(page: Page) {
  await page.locator('nav').getByText('Contribution Room', { exact: true }).click();
  await expect(page).toHaveURL(/\/app\/room$/);
  await expect(page.getByText('Loading YNAB Data...')).toBeHidden({ timeout: 15_000 });
}

test('contribution room page works on mock data', async ({ page }) => {
  const outside = onlyLocalRequests(page);
  await openMock(page);
  await openRoom(page);

  const tfsa = page.getByTestId('room-card-tfsa');
  const rrsp = page.getByTestId('room-card-rrsp');
  const fhsa = page.getByTestId('room-card-fhsa');
  await expect(tfsa.getByTestId('room-left')).toHaveText('$19,900');
  await expect(tfsa).toContainText('About $27,400 on January 1, 2027.');
  await expect(rrsp.getByTestId('room-left')).toHaveText('$26,920');
  await expect(rrsp).toContainText('Contributions until March 1, 2027 count toward 2026.');
  await expect(rrsp).toContainText('Add your 2026 earned income to include it.');
  await expect(fhsa.getByTestId('room-left')).toHaveText('$4,000');
  await expect(fhsa).toContainText('$20,000 of the $40,000 lifetime limit is left.');
  await expect(page.getByTestId('room-movements')).toContainText('Group RRSP contribution');
  await screenshot(page, 'mock-room');
  expect(outside, 'requests outside the app').toEqual([]);
});

test('contribution room accounts can change type', async ({ page }) => {
  await openMock(page);
  await openRoom(page);
  await page.getByTestId('room-accounts-button').click();
  const accounts = page.getByTestId('room-accounts');
  await expect(accounts).toBeVisible();
  await screenshot(page, 'mock-room-accounts');

  // treat the group RRSP as nothing: its payroll contributions stop counting
  await accounts
    .getByRole('group', { name: 'Type of Group RRSP' })
    .getByText('None', { exact: true })
    .click();
  await expect(page.getByTestId('room-card-rrsp').getByTestId('room-left')).not.toHaveText('$26,920');
  await expect(page.getByTestId('room-movements')).not.toContainText('Group RRSP contribution');
});

test('contribution room asks for starting figures on a new plan', async ({ page }) => {
  await openMock(page);
  const nav = page.locator('nav');
  await nav.getByText('Budgets', { exact: true }).click();
  await page.getByText('Sample Starter Plan').click();
  await page.getByText('Go!').click();
  await netWorthLoaded(page);
  await openRoom(page);

  const tfsa = page.getByTestId('room-card-tfsa');
  const form = page.getByTestId('room-form-tfsa');
  await expect(form).toBeVisible();
  await expect(page.getByTestId('room-card-rrsp')).toHaveCount(0);
  await screenshot(page, 'mock-room-setup');

  await form.getByLabel('TFSA room on January 1').fill('$7,000');
  await form.getByText('Save', { exact: true }).click();
  // $200 a month went in this year
  await expect(tfsa.getByTestId('room-left')).toHaveText('$4,600');
  await screenshot(page, 'mock-room-saved');
});

test('contribution room on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openMock(page);
  const nav = page.locator('nav');
  await nav.locator('.nav-top').click();
  await nav.getByText('Room', { exact: true }).click();
  await expect(page).toHaveURL(/\/app\/room$/);
  await expect(page.getByTestId('room-card-tfsa').getByTestId('room-left')).toHaveText('$19,900', {
    timeout: 15_000,
  });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await screenshot(page, 'mock-room-phone');
});

// Contribution optimizer, on the Room page. The sample household's inputs are BC, $125,000 of income, $45,000 to
// save and $60,000 in retirement, as a first-time home buyer. For 2027 that's $12,000 to the FHSA (its room),
// $12,272 to the RRSP (down to $100,728, where the rate falls to the 28.2% of retirement) and the rest, $20,728,
// to the TFSA.
test('contribution optimizer suggests a split and monthly targets', async ({ page }) => {
  await openMock(page);
  await openRoom(page);

  const optimizer = page.getByTestId('optimizer');
  await expect(optimizer.getByTestId('optimizer-fhsa').getByTestId('optimizer-amount')).toHaveText('$12,000');
  await expect(optimizer.getByTestId('optimizer-rrsp').getByTestId('optimizer-amount')).toHaveText('$12,272');
  await expect(optimizer.getByTestId('optimizer-tfsa').getByTestId('optimizer-amount')).toHaveText('$20,728');
  await expect(optimizer.getByTestId('optimizer-taxable')).toHaveCount(0);
  await expect(optimizer.getByTestId('optimizer-rrsp').getByTestId('optimizer-monthly')).toContainText(
    '$1,023/month',
  );
  await expect(optimizer.getByTestId('optimizer-tfsa').getByTestId('optimizer-monthly')).toContainText(
    '× 12',
  );
  await expect(optimizer.getByTestId('optimizer-refund')).toContainText('$8,129');
  await expect(optimizer.getByTestId('optimizer-refund')).toContainText('from 38.3% to 28.2%');
  await expect(optimizer.getByTestId('optimizer-disclaimer')).toContainText('not tax advice');
  await optimizer.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await optimizer.screenshot({ path: 'tests/browser/screenshots/mock-optimizer.png' });
  await screenshot(page, 'mock-room-with-optimizer');

  // a retirement income taxed as high as today's: no RRSP deduction, the TFSA fills first
  await optimizer.getByLabel('Retirement income').fill('$130,000');
  await optimizer.getByLabel('Retirement income').press('Enter');
  await optimizer.getByLabel('Retirement income').blur();
  await expect(optimizer.getByTestId('optimizer-tfsa').getByTestId('optimizer-amount')).toHaveText('$27,400');
  await expect(optimizer.getByTestId('optimizer-rrsp').getByTestId('optimizer-amount')).toHaveText('$5,600');
  await expect(optimizer.getByTestId('optimizer-rrsp')).toContainText('save the deduction');

  // the rest of this year: one month left for the TFSA and FHSA, three for the RRSP
  await page.getByTestId('optimizer-year-current').click();
  await expect(optimizer.getByTestId('optimizer-tfsa').getByTestId('optimizer-monthly')).toContainText('× 1');
  await optimizer.screenshot({ path: 'tests/browser/screenshots/mock-optimizer-this-year.png' });
});

test('contribution optimizer asks for what it needs on a new plan', async ({ page }) => {
  await openMock(page);
  const nav = page.locator('nav');
  await nav.getByText('Budgets', { exact: true }).click();
  await page.getByText('Sample Starter Plan').click();
  await page.getByText('Go!').click();
  await netWorthLoaded(page);
  await openRoom(page);

  const optimizer = page.getByTestId('optimizer');
  await expect(optimizer.getByTestId('optimizer-missing')).toContainText('Add your province');
  await optimizer.getByLabel('Province or territory').selectOption('ON');
  await optimizer.getByLabel('2027 income').fill('80000');
  await optimizer.getByLabel('2027 income').blur();
  await optimizer.getByLabel('Savings for 2027').fill('$10,000');
  await optimizer.getByLabel('Savings for 2027').blur();
  // no figures yet, so one year's new room: Ontario at $80,000 deducts in the RRSP (29.65%) against 19.05% in
  // retirement on the default $48,000, so all $10,000 goes there
  await expect(optimizer.getByTestId('optimizer-rrsp').getByTestId('optimizer-amount')).toHaveText('$10,000');
  await expect(optimizer).toContainText('There are no figures for your TFSA');
  await optimizer.screenshot({ path: 'tests/browser/screenshots/mock-optimizer-new-plan.png' });
});

test('contribution optimizer on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openMock(page);
  const nav = page.locator('nav');
  await nav.locator('.nav-top').click();
  await nav.getByText('Room', { exact: true }).click();
  await expect(page).toHaveURL(/\/app\/room$/);
  const optimizer = page.getByTestId('optimizer');
  await expect(optimizer.getByTestId('optimizer-fhsa')).toBeVisible({ timeout: 15_000 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await optimizer.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await optimizer.screenshot({ path: 'tests/browser/screenshots/mock-optimizer-phone.png' });
});

// Capital gains (adjusted cost base). The sample has an employer's shares from RSU vests and ESPP purchases in
// US dollars, with rates of their own, so the page asks nothing of the Bank of Canada in mock mode.
async function openGains(page: Page) {
  await page.locator('nav').getByText('Capital Gains', { exact: true }).click();
  await expect(page).toHaveURL(/\/app\/gains$/);
  await expect(page.getByTestId('gains-holdings')).toBeVisible({ timeout: 15_000 });
}

test('capital gains page works on mock data', async ({ page }) => {
  const outside = onlyLocalRequests(page);
  await openMock(page);
  await openGains(page);

  const holdings = page.getByTestId('gains-holdings');
  await expect(holdings).toContainText('Sample Motors (SMPL)');
  await expect(holdings).toContainText('Index ETF (XYZ.TO)');
  await expect(page.getByTestId('gains-summary')).toContainText('2026 capital gains');
  const ledger = page.getByTestId('gains-ledger');
  await expect(ledger).toContainText('Buy · RSU');
  await expect(ledger).toContainText('Buy · ESPP');
  // the November ESPP sale is at a loss with RSU and ESPP shares bought days before: superficial loss,
  // still provisional on the screenshot day
  await expect(ledger.getByText('SL?')).toBeVisible();
  await expect(page.getByTestId('gains-years')).toContainText('2025');
  await screenshot(page, 'mock-gains');
  expect(outside, 'requests outside the app').toEqual([]);
});

test('capital gains takes a new trade', async ({ page }) => {
  await openMock(page);
  await openGains(page);
  await page.getByTestId('gains-add-button').click();
  const form = page.getByTestId('gains-form');
  await expect(form).toBeVisible();
  await form.getByLabel('Security').fill('New Co (NEW)');
  await form.getByLabel('Shares').fill('10');
  await form.getByLabel('Price per share').fill('12.50');
  await form.getByLabel('Commission').fill('5');
  await screenshot(page, 'mock-gains-form');
  await form.getByText('Save', { exact: true }).click();
  await expect(form).toBeHidden();
  const row = page.getByTestId('gains-holdings').getByRole('row', { name: /New Co \(NEW\)/ });
  await expect(row).toContainText('$130');
  await expect(row).toContainText('$13.00');
});

test('capital gains on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openMock(page);
  const nav = page.locator('nav');
  await nav.locator('.nav-top').click();
  await nav.getByText('Gains', { exact: true }).click();
  await expect(page).toHaveURL(/\/app\/gains$/);
  await expect(page.getByTestId('gains-holdings')).toContainText('Sample Motors (SMPL)', { timeout: 15_000 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await screenshot(page, 'mock-gains-phone');
});

// Cash flow forecast. Numbers are for the fixed screenshot day (December 15, 2026). The sample household has
// a car bought in February, paid partly from its brokerage: two one-offs left out of the forecast. The starter
// plan runs close to zero, and the new plan has six full months of history.
async function openForecast(page: Page) {
  await page.locator('nav').getByText('Forecast', { exact: true }).first().click();
  await expect(page).toHaveURL(/\/app\/forecast$/);
  await expect(page.getByText('Loading YNAB Data...')).toBeHidden({ timeout: 15_000 });
}

// Waits until every chart on the page has drawn, then takes the screenshot. Under load the charts' first frame
// can come late, and a screenshot taken before it shows empty cards.
async function forecastScreenshot(page: Page, name: string) {
  await expect
    .poll(
      () =>
        page.evaluate(() =>
          Array.from(document.querySelectorAll('canvas')).every(canvas => {
            const context = canvas.getContext('2d');
            if (!context || canvas.width === 0 || canvas.height === 0) return false;
            const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
            let drawn = 0;
            for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 0) drawn++;
            return drawn > 1000;
          }),
        ),
      { timeout: 15_000 },
    )
    .toBe(true);
  await screenshot(page, name);
}

async function switchPlan(page: Page, name: string) {
  await page.locator('nav').getByText('Budgets', { exact: true }).click();
  await page.getByText(name, { exact: true }).first().click();
  await page.getByText('Go!').click();
  await netWorthLoaded(page);
}

test('cash flow forecast works on mock data', async ({ page }) => {
  const outside = onlyLocalRequests(page);
  await openMock(page);
  await openForecast(page);

  await expect(page.getByText('Cash today')).toBeVisible();
  await expect(page.getByText('$33,886')).toBeVisible();
  await expect(page.getByText('Likely by June 2027')).toBeVisible();
  await expect(page.getByTestId('cash-flow-risk')).toHaveCount(0);
  await expect(page.getByTestId('cash-flow-short')).toHaveCount(0);
  const oneOffs = page.getByTestId('cash-flow-one-offs');
  await expect(oneOffs).toContainText('Car dealership');
  await expect(oneOffs).toContainText('Transfer : Brokerage');
  await expect(oneOffs.getByRole('checkbox')).toHaveCount(2);
  await expect(page.getByTestId('cash-flow-months')).toContainText('November 2026');
  await forecastScreenshot(page, 'mock-forecast');
  expect(outside, 'requests outside the app').toEqual([]);
});

test('cash flow forecast looks further ahead and takes in a one-off', async ({ page }) => {
  await openMock(page);
  await openForecast(page);
  const likely = page.getByText(/^Likely by /);

  await page.getByRole('button', { name: '12 months' }).click();
  await expect(likely).toHaveText('Likely by December 2027');
  await forecastScreenshot(page, 'mock-forecast-12-months');

  // counting the car purchase makes February a big minus month
  const months = page.getByTestId('cash-flow-months');
  await months.getByText('Show all', { exact: false }).click();
  const february = months.locator('tr', { hasText: 'February 2026' });
  await expect(february).not.toContainText('-$');
  await page.getByLabel('Include Car dealership in the forecast').check();
  await expect(february).toContainText('-$');
  await expect(page.getByLabel('Include Car dealership in the forecast')).toBeChecked();
});

test('cash flow forecast warns when cash could run out', async ({ page }) => {
  await openMock(page);
  await switchPlan(page, 'Sample Starter Plan');
  await openForecast(page);
  const risk = page.getByTestId('cash-flow-risk');
  await expect(risk).toBeVisible();
  await expect(risk).toContainText('go below $0');
  await expect(risk).toContainText('January 2027');
  await forecastScreenshot(page, 'mock-forecast-risk');
});

test('cash flow forecast says when history is short', async ({ page }) => {
  await openMock(page);
  await switchPlan(page, 'Sample New Plan');
  await openForecast(page);
  await expect(page.getByTestId('cash-flow-short')).toContainText('6 months of history');
  await forecastScreenshot(page, 'mock-forecast-short');
});

test('cash flow forecast on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openMock(page);
  const nav = page.locator('nav');
  await nav.locator('.nav-top').click();
  await nav.locator('.links').getByText('Forecast', { exact: true }).click();
  await expect(page).toHaveURL(/\/app\/forecast$/);
  await expect(page.getByText('$33,886')).toBeVisible({ timeout: 15_000 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
    .toBeLessThanOrEqual(0);
  await forecastScreenshot(page, 'mock-forecast-phone');
});

test('deleting data on mock data only clears the browser and leaves the sample session', async ({ page }) => {
  const outside = onlyLocalRequests(page);
  await openMock(page);
  await page.goto('/app/delete-data');
  await expect(page.getByText("You're looking at sample data")).toBeVisible();
  // the mock build has Questrade and Ask on, so the list names them
  await expect(page.getByTestId('delete-list')).toContainText('Questrade');
  await expect(page.getByTestId('delete-list')).toContainText('questions');
  await screenshot(page, 'mock-delete-page');

  await page.getByTestId('delete-confirm').fill('delete');
  await page.getByTestId('delete-submit').click();
  await expect(page.getByRole('heading', { name: 'Your data is deleted' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('wealthforynab'))).toBeNull();
  expect(outside, 'requests outside the app').toEqual([]);
});
