import { expect, test } from '@playwright/test';
import { FEW_PICTURES, mine, open, playing } from './helpers.ts';

test.use({ viewport: { width: 640, height: 360 } });

test('find a piece, put it on, break one down, raise an attribute, and keep everything after closing', async ({
  page,
}) => {
  const problems = await open(page, FEW_PICTURES);
  await mine(page);

  // The developer menu lays exact pieces in front of the hero.
  const drop = async (piece: string, rarity: string): Promise<void> => {
    await page.getByLabel('Piece', { exact: true }).selectOption({ label: piece });
    await page.getByLabel('Rarity').selectOption(rarity);
    await page.getByRole('button', { name: 'Drop', exact: true }).click();
  };
  await page.keyboard.press('F1');
  await drop('Greatsword', 'rare');
  await drop('Leather Cap', 'common');
  await page.getByRole('button', { name: '+1 level' }).click();
  await page.keyboard.press('F1');
  await page.evaluate(() => {
    const world = window.__cd?.game.world;
    if (!world) throw new Error('no test access');
    // Walking there is tested elsewhere.
    for (const f of world.loot.list) {
      f.x = world.player.x;
      f.z = world.player.z;
    }
  });
  const bag = () => page.evaluate(() => window.__cd?.game.world.player.gear.bag.length);
  await expect.poll(bag, { timeout: 20_000 }).toBe(2);
  await expect(page.getByText('Greatsword').first()).toBeVisible();

  await page.keyboard.press('KeyI');
  const sheet = page.getByRole('dialog', { name: 'Equipment' });
  await expect(sheet).toBeVisible();
  const sword = sheet.getByRole('button', { name: /Greatsword/ });
  await sword.hover();
  await expect(page.getByRole('tooltip')).toContainText('If you wear this');
  await sword.click();
  const hero = () =>
    page.evaluate(() => {
      const p = window.__cd?.game.world.player;
      return {
        weapon: p?.weapon.id,
        strength: p?.growth.attributes.strength,
        gold: p?.gold,
        bag: p?.gear.bag.length,
      };
    });
  // The old sword goes into the bag.
  await expect.poll(hero).toMatchObject({ weapon: 'greatsword', bag: 2, gold: 0 });
  await sheet.getByRole('button', { name: /Strength/ }).click();
  await expect.poll(hero).toMatchObject({ strength: 1 });
  await sheet.getByRole('button', { name: 'Break down common pieces' }).click();
  await sheet.getByRole('button', { name: /^Break down 2 for/ }).click();
  await expect.poll(hero).toMatchObject({ bag: 0 });
  const rich = (await hero()).gold ?? 0;
  expect(rich).toBeGreaterThan(0);
  await page.keyboard.press('KeyI');
  await playing(page);

  // Every time the bag is opened the hero stands in it again, in a picture of the right size.
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press('KeyI');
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
    await page.keyboard.press('KeyI');
    await playing(page);
  }

  await page.reload({ waitUntil: 'commit' });
  await page.getByRole('button', { name: 'Continue' }).click({ timeout: 60_000 });
  await playing(page);
  expect(await hero()).toEqual({ weapon: 'greatsword', strength: 1, gold: rich, bag: 0 });
  expect(problems).toEqual([]);
});

test('the trader sells and buys, and says goodbye', async ({ page }) => {
  const problems = await open(page, FEW_PICTURES);
  await mine(page);
  await page.evaluate(async () => {
    const cd = window.__cd;
    const spot = cd?.game.world.realm?.trader?.spot;
    if (!cd || !spot) throw new Error('no trader');
    cd.game.world.player.gold = 5000;
    await cd.go(spot.x, spot.z + 2);
  });
  await page.keyboard.press('KeyE');
  await expect(page.getByRole('heading', { name: 'The Trader' })).toBeVisible();
  const purse = () =>
    page.evaluate(() => {
      const p = window.__cd?.game.world.player;
      return { gold: p?.gold ?? 0, bag: p?.gear.bag.length };
    });
  const panel = page.getByRole('dialog', { name: 'The Trader' });
  await panel.locator('button[data-rarity]:not([data-rarity=none])').first().click();
  await expect.poll(purse).toMatchObject({ bag: 1 });
  const { gold } = await purse();
  expect(gold).toBeLessThan(5000);
  // What was bought lies in the bag now, after the four goods that are left.
  await panel.locator('button[data-rarity]:not([data-rarity=none])').last().click();
  await expect.poll(purse).toMatchObject({ bag: 0 });
  expect((await purse()).gold).toBeGreaterThan(gold);
  await page.keyboard.press('KeyE');
  await playing(page);
  expect(problems).toEqual([]);
});
