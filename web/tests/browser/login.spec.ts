import { test, expect, fixTheDate, screenshot } from './fixtures';

// Signing in has two hand-offs in the browser: /login sends you to YNAB, and YNAB sends you back to /login
// with the session in the address's fragment. Neither should wait on a timer: they used to sit for 1 and 1.5
// seconds.

// The dummy data backend with no session yet, so /login runs as it does on a real sign-in but /app then
// reads sample data instead of calling the API.
const signedOut = {
  session: { token: null, expiration: null },
  backend: { active: 'dummy', previous: 'none' },
  settings: { brynab: false, dummy: true, debug: false },
};

test('coming back from YNAB opens the app straight away', async ({ page }) => {
  await fixTheDate(page);
  await page.addInitScript(state => {
    if (!localStorage.getItem('wealthforynab')) localStorage.setItem('wealthforynab', JSON.stringify(state));
  }, signedOut);

  const expiration = Date.now() + 24 * 60 * 60 * 1000;
  const started = Date.now();
  await page.goto(`/login#sessionToken=browser-check&sessionExpiration=${expiration}`);
  await expect(page).toHaveURL(/\/app$/, { timeout: 1000 });
  const ms = Date.now() - started;
  console.log(`login hand-off to /app took ${ms} ms`);

  // the session is out of the address bar, and stored
  expect(page.url()).not.toContain('sessionToken');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('wealthforynab') ?? '{}'));
  expect(stored.session?.token).toBe('browser-check');
  await screenshot(page, 'login-handoff');
});

test('/login sends you to YNAB straight away', async ({ page }) => {
  await page.route('**/auth/ynab/login', route =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<p>YNAB sign-in</p>' }),
  );

  const started = Date.now();
  const toYnab = page.waitForRequest(request => request.url().includes('/auth/ynab/login'), {
    timeout: 1000,
  });
  await page.goto('/login');
  await toYnab;
  console.log(`/login to the YNAB sign-in took ${Date.now() - started} ms`);
});
