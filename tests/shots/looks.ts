import { chromium } from 'playwright';

/**
 * Pictures of the hero in the niche: `node tests/shots/looks.ts out.png 1600x800 "face:0;face:1,body:female" "close=1&turn=-20"`.
 * `src/app/lookViewer.ts` explains the words. Needs the dev server on port 5199.
 */
const [out, size, looks, more = ''] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height } });
page.on('console', (m) => {
  if (m.type() === 'error') console.log('[error]', m.text().slice(0, 600));
});
page.on('pageerror', (e) => console.log('[page error]', e.message));
await page.goto(`http://localhost:5199/?looks=${encodeURIComponent(looks)}&${more}`, { waitUntil: 'commit' });
await page.waitForFunction(() => document.title === 'ready', undefined, { timeout: 90_000 });
await page.screenshot({ path: out });
await browser.close();
