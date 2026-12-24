import { expect, type Page, test } from '@playwright/test';
import { saveRun } from '../../src/save/run.ts';
import { openLayer, PLANS, startOf } from '../../src/sim/realm/layers.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { FEW_PICTURES, mine, open, player, playing, use } from './helpers.ts';

test.use({ viewport: { width: 640, height: 360 } });

/** Puts the hero somewhere and waits until the surroundings are built. */
const go = (page: Page, x: number, z: number) =>
  page.evaluate(([gx, gz]) => window.__cd?.go(gx, gz), [x, z] as const);

const gold = (page: Page) => page.evaluate(() => window.__cd?.game.world.player.gold);

test('a new game: walk, open a chest, read the map, rest, and find everything again after closing', async ({
  page,
}) => {
  const problems = await open(page, FEW_PICTURES);
  await mine(page);
  await expect(page.getByText('Old Adit').first()).toBeVisible();
  const before = await player(page);
  await page.keyboard.down('KeyD');
  await expect.poll(async () => (await player(page)).x - before.x, { timeout: 15_000 }).toBeGreaterThan(0.5);
  await page.keyboard.up('KeyD');

  await go(page, 9.4, 35.2);
  await expect(page.getByText('Open', { exact: false }).first()).toBeVisible();
  await page.keyboard.press('KeyF');
  await expect.poll(() => gold(page), { timeout: 15_000 }).toBeGreaterThan(10);

  await page.keyboard.press('KeyM');
  await expect(page.getByRole('img', { name: 'Map' })).toBeVisible();
  await expect(page.getByText('Chests 1 / 21')).toBeVisible();
  await page.keyboard.press('KeyM');
  await playing(page);

  await page.evaluate(() => {
    const p = window.__cd?.game.world.player;
    if (p) p.gold = 60;
  });
  await go(page, 10.6, 15.8);
  await use(page, 'Entrance Camp');
  await page.getByRole('button', { name: 'Sharpen the blade' }).click();
  await expect.poll(() => gold(page)).toBe(20);
  await page.keyboard.press('Escape');
  await playing(page);

  // Closing the page is enough: nothing has to be saved by hand.
  await page.reload({ waitUntil: 'commit' });
  await page.getByRole('button', { name: 'Continue' }).click({ timeout: 100_000 });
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

for (const { layer, name } of [
  { layer: 2, name: 'Frost Caverns' },
  { layer: 3, name: 'Lava Chambers' },
  { layer: 4, name: 'Enchanted Jungle' },
  { layer: 5, name: 'Origin of the Curse' },
])
  test(`a saved game in the ${name} goes on after the page was closed`, async ({ page }) => {
    // Written down beforehand, so the page opens in the depths and nowhere else.
    const slots: [string, string][] = [];
    const { camp, x, z } = startOf(layer);
    const run = {
      ...newRun(7, false, camp, x, z),
      layer,
      entered: true,
      fogs: { [PLANS[layer - 1].id]: 'AAAA' },
    };
    saveRun(
      { read: () => null, write: (k, v) => slots.push([`cursed-depths:${k}`, v]), remove: () => {} },
      run,
    );
    await page.addInitScript((all) => {
      for (const [k, v] of all) if (!localStorage.getItem(k)) localStorage.setItem(k, v);
    }, slots);
    const problems = await open(page, FEW_PICTURES);
    await page.getByRole('button', { name: 'Continue' }).click();
    await playing(page);
    const at = await page.evaluate(() => {
      const world = window.__cd?.game.world;
      return { layer: world?.layer, x: world?.player.x, seed: world?.seed };
    });
    expect(at).toEqual({ layer, x, seed: 7 });
    expect(problems).toEqual([]);
  });

test('a game that has waited behind the Ancient Root since 0.8 goes on in the last layer', async ({
  page,
}) => {
  const { realm } = openLayer(4).map;
  const [ex, ez] = realm?.exit ?? [0, 0];
  const slots: [string, string][] = [];
  const run = {
    ...newRun(7, false, startOf(4).camp, ex, ez + 1.6),
    layer: 4,
    entered: true,
    // This is what 0.8 wrote down behind the last boss there was.
    finished: true,
    gates: realm?.gates.map((g) => g.id) ?? [],
    bosses: { ancientRoot: { tries: 3, won: true, time: 200, paid: true, taken: true } },
  };
  const write = (k: string, v: string): void => {
    slots.push([`cursed-depths:${k}`, JSON.stringify({ ...JSON.parse(v), version: 4 })]);
  };
  saveRun({ read: () => null, write, remove: () => {} }, run);
  await page.addInitScript((all) => {
    for (const [k, v] of all) if (!localStorage.getItem(k)) localStorage.setItem(k, v);
  }, slots);
  const problems = await open(page, FEW_PICTURES);
  await page.getByRole('button', { name: 'Continue' }).click();
  await playing(page);
  await expect(page.getByText('Climb down')).toBeVisible({ timeout: 15_000 });
  await expect(async () => {
    const screen = await page.evaluate(() => window.__cd?.ui.getState().screen);
    if (screen === 'playing') await page.keyboard.press('KeyF');
    await expect(page.getByText('Climb down')).toBeHidden({ timeout: 4_000 });
  }).toPass({ timeout: 40_000 });
  const where = () =>
    page.evaluate(() => {
      const { world } = window.__cd?.game ?? {};
      return { layer: world?.layer, finished: world?.realm?.finished };
    });
  await expect.poll(where, { timeout: 90_000 }).toEqual({ layer: 5, finished: false });
  await playing(page);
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
  await mine(page);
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
  await mine(page, true);
  await fall();
  await page.getByRole('button', { name: 'Back to the title' }).click();
  await expect(page.getByRole('button', { name: 'New game' })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: 'Continue' })).toBeHidden();
  expect(problems).toEqual([]);
});

