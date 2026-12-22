/**
 * Takes screenshots of the running dev server.
 * Usage: node tests/shots/shots.ts out.png "view=hero" [width height] [more triples ...]
 * Several shots: separate them with "--".
 */
import { chromium } from '@playwright/test';

const base = process.env.SHOT_URL ?? 'http://localhost:5199/';
const jobs = process.argv
  .slice(2)
  .join('\n')
  .split('\n--\n')
  .map((j) => j.split('\n'))
  .filter((j) => j[0]);
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
await Promise.all(
  jobs.map(async ([out, query = '', w = '1600', h = '900']) => {
    const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) } });
    page.on('console', (m) => {
      if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()))
        console.log(`[${out.split('/').pop()}] ${m.text().slice(0, 1200)}`);
    });
    page.on('pageerror', (e) => console.log(`[error] ${(e.stack ?? e.message).slice(0, 800)}`));
    const start = Date.now();
    await page.goto(`${base}?${query}`, { waitUntil: 'commit' });
    await page.waitForFunction(() => document.title.startsWith('ready'), null, { timeout: 55_000 });
    await page.screenshot({ path: out, timeout: 30_000 });
    console.log(`${out} ${Date.now() - start} ms ${await page.title()}`);
    await page.close();
  }),
);
await browser.close();
