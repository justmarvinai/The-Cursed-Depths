import { expect, type Page, test } from '@playwright/test';
import { FEW_PICTURES, mine, open, playing, use } from './helpers.ts';

test.use({ viewport: { width: 640, height: 360 } });

const hero = (page: Page) =>
  page.evaluate(() => {
    const p = window.__cd?.game.world.player;
    if (!p) throw new Error('no test access');
    const { kit, growth, gold } = p;
    return {
      ...{ hero: kit.hero, body: kit.look.body, weapon: kit.gear.weapon, chest: kit.gear.chest },
      ...{ scraps: kit.scraps, cores: kit.cores, owned: [...kit.owned], gold },
      vitality: growth.attributes.vitality,
    };
  });

test('somebody of their own: class, body and face, chosen before the first step', async ({ page }) => {
  const problems = await open(page, FEW_PICTURES);
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Wanderer' }).click();
  const creator = page.getByRole('dialog', { name: 'Who goes down there?' });
  await expect(creator).toBeVisible();
  // Everything fits into the smallest window.
  const box = await creator.boundingBox();
  expect(box?.width).toBeLessThanOrEqual(640);
  expect(box?.height).toBeLessThanOrEqual(360);
  await creator.getByRole('button', { name: /^Viking/ }).click();
  await creator.getByRole('group', { name: 'Body' }).getByRole('button', { name: 'Female' }).click();
  await creator.getByRole('button', { name: 'Hair: the next one' }).click();
  await creator.getByRole('button', { name: /^Go down/ }).click();
  await expect(page.getByRole('button', { name: 'Skip' })).toBeVisible({ timeout: 40_000 });
  expect(await hero(page)).toMatchObject({ hero: 'viking', body: 'female' });
  expect(problems).toEqual([]);
});

test('work on the gear at a fire, spend a point, and keep everything after closing', async ({ page }) => {
  const problems = await open(page, FEW_PICTURES);
  await mine(page);
  // The developer menu brings scraps, cores and a level.
  await page.evaluate(async () => {
    const cd = window.__cd;
    const camp = cd?.game.world.realm?.camps[0].spot;
    if (!cd || !camp) throw new Error('no fire');
    const { kit } = cd.game.world.player;
    kit.scraps = 40;
    kit.cores = 1;
    await cd.go(camp.x, camp.z + 1.6);
  });
  await page.keyboard.press('F1');
  await page.getByRole('button', { name: '+1 level' }).click();
  await page.keyboard.press('F1');
  await use(page, 'Entrance Camp');
  const bench = page.getByRole('region', { name: 'Work on your gear' });
  const sword = bench.getByRole('button', { name: /sword/i });
  await sword.click();
  await expect.poll(async () => (await hero(page)).weapon).toEqual({ tier: 1, rank: 1 });
  await sword.click();
  await expect.poll(async () => (await hero(page)).weapon).toEqual({ tier: 1, rank: 2 });
  // Not enough scraps for a third step, and the screen says how many are missing.
  const { scraps } = await hero(page);
  expect(scraps).toBeLessThan(40);
  await expect(bench.getByText(/more scraps?/)).toBeVisible();

  // From the fire into the pack, where a point waits.
  await page.keyboard.press('KeyE');
  const sheet = page.getByRole('dialog', { name: 'Equipment' });
  await expect(sheet).toBeVisible();
  await sheet.getByRole('button', { name: /Vitality/ }).click();
  await expect.poll(async () => (await hero(page)).vitality).toBe(1);
  await page.keyboard.press('KeyE');
  await page.keyboard.press('Escape');
  await playing(page);

  // Every time the pack is opened the hero stands in it again, in a picture of the right size.
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press('KeyE');
    await expect(sheet).toBeVisible();
    const sharp = () =>
      page.locator('canvas[title]').evaluate((c: HTMLCanvasElement) => {
        const middle = c
          .getContext('2d')
          ?.getImageData(c.width * 0.35, c.height * 0.3, c.width * 0.3, 1).data;
        const light = Math.max(...(middle ?? [0]).filter((_, k) => k % 4 !== 3));
        // The lowest quality paints a little less. A canvas that was forgotten is only half as high.
        return c.width > c.clientWidth * 0.85 && c.height > c.clientHeight * 0.85 && light > 90;
      });
    await expect.poll(sharp, { timeout: 20_000 }).toBe(true);
    await page.keyboard.press('KeyE');
    await playing(page);
  }

  await page.reload({ waitUntil: 'commit' });
  await page.getByRole('button', { name: 'Continue' }).click({ timeout: 100_000 });
  await playing(page);
  expect(await hero(page)).toMatchObject({ weapon: { tier: 1, rank: 2 }, vitality: 1, scraps });
  expect(problems).toEqual([]);
});

test('the trader sells parts and silly things, and somebody wears one of them', async ({ page }) => {
  const problems = await open(page, FEW_PICTURES);
  await page.evaluate(() => window.__cd?.begin(false, 7, 1, 2));
  await playing(page);
  await page.evaluate(async () => {
    const cd = window.__cd;
    const spot = cd?.game.world.realm?.trader?.spot;
    if (!cd || !spot) throw new Error('no trader');
    cd.game.world.player.gold = 5000;
    await cd.go(spot.x, spot.z + 2);
  });
  await use(page, 'The Trader');
  const before = await hero(page);
  const panel = page.getByRole('dialog', { name: 'The Trader' });
  await panel.getByRole('button', { name: /scraps/i }).click();
  await expect.poll(async () => (await hero(page)).scraps).toBeGreaterThan(before.scraps);
  const { gold } = await hero(page);
  expect(gold).toBeLessThan(5000);
  const wear = await page.evaluate(() => window.__cd?.game.world.realm?.trader?.wears[0]);
  await panel.locator('[data-wears] button').first().click();
  await expect.poll(async () => (await hero(page)).owned).toContain(wear);
  expect((await hero(page)).gold).toBeLessThan(gold);
  await page.keyboard.press('KeyF');
  await playing(page);
  expect(problems).toEqual([]);
});
