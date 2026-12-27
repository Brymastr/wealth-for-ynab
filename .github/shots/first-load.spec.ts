import { test, type Page, type CDPSession } from '@playwright/test';
import * as fs from 'node:fs';
import { openHorizon, openNetWorth, useDummyBackend } from './fixtures';

// Throwaway: screenshots and load timings for the first-load PR.
const ref = process.env.SHOT_REF ?? 'x';
fs.mkdirSync('shots', { recursive: true });
test.setTimeout(240_000);

// The landing chart's numbers are random; a seeded Math.random makes before and after draw the same ones.
async function seedRandom(page: Page) {
  await page.addInitScript(() => {
    let seed = 42;
    Math.random = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
  });
}

const sizes = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'phone', width: 390, height: 844 },
];

for (const look of [
  { name: 'current', ui: 'current' },
  { name: 'horizon', ui: 'new' },
]) {
  for (const size of sizes) {
    test(`landing ${look.name} ${size.name}`, async ({ page }) => {
      await seedRandom(page);
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.goto(`/?ui=${look.ui}`);
      await page.locator('#header-line-graph').waitFor();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `shots/${ref}-landing-${look.name}-${size.name}.png` });
    });
  }
}

for (const size of sizes) {
  test(`app current ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await openNetWorth(page);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `shots/${ref}-app-current-${size.name}.png` });
  });
  test(`app horizon ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await openHorizon(page);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `shots/${ref}-app-horizon-${size.name}.png` });
  });
}

// Timings on a throttled phone-like connection (Slow 4G: 150 ms latency, 1.6 Mbps down) and a 4x slower CPU,
// with an empty cache each run. Five runs each; the median is reported.
async function throttle(page: Page): Promise<CDPSession> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  return cdp;
}

async function metrics(page: Page, readyMs: number) {
  return page.evaluate(ready => {
    const paint = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? -1;
    const scripts = performance
      .getEntriesByType('resource')
      .filter(entry => (entry as PerformanceResourceTiming).initiatorType === 'script' || entry.name.endsWith('.js'))
      .map(entry => entry as PerformanceResourceTiming);
    const jsBytes = scripts.reduce((sum, entry) => sum + entry.decodedBodySize, 0);
    return { fcp: Math.round(paint), ready: Math.round(ready), jsFiles: scripts.length, jsKB: Math.round(jsBytes / 1024) };
  }, readyMs);
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const results: Record<string, unknown> = {};

test('timing', async ({ browser }) => {
  const runs = 5;
  const landing: Awaited<ReturnType<typeof metrics>>[] = [];
  const app: Awaited<ReturnType<typeof metrics>>[] = [];
  for (let i = 0; i < runs; i++) {
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      await seedRandom(page);
      await throttle(page);
      const start = Date.now();
      await page.goto('/');
      await page.locator('#header-line-graph').waitFor();
      await page.getByRole('heading', { name: /Discover your/ }).waitFor();
      const ready = Date.now() - start;
      await page.waitForTimeout(300);
      landing.push(await metrics(page, ready));
      await context.close();
    }
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      await useDummyBackend(page);
      await throttle(page);
      const start = Date.now();
      await page.goto('/app');
      await page.getByText('Sample Household Plan').waitFor({ timeout: 120_000 });
      const ready = Date.now() - start;
      app.push(await metrics(page, ready));
      await context.close();
    }
  }
  const summary = (list: typeof landing) => ({
    fcpMs: median(list.map(m => m.fcp)),
    readyMs: median(list.map(m => m.ready)),
    jsFiles: median(list.map(m => m.jsFiles)),
    jsKB: median(list.map(m => m.jsKB)),
    runs: list,
  });
  results.landing = summary(landing);
  results.app = summary(app);
  fs.writeFileSync(`shots/${ref}-timing.json`, JSON.stringify(results, null, 2));
});
