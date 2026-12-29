import { expect, type Locator, type Page, test } from '@playwright/test';
import { saveRun } from '../../src/save/run.ts';
import { openLevel, PLANS } from '../../src/sim/realm/layers.ts';
import { newRun, type RunState } from '../../src/sim/realm/state.ts';
import { FEW_PICTURES, mine, open, player, playing, use } from './helpers.ts';

test.use({ viewport: { width: 640, height: 360 } });

/** Puts the hero somewhere and waits until the surroundings are built. */
const go = (page: Page, x: number, z: number) =>
  page.evaluate(([gx, gz]) => window.__cd?.go(gx, gz), [x, z] as const);

/** Share of a canvas that something was drawn on. */
const painted = (canvas: Locator) =>
  canvas.evaluate((c) => {
    if (!(c instanceof HTMLCanvasElement) || !c.width) return 0;
    const pixels = c.getContext('2d')?.getImageData(0, 0, c.width, c.height).data ?? [];
    let some = 0;
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 40) some++;
    return some / (c.width * c.height);
  });

const gold = (page: Page) => page.evaluate(() => window.__cd?.game.world.player.gold);

test('a new game: walk, open a chest, read the map, rest, and find everything again after closing', async ({
  page,
}) => {
  const problems = await open(page, FEW_PICTURES);
  await mine(page);
  await expect(page.getByText('Old Adit').first()).toBeVisible();
  // Every game has its own mine.
  const { chests, camps, total } = await page.evaluate(() => {
    const data = window.__cd?.game.world.realm?.data;
    const at = (t: { x: number; z: number; turn?: number }) => {
      const a = ((t.turn ?? 0) * Math.PI) / 180;
      return [t.x + Math.sin(a) * 1.2, t.z + Math.cos(a) * 1.2] as const;
    };
    return {
      chests: at(data?.chests.find((c) => c.id === 'chest-adit-south') ?? { x: 0, z: 0 }),
      camps: [data?.camps[0].x ?? 0, (data?.camps[0].z ?? 0) + 1.6] as const,
      total: data?.chests.length,
    };
  });
  const before = await player(page);
  await page.keyboard.down('KeyD');
  await expect.poll(async () => (await player(page)).x - before.x, { timeout: 15_000 }).toBeGreaterThan(0.5);
  await page.keyboard.up('KeyD');

  await go(page, ...chests);
  await expect(page.getByText('Open', { exact: false }).first()).toBeVisible();
  await page.keyboard.press('KeyF');
  await expect.poll(() => gold(page), { timeout: 15_000 }).toBeGreaterThan(10);

  await page.keyboard.press('KeyM');
  await expect(page.getByRole('img', { name: 'Map' })).toBeVisible();
  await expect(page.getByText(`Chests 1 / ${total}`)).toBeVisible();
  // The same key again: the clear map lies over the game, which goes on. A third time, and it is gone.
  await page.keyboard.press('KeyM');
  await playing(page);
  const clear = page.getByRole('img', { name: 'Clear map' });
  await expect(clear).toBeVisible();
  await expect.poll(() => painted(clear)).toBeGreaterThan(0.02);
  await page.keyboard.press('KeyM');
  await expect(clear).toBeHidden();
  await playing(page);
  // Whoever closes the sheet with the other key does not want to see any map.
  await page.keyboard.press('KeyM');
  await page.keyboard.press('Escape');
  await playing(page);
  await expect(clear).toBeHidden();

  await page.evaluate(() => {
    const p = window.__cd?.game.world.player;
    if (p) p.gold = 60;
    if (p) p.kit.scraps = 12;
  });
  await go(page, ...camps);
  await use(page, 'Entrance Camp');
  const blade = () => page.evaluate(() => window.__cd?.game.world.player.kit.gear.weapon.rank);
  await page
    .getByRole('region', { name: 'Work on your gear' })
    .getByRole('button', { name: /sword/i })
    .click();
  await expect.poll(blade).toBe(1);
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
      blade: world?.player.kit.gear.weapon.rank,
      scraps: world?.player.kit.scraps,
      chest: world?.realm?.chests.filter((c) => c.done).length,
      x: world?.player.x,
    };
  });
  expect(after).toMatchObject({ gold: 60, blade: 1, scraps: 0, chest: 1 });
  expect(Math.abs((after.x ?? 0) - camps[0])).toBeLessThan(1);
  expect(problems).toEqual([]);
});

