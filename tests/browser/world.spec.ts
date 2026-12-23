import { expect, type Page, test } from '@playwright/test';
import { FEW_PICTURES, open, player, playing } from './helpers.ts';

test.use({ viewport: { width: 640, height: 360 } });

/** With the keyboard alone: the first entry of every menu is ready. */
async function newGame(page: Page, hard = false): Promise<void> {
  await page.getByRole('button', { name: 'New game' }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: hard ? 'One life' : 'Wanderer' }).focus();
  await page.keyboard.press('Enter');
  await playing(page);
}

/** Puts the hero somewhere and waits until the surroundings are built. */
const go = (page: Page, x: number, z: number) =>
  page.evaluate(([gx, gz]) => window.__cd?.go(gx, gz), [x, z] as const);

const gold = (page: Page) => page.evaluate(() => window.__cd?.game.world.player.gold);

test('a new game: walk, open a chest, read the map, rest, and find everything again after closing', async ({
  page,
}) => {
  const problems = await open(page, FEW_PICTURES);
  await newGame(page);
  await expect(page.getByText('Old Adit').first()).toBeVisible();
  const before = await player(page);
  await page.keyboard.down('KeyD');
  await expect.poll(async () => (await player(page)).x - before.x, { timeout: 15_000 }).toBeGreaterThan(0.5);
  await page.keyboard.up('KeyD');

  await go(page, 9.4, 35.2);
  await expect(page.getByText('Open', { exact: false }).first()).toBeVisible();
  await page.keyboard.press('KeyE');
  await expect.poll(() => gold(page), { timeout: 15_000 }).toBeGreaterThan(10);

  await page.keyboard.press('KeyM');
  await expect(page.getByRole('img', { name: 'Map' })).toBeVisible();
  await expect(page.getByText('Chests 1 / 20')).toBeVisible();
  await page.keyboard.press('KeyM');
  await playing(page);

  await page.evaluate(() => {
    const p = window.__cd?.game.world.player;
    if (p) p.gold = 60;
  });
  await go(page, 10.6, 15.8);
  await page.keyboard.press('KeyE');
  await expect(page.getByRole('heading', { name: 'Entrance Camp' })).toBeVisible();
  await page.getByRole('button', { name: 'Sharpen the blade' }).click();
  await expect.poll(() => gold(page)).toBe(20);
  await page.keyboard.press('Escape');
  await playing(page);

  // Closing the page is enough: nothing has to be saved by hand.
  await page.reload({ waitUntil: 'commit' });
  await page.getByRole('button', { name: 'Continue' }).click({ timeout: 60_000 });
  await playing(page);
  const after = await page.evaluate(() => {
    const world = window.__cd?.game.world;
    return {
      gold: world?.player.gold,
      blade: world?.realm?.upgrades.blade,
      chest: world?.realm?.chests.filter((c) => c.done).length,
      x: world?.player.x,
    };
  });
  expect(after).toMatchObject({ gold: 20, blade: 1, chest: 1 });
  expect(Math.abs((after.x ?? 0) - 10.6)).toBeLessThan(1);
  expect(problems).toEqual([]);
});

test('death: a wanderer wakes at the last fire, one life is really over', async ({ page }) => {
  const problems = await open(page, FEW_PICTURES);
  const fall = async () => {
    await go(page, 40, 24);
    await page.evaluate(() => {
      const world = window.__cd?.game.world;
      if (!world) return;
      world.player.gold = 100;
      world.player.health = 1;
      world.bombs.drop(world, world.player.x, world.player.z);
    });
    await expect(page.getByRole('heading', { name: 'You have fallen' })).toBeVisible({ timeout: 45_000 });
  };
  await newGame(page);
  await fall();
  await expect(page.getByText('The mine keeps 25 gold.')).toBeVisible();
  await page.waitForTimeout(600);
  await page.keyboard.press('KeyR');
  await playing(page);
  expect(await gold(page)).toBe(75);
  const at = await player(page);
  expect(at.health).toBe(at.most);
  expect(Math.hypot(at.x - 10.6, at.z - 13.8)).toBeLessThan(3);

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Leave the mine' }).click();
  await newGame(page, true);
  await fall();
  await page.getByRole('button', { name: 'Back to the title' }).click();
  await expect(page.getByRole('button', { name: 'New game' })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: 'Continue' })).toBeHidden();
  expect(problems).toEqual([]);
});

test('a lost graphics card pauses the game and the picture comes back', async ({ page }) => {
  await open(page);
  await newGame(page);
  await page.evaluate(() => {
    const gl = window.__cd?.game.view.stage.renderer.getContext();
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  });
  const lost = () => page.evaluate(() => window.__cd?.game.view.stage.renderer.getContext().isContextLost());
  await expect.poll(lost, { timeout: 45_000 }).toBe(false);
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible({ timeout: 45_000 });
  await page.keyboard.press('Escape');
  const before = await page.evaluate(() => window.__cd?.game.world.time ?? 0);
  await expect.poll(() => page.evaluate(() => window.__cd?.game.world.time)).toBeGreaterThan(before);
});

test('through all nine places and down to the shaft: no errors, never a black picture', async ({ page }) => {
  const problems = await open(page, '?manual');
  const result = await page.evaluate(async () => {
    const cd = window.__cd;
    if (!cd) throw new Error('no test access');
    await cd.begin();
    const { world } = cd.game;
    const { realm } = world;
    if (!realm) throw new Error('no realm');
    world.cheats.godMode = true;
    const gl = cd.game.view.stage.renderer.getContext();
    const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
    const pixels = new Uint8Array(w * h * 4);
    let darkest = 255;
    const fallen: string[] = [];
    for (const { spot } of realm.camps) {
      await cd.go(spot.x, spot.z + 1.7);
      cd.use();
      cd.bot(0.5, { fight: false });
      cd.game.resume();
    }
    for (const a of realm.ambushes) {
      await cd.go(a.spot.x, a.spot.z + 1.5);
      cd.bot(90, { until: () => a.phase === 'won' });
      if (a.phase === 'won') fallen.push(a.spot.id);
    }
    for (const p of realm.data.places) {
      const [x0, z0, x1, z1] = p.area;
      await cd.go((x0 + x1) / 2, (z0 + z1) / 2);
      cd.play(1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      let sum = 0;
      for (let k = 0; k < pixels.length; k += 4) sum += pixels[k];
      darkest = Math.min(darkest, sum / (w * h));
    }
    const [ex, ez] = realm.data.exit;
    await cd.go(ex, ez + 2.4);
    cd.use();
    cd.bot(0.2, { fight: false });
    return {
      darkest,
      fallen,
      places: realm.visited.size,
      fires: realm.camps.filter((c) => c.done).length,
      screen: cd.ui.getState().screen,
      squares: cd.game.view.stage.world?.covers(ex, ez),
    };
  });
  expect(result).toMatchObject({ places: 9, fires: 5, screen: 'ending', squares: true });
  expect(result.fallen).toHaveLength(3);
  expect(result.darkest).toBeGreaterThan(10);
  expect(problems).toEqual([]);
});
