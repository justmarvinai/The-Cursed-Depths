import { expect, type Page } from '@playwright/test';
import { TEXT } from '../../src/content/text/en.ts';

/** Small and simple, because the test machine draws without a graphics card. */
const FAST = JSON.stringify({ version: 1, data: { quality: 'low', master: 0.5 } });

/** Without a graphics card one picture can take over a second. These tests are about keys and menus. */
export const FEW_PICTURES = '?draw=5';

/** Most sound cards run at 48000. The test machine itself has 44100, which once hid a serious error. */
export async function soundCard(page: Page, rate: number): Promise<void> {
  await page.addInitScript((sampleRate) => {
    const Real = window.AudioContext;
    window.AudioContext = class extends Real {
      constructor(options?: AudioContextOptions) {
        super({ ...options, sampleRate });
      }
    };
  }, rate);
}

export async function open(page: Page, query = '', rate = 48_000): Promise<string[]> {
  await soundCard(page, rate);
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text());
  });
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('request', (r) => {
    if (!/^(http:\/\/localhost|blob:|data:)/.test(r.url())) problems.push(`outside request: ${r.url()}`);
  });
  await page.addInitScript((settings) => {
    if (!localStorage.getItem('cursed-depths:settings'))
      localStorage.setItem('cursed-depths:settings', settings);
  }, FAST);
  await page.goto(`/${query}`, { waitUntil: 'commit' });
  await expect(page.getByRole('button', { name: 'New game' })).toBeVisible({ timeout: 100_000 });
  return problems;
}

export const player = (page: Page) =>
  page.evaluate(() => {
    const p = window.__cd?.game.world.player;
    if (!p) throw new Error('no test access');
    return { x: p.x, z: p.z, state: p.state, health: p.health, most: p.maxHealth, dash: p.dashCooldown };
  });

export const playing = (page: Page) =>
  expect
    .poll(() => page.evaluate(() => window.__cd?.ui.getState().screen), { timeout: 40_000 })
    .toBe('playing');

/** A new game through the menu: how it is played, and somebody who looks as the creator suggests. */
export async function newGame(page: Page, way: 'Wanderer' | 'One life'): Promise<void> {
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: way }).click();
  await page
    .getByRole('dialog', { name: TEXT.hero.creator.title })
    .getByRole('button', { name: /^Go down/ })
    .click();
}

/** A new game at the first camp. The village before it has a test of its own. */
export async function mine(page: Page, hard = false): Promise<void> {
  await page.evaluate((h) => window.__cd?.begin(h), hard);
  await playing(page);
}

/** Waves in a small room, chosen in the title menu. */
export async function practice(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Practice' }).click();
  await page.getByRole('button', { name: 'Knight' }).click();
  await playing(page);
}

/** Uses what is next to the hero. Right after a jump the key can come too early, so it is pressed again. */
export async function use(page: Page, heading: string): Promise<void> {
  await expect(async () => {
    const screen = await page.evaluate(() => window.__cd?.ui.getState().screen);
    if (screen === 'playing') await page.keyboard.press('KeyF');
    await expect(page.getByRole('heading', { name: heading })).toBeVisible({ timeout: 4_000 });
  }).toPass({ timeout: 40_000 });
}