for (const { layer, level, name } of [
  { layer: 2, level: 4, name: 'Enchanted Jungle' },
  { layer: 3, level: 4, name: 'Frost Caverns' },
  { layer: 4, level: 4, name: 'Lava Chambers' },
  { layer: 5, level: 4, name: 'Forgotten Tombs' },
  { layer: 6, level: 1, name: 'Origin of the Curse' },
])
  test(`a saved game in the ${name} goes on after the page was closed`, async ({ page }) => {
    // Written down beforehand, so the page opens in the depths and nowhere else.
    const slots: [string, string][] = [];
    const run = {
      ...newRun(7, false, openLevel(7, layer, level)),
      entered: true,
      fogs: { [`${PLANS[layer - 1].id}-${level}`]: 'AAAA' },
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
      return { layer: world?.layer, level: world?.realm?.level, seed: world?.seed };
    });
    expect(at).toEqual({ layer, level, seed: 7 });
    expect(problems).toEqual([]);
  });

test('every level has a map, also those that are no round number of metres wide', async ({ page }) => {
  const problems = await open(page, FEW_PICTURES);
  for (const [layer, level] of [
    [1, 4],
    [2, 3],
    [5, 5],
  ] as const) {
    await page.evaluate(([l, n]) => window.__cd?.begin(false, 7, l, n), [layer, level] as const);
    await playing(page);
    const name = `level ${layer}.${level}`;
    await expect(async () => {
      if (!(await page.getByRole('img', { name: 'Map' }).isVisible())) await page.keyboard.press('KeyM');
      await expect(page.getByRole('img', { name: 'Map' })).toBeVisible({ timeout: 4_000 });
    }).toPass({ timeout: 30_000 });
    await expect.poll(() => painted(page.getByRole('img', { name: 'Map' })), name).toBeGreaterThan(0.01);
    await page.keyboard.press('KeyM');
    const clear = page.getByRole('img', { name: 'Clear map' });
    await expect(clear).toBeVisible();
    await expect.poll(() => painted(clear), `${name}, kept in view`).toBeGreaterThan(0.002);
    await page.keyboard.press('KeyM');
    await expect(clear).toBeHidden();
  }
  expect(problems).toEqual([]);
});

test('a game that has waited behind the Ancient Root since 0.8 goes on in the layer below', async ({
  page,
}) => {
  const slots: [string, string][] = [];
  const { level, guards, ...old } = newRun(7, false, openLevel(7, 4, 10));
  const run = {
    ...old,
    entered: true,
    // This is what 0.8 wrote down behind the last boss there was.
    finished: true,
    bosses: { ancientRoot: { tries: 3, won: true, time: 200, paid: true, taken: true } },
  };
  const write = (k: string, v: string): void => {
    slots.push([`cursed-depths:${k}`, JSON.stringify({ ...JSON.parse(v), version: 4 })]);
  };
  saveRun({ read: () => null, write, remove: () => {} }, run as unknown as RunState);
  await page.addInitScript((all) => {
    for (const [k, v] of all) if (!localStorage.getItem(k)) localStorage.setItem(k, v);
  }, slots);
  const problems = await open(page, FEW_PICTURES);
  await page.getByRole('button', { name: 'Continue' }).click();
  // There were no classes in 0.8, so somebody has to say who they are. The key works wherever the mouse has clicked.
  await expect(
    page.getByRole('heading', { name: 'The Depths have changed. Who are you now?' }),
  ).toBeVisible();
  await page.getByRole('button', { name: /^Viking/ }).click();
  await page.keyboard.press('Enter');
  await playing(page);
  const at = await page.evaluate(() => {
    const { world } = window.__cd?.game ?? {};
    const { player, realm } = world ?? {};
    return {
      ...{ layer: world?.layer, level: realm?.level, finished: realm?.finished, camp: realm?.camp },
      healthy: player?.health === player?.maxHealth,
      hero: player?.kit.hero,
    };
  });
  expect(at).toEqual({
    layer: 5,
    level: 1,
    finished: false,
    camp: 'camp-door',
    healthy: true,
    hero: 'viking',
  });
  expect(problems).toEqual([]);
});

