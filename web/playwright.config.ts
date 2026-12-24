import { defineConfig, devices } from '@playwright/test';

// Browser checks, in Chromium, with no YNAB login or API.
// - "prod" opens the production build (dist, vite preview on 4173) with the dummy data backend switched on in
//   localStorage, and checks that the /mock page isn't in it.
// - "mock" opens the mock data build (dist-mock, on 4174) through its /mock page.
// Run `npm run build && npm run build:mock` first, then `npm run test:browser`.
// Screenshots go to tests/browser/screenshots; PR checks upload them as an artifact.
const prodPort = 4173;
const mockPort = 4174;
const desktop = { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } };

export default defineConfig({
  testDir: './tests/browser',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    viewport: { width: 1280, height: 800 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'prod',
      testIgnore: /(^|[\\/])mock\.spec\.ts$/,
      use: { ...desktop, baseURL: `http://localhost:${prodPort}` },
    },
    {
      name: 'mock',
      testMatch: /(^|[\\/])mock\.spec\.ts$/,
      use: { ...desktop, baseURL: `http://localhost:${mockPort}` },
    },
  ],
  webServer: [
    {
      command: `npm run preview -- --port ${prodPort} --strictPort`,
      url: `http://localhost:${prodPort}`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      // Vite allows one preview per project unless told otherwise; this second one serves a different folder.
      command: `npm run preview -- --outDir dist-mock --port ${mockPort} --strictPort --bypass-lock`,
      url: `http://localhost:${mockPort}`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
});
