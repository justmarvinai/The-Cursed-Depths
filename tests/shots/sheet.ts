import { chromium } from 'playwright';
import { DRAWINGS } from '../../src/ui/forge/drawings.ts';

/**
 * All pictures of the interface on one sheet.
 * node tests/shots/sheet.ts <file.png> [zoom] [part of a name]
 */
const [file, zoom = '1', part = ''] = process.argv.slice(2);
const figures = Object.entries(DRAWINGS)
  .filter(([name]) => name.toLowerCase().includes(part.toLowerCase()))
  .map(([name, draw]) => {
    const code = draw();
    const kilobytes = (code.length / 1024).toFixed(1);
    return `<figure><img style="zoom:${zoom}" src="data:image/svg+xml,${encodeURIComponent(code)}"><figcaption>${name}, ${kilobytes} KB</figcaption></figure>`;
  });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.setContent(
  `<style>body{margin:0;padding:12px;display:flex;flex-wrap:wrap;gap:14px;align-items:center;font:12px sans-serif;color:#a99;background:linear-gradient(#14100f,#3a0d0f 70%,#701012)}figure{margin:0;text-align:center}</style>${figures.join('')}`,
);
await page.screenshot({ path: file, fullPage: true });
await browser.close();