test('death: a wanderer begins the level again, one life is really over', async ({ page }) => {
  const problems = await open(page, FEW_PICTURES);
  const fall = async () => {
    // Away from the fire, but not among enemies.
    await page.evaluate(() => {
      const cd = window.__cd;
      const camp = cd?.game.world.realm?.data.camps[0];
      return camp && cd.go(camp.x + 4, camp.z + 2);
    });
    await page.evaluate(() => {
      const world = window.__cd?.game.world;
      if (!world) return;
      const { player } = world;
      player.gold = 100;
      // The armour of the Knight holds off the first one.
      for (let i = 0; i < 2; i++) {
        player.mercy = 0;
        player.takeHit(world, 9999, 0, true);
      }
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
  const [x = 0, z = 0] = await page.evaluate(() => window.__cd?.game.world.realm?.start ?? []);
  expect(Math.hypot(at.x - x, at.z - z)).toBeLessThan(3);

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

/**
 * Lights every fire of one level, wins its special fights, looks at every place, finds the keepsake,
 * beats the strong enemies and leaves through the door.
 */
const tour = (page: Page, layer: number, level: number) =>
  page.evaluate(
    async ([atLayer, atLevel]) => {
      const cd = window.__cd;
      if (!cd) throw new Error('no test access');
      await cd.begin(false, 7, atLayer, atLevel);
      const { world } = cd.game;
      const { realm } = world;
      if (!realm) throw new Error('no realm');
      world.cheats.godMode = true;
      world.cheats.oneHitKills = true;
      const gl = cd.game.view.stage.renderer.getContext();
      const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
      const pixels = new Uint8Array(w * h * 4);
      let darkest = 255;
      const press = async (x: number, z: number, wait = 0.5) => {
        await cd.go(x, z);
        cd.use();
        cd.bot(wait, { fight: false });
        cd.game.resume();
      };
      // The last fire stands in front of the door, and its guards are still alive.
      const last = realm.data.door && realm.camps.at(-1);
      for (const c of realm.camps) if (c !== last) await press(c.spot.x, c.spot.z + 1.7);
      for (const a of realm.ambushes) {
        await cd.go(a.spot.x, a.spot.z + 1.5);
        cd.bot(90, { until: () => a.phase === 'won' });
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
      for (const p of realm.packs) {
        if (!p.strong) continue;
        await cd.go(p.spot.x, p.spot.z + 1);
        cd.bot(60, { until: () => !p.strong });
      }
      for (const { spot } of realm.keepsakes) await press(spot.x, spot.z);
      const goals = { ...realm.goals };
      const { door } = realm.data;
      if (!door) throw new Error('no door');
      // No door opens for somebody who is hunted, and no fire burns. Whoever is near needs a moment to notice.
      const calm = async (x: number, z: number): Promise<void> => {
        await cd.go(x, z);
        cd.bot(1);
        cd.bot(60, { until: () => !realm.threatened(world) });
      };
      // Somebody may still climb out of the ground right then. A player would try again as well.
      for (let i = 0; last && !last.done && i < 4; i++) {
        await calm(last.spot.x, last.spot.z + 1.7);
        await press(last.spot.x, last.spot.z + 1.7);
      }
      await calm(door.x, door.z + 1.8);
      await cd.go(door.x, door.z + 1.8);
      const squares = cd.game.view.stage.world?.covers(door.x, door.z + 1.8);
      cd.use();
      const { screen } = await (async () => {
        cd.bot(3, { fight: false });
        await cd.go(door.x, door.z - 0.6);
        cd.bot(0.3, { fight: false });
        return cd.ui.getState();
      })();
      await cd.settle();
      const below = cd.game.world;
      return {
        ...{ darkest, goals, squares, screen },
        cold: realm.camps.filter((c) => !c.done).length,
        fights: realm.ambushes.every((a) => a.phase === 'won'),
        next: [below.layer, below.realm?.level],
      };
    },
    [layer, level] as const,
  );

/** The tenth level, or the only one: beats the boss and goes the way that lies behind. */
const boss = (page: Page, layer: number) =>
  page.evaluate(async (at) => {
    const cd = window.__cd;
    if (!cd) throw new Error('no test access');
    // The last layer is only the burial chamber.
    await cd.begin(false, 7, at, at === 6 ? 1 : 10);
    const { world } = cd.game;
    const { realm } = world;
    if (!realm) throw new Error('no realm');
    world.cheats.godMode = true;
    // A hero without equipment would need minutes for one fight down there.
    world.cheats.oneHitKills = at > 1;
    const [den] = realm.bosses;
    await cd.go(den.spot.x, den.spot.z + 5);
    cd.bot(1, { fight: false });
    if (den.body) den.body.health = 30;
    // The last one has to be put to rest as well.
    cd.bot(realm.data.exit ? 60 : 240, { until: () => den.phase === 'won' });
    cd.bot(realm.data.exit ? 3 : 8, { fight: false, until: () => cd.ui.getState().screen === 'opening' });
    // The way down as a player takes it: the seal, the last gate, the exit behind it.
    const press = async (x: number, z: number) => {
      await cd.go(x, z);
      cd.use();
      cd.bot(1.5, { fight: false });
    };
    if (realm.data.exit) await press(den.seal.x, den.seal.z + 1);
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
    return { boss: den.phase, gate: gate?.done, screen: cd.ui.getState().screen, squares };
  }, layer);

for (const { layer, level, name } of [
  { layer: 1, level: 3, name: 'Old Mine' },
  { layer: 2, level: 7, name: 'Enchanted Jungle' },
  { layer: 3, level: 5, name: 'Frost Caverns' },
  { layer: 4, level: 5, name: 'Lava Chambers' },
  { layer: 5, level: 9, name: 'Forgotten Tombs' },
])
  test(`through a level of the ${name} and out of its door: no errors, never a black picture`, async ({
    page,
  }) => {
    const problems = await open(page, '?manual');
    const result = await tour(page, layer, level);
    expect(result.goals).toMatchObject({ keepsake: true, ready: true });
    expect(result.goals.beaten).toBe(result.goals.foes);
    expect(result).toMatchObject({ cold: 0, fights: true, squares: true, next: [layer, level + 1] });
    expect(result.darkest).toBeGreaterThan(layer === 5 ? 6 : 10);
    expect(problems).toEqual([]);
  });

for (const { layer, level, name } of [
  { layer: 1, level: 5, name: 'the ride on the mine cart' },
  { layer: 2, level: 3, name: 'the riddles of the ruins' },
  { layer: 3, level: 7, name: 'the blizzard' },
  { layer: 4, level: 8, name: 'the flight from the lava' },
  { layer: 5, level: 4, name: 'the dark halls' },
])
  test(`${name}: the task of a level can be done, and its door opens`, async ({ page }) => {
    test.setTimeout(300_000);
    const problems = await open(page, '?manual');
    const result = await page.evaluate(
      async ([atLayer, atLevel]) => {
        const cd = window.__cd;
        if (!cd) throw new Error('no test access');
        await cd.begin(false, 7, atLayer, atLevel);
        const { world } = cd.game;
        const { realm } = world;
        if (!realm) throw new Error('no realm');
        world.cheats.godMode = true;
        world.cheats.oneHitKills = true;
        for (const p of realm.packs) {
          if (!p.strong) continue;
          await cd.go(p.spot.x, p.spot.z + 1);
          cd.bot(60, { until: () => !p.strong });
        }
        // The guide knows every answer, but never fights: a crowd would only push them around.
        for (const p of realm.packs) p.restore([]);
        const [startX, startZ] = realm.data.camps[0]
          ? [realm.data.camps[0].x, realm.data.camps[0].z + 1.7]
          : [0, 0];
        await cd.go(startX, startZ);
        world.dismiss(() => true);
        const tasks = () => realm.goals.tasks;
        const done = () => tasks().every((t) => t.done >= t.of);
        // Somebody who knows the way, with a picture from time to time.
        for (let i = 0; i < 60 && !done(); i++) {
          cd.bot(15, { guide: true, until: done });
          cd.draw();
        }
        for (const { spot } of realm.keepsakes) {
          await cd.go(spot.x, spot.z);
          cd.use();
          cd.bot(0.5, { fight: false });
        }
        const { door } = realm.data;
        if (!door) throw new Error('no door');
        await cd.go(door.x, door.z + 1.8);
        cd.bot(60, { until: () => !realm.threatened(world) });
        await cd.go(door.x, door.z + 1.8);
        cd.use();
        cd.bot(3, { fight: false });
        return { tasks: tasks().map((t) => t.done - t.of), some: tasks().length > 0, open: realm.goals.open };
      },
      [layer, level] as const,
    );
    expect(result).toEqual({ tasks: result.tasks.map(() => 0), some: true, open: true });
    expect(problems).toEqual([]);
  });

test('past the Foreman, down to the jungle and back up again', async ({ page }) => {
  // Two worlds in one test.
  test.setTimeout(360_000);
  const problems = await open(page, '?manual');
  expect(await boss(page, 1)).toEqual({ boss: 'won', gate: true, screen: 'passage', squares: true });
  const trip = await page.evaluate(async () => {
    const cd = window.__cd;
    if (!cd) throw new Error('no test access');
    const { game } = cd;
    const at = () => {
      const { world } = game;
      return {
        ...{ layer: world.layer, level: world.realm?.level, screen: cd.ui.getState().screen },
        won: world.realm?.bosses[0]?.record.won,
        charLevel: world.player.growth.charLevel,
      };
    };
    const seen = [];
    await cd.settle();
    for (const camp of ['camp-foreman', 'camp-gate']) {
      const { world } = game;
      seen.push(at());
      if (world.layer === 2) {
        // The first fire below has to be found before anybody can travel back to it.
        const fire = world.realm?.camps.find((c) => c.spot.id === 'camp-gate')?.spot;
        if (!fire) throw new Error('no fire');
        await cd.go(fire.x, fire.z + 1.7);
        cd.use();
        cd.bot(0.5, { fight: false });
        game.resume();
      }
      game.travel(camp);
      await cd.settle();
    }
    seen.push(at());
    return seen;
  });
  expect(trip[0]).toMatchObject({ layer: 2, level: 1 });
  expect(trip[1]).toMatchObject({ layer: 1, level: 10, won: true, charLevel: trip[0].charLevel });
  expect(trip[2]).toMatchObject({ layer: 2, screen: 'playing' });
  expect(problems).toEqual([]);
});

for (const { layer, name } of [
  { layer: 2, name: 'Ancient Root' },
  { layer: 3, name: 'Frost Warden' },
  { layer: 4, name: 'Flame Colossus' },
  { layer: 5, name: 'Gravedigger' },
])
  test(`past the ${name}, into the layer below`, async ({ page }) => {
    const problems = await open(page, '?manual');
    expect(await boss(page, layer)).toEqual({ boss: 'won', gate: true, screen: 'passage', squares: true });
    expect(problems).toEqual([]);
  });

test('past the Unquiet One: the end of the story begins', async ({ page }) => {
  const problems = await open(page, '?manual');
  expect(await boss(page, 6)).toMatchObject({ boss: 'won', screen: 'opening' });
  await expect(page.getByText('The last seal lies where it was taken from.')).toBeVisible();
  expect(problems).toEqual([]);
});