test('a lost graphics card pauses the game and the picture comes back', async ({ page }) => {
  await open(page);
  await mine(page);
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

/** Lights every fire, wins every special fight, walks through every place and beats the boss. */
const tour = (page: Page, layer: number) =>
  page.evaluate(async (at) => {
    const cd = window.__cd;
    if (!cd) throw new Error('no test access');
    await cd.begin(false, 7, at);
    const { world } = cd.game;
    const { realm } = world;
    if (!realm) throw new Error('no realm');
    world.cheats.godMode = true;
    // A hero without equipment would need minutes for one fight down there.
    world.cheats.oneHitKills = at > 1;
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
      for (let k = 0; k < pixels.length; k += 4) sum += pixels[k] + pixels[k + 2];
      darkest = Math.min(darkest, sum / (w * h * 2));
    }
    // The hall of the boss was the last place, so the fight has begun.
    const [boss] = realm.bosses;
    await cd.go(boss.spot.x, boss.spot.z + 5);
    if (boss.body) boss.body.health = 30;
    // The last one has to be put to rest as well.
    cd.bot(realm.data.exit ? 60 : 240, { until: () => boss.phase === 'won' });
    cd.bot(realm.data.exit ? 3 : 8, { fight: false, until: () => cd.ui.getState().screen === 'opening' });
    // The way down as a player takes it: the seal, the last gate, the exit behind it.
    const press = async (x: number, z: number) => {
      await cd.go(x, z);
      cd.use();
      cd.bot(1.5, { fight: false });
    };
    if (realm.data.exit) await press(boss.seal.x, boss.seal.z + 1);
    const gate = realm.gates.find((g) => g.spot.id.startsWith('gate-grave'));
    if (gate) await press(gate.spot.x, gate.spot.z + 1.6);
    let squares: boolean | undefined;
    if (realm.data.exit) {
      const [ex, ez] = realm.data.exit;
      await cd.go(ex, ez + 1.5);
      squares = cd.game.view.stage.world?.covers(ex, ez + 1.5);
      cd.use();
      cd.bot(0.2, { fight: false });
    }
    return {
      darkest,
      fallen: fallen.length,
      places: realm.visited.size,
      cold: realm.camps.filter((c) => !c.done).length,
      boss: boss.phase,
      gate: gate?.done,
      screen: cd.ui.getState().screen,
      squares,
    };
  }, layer);

test('through the Old Mine, past the Foreman, down to the ice and back up again', async ({ page }) => {
  // Two worlds in one test.
  test.setTimeout(360_000);
  const problems = await open(page, '?manual');
  const result = await tour(page, 1);
  expect(result).toMatchObject({
    places: 10,
    cold: 0,
    boss: 'won',
    gate: true,
    screen: 'passage',
    squares: true,
  });
  expect(result.fallen).toBe(3);
  expect(result.darkest).toBeGreaterThan(10);
  const trip = await page.evaluate(async () => {
    const cd = window.__cd;
    if (!cd) throw new Error('no test access');
    const { game } = cd;
    const seen = [];
    await cd.settle();
    for (const camp of ['camp-foreman', 'camp-landing']) {
      const { world } = game;
      seen.push({
        layer: world.layer,
        won: world.realm?.bosses[0].record.won,
        level: world.player.growth.charLevel,
      });
      if (world.layer === 2) {
        // The first fire below has to be found before anybody can travel back to it.
        const fire = world.realm?.camps.find((c) => c.spot.id === 'camp-landing')?.spot;
        if (!fire) throw new Error('no fire');
        await cd.go(fire.x, fire.z + 1.7);
        cd.use();
        cd.bot(0.5, { fight: false });
        game.resume();
      }
      game.travel(camp);
      await cd.settle();
    }
    seen.push({ layer: game.world.layer, screen: cd.ui.getState().screen });
    return seen;
  });
  expect(trip[0]).toMatchObject({ layer: 2, won: false });
  expect(trip[1]).toMatchObject({ layer: 1, won: true, level: trip[0].level });
  expect(trip[2]).toMatchObject({ layer: 2, screen: 'playing' });
  expect(problems).toEqual([]);
});

test('through the Frost Caverns and past the Frost Warden: no errors, never a black picture', async ({
  page,
}) => {
  const problems = await open(page, '?manual');
  const result = await tour(page, 2);
  expect(result).toMatchObject({
    places: 10,
    cold: 0,
    boss: 'won',
    gate: true,
    screen: 'passage',
    squares: true,
  });
  expect(result.fallen).toBe(3);
  expect(result.darkest).toBeGreaterThan(10);
  expect(problems).toEqual([]);
});

test('through the Lava Chambers and past the Flame Colossus: no errors, never a black picture', async ({
  page,
}) => {
  const problems = await open(page, '?manual');
  const result = await tour(page, 3);
  expect(result).toMatchObject({
    places: 10,
    cold: 0,
    boss: 'won',
    gate: true,
    screen: 'passage',
    squares: true,
  });
  expect(result.fallen).toBe(3);
  expect(result.darkest).toBeGreaterThan(10);
  expect(problems).toEqual([]);
});

test('through the Enchanted Jungle and past the Ancient Root: no errors, never a black picture', async ({
  page,
}) => {
  const problems = await open(page, '?manual');
  const result = await tour(page, 4);
  expect(result).toMatchObject({
    places: 10,
    cold: 0,
    boss: 'won',
    gate: true,
    screen: 'passage',
    squares: true,
  });
  expect(result.fallen).toBe(3);
  expect(result.darkest).toBeGreaterThan(10);
  expect(problems).toEqual([]);
});

test('through the Origin of the Curse and past the Unquiet One: the end of the story begins', async ({
  page,
}) => {
  const problems = await open(page, '?manual');
  const result = await tour(page, 5);
  expect(result).toMatchObject({ places: 10, cold: 0, boss: 'won', screen: 'opening' });
  expect(result.fallen).toBe(3);
  expect(result.darkest).toBeGreaterThan(6);
  await expect(page.getByText('The last seal lies where it was taken from.')).toBeVisible();
  expect(problems).toEqual([]);
});
