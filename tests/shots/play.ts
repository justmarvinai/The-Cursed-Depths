import { chromium } from 'playwright';

/**
 * Pictures of the real game at an exact moment. The clock stands still between steps.
 * node tests/shots/play.ts <size> <name>=<script> [<name>=<script> ...]
 * Each script runs in the page with `cd` as the test access, then a picture is taken.
 */
const [size, ...jobs] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const base = process.env.SHOT_URL ?? 'http://localhost:5199/';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height } });
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') console.log(`[${m.type()}]`, m.text().slice(0, 600));
});
page.on('pageerror', (e) => console.log('[page error]', e.message));
const start = Date.now();
await page.goto(`${base}?manual&${process.env.SHOT_QUERY ?? ''}`, { waitUntil: 'commit' });
await page.waitForFunction(() => window.__cd && window.__cd.ui.getState().screen !== 'loading', undefined, {
  timeout: 100_000,
});
console.log('loaded', Date.now() - start, 'ms', await page.evaluate(() => window.__cd?.ui.getState().error));
for (const job of jobs) {
  const cut = job.indexOf('=');
  const t = Date.now();
  // Scripts may wait for things: `await cd.go(20, 30)`.
  const result = await page.evaluate(
    (code) => new Function('cd', `return (async () => { ${code} })()`)(window.__cd),
    job.slice(cut + 1),
  );
  await page.waitForTimeout(400);
  await page.screenshot({ path: job.slice(0, cut), timeout: 90_000 });
  console.log(job.slice(0, cut), Date.now() - t, 'ms', result ?? '');
}
await browser.close();
