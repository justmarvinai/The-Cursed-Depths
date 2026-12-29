import { expect, type Page, test } from '@playwright/test';
import { loadRun } from '../../src/save/run.ts';
import { FEW_PICTURES, open, player, playing, use } from './helpers.ts';

test.use({ viewport: { width: 640, height: 360 } });

const world = (page: Page) =>
  page.evaluate(() => {
    const game = window.__cd?.game;
    if (!game) throw new Error('no test access');
    const { prologue, realm } = game.world;
    return {
      boards: prologue?.boards ?? null,
      place: realm?.place.id ?? 'ashfold',
      screen: window.__cd?.ui.getState().screen,
    };
  });

/** Which piece of music is playing. */
const track = (page: Page) => page.evaluate(() => window.__cd?.game.audio.playing);

test('the first minutes of a new player: scene, village, talk, boards, mine', async ({ page }) => {
  // The longest way of all tests: three levels are built and the page is loaded twice.
  test.setTimeout(300_000);
  const problems = await open(page, FEW_PICTURES);
  // Silent until the first key.
  expect(await track(page)).toBeNull();
  // With the keyboard alone: the first entry of every menu is ready.
  await page.getByRole('button', { name: 'New game' }).focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => track(page), { timeout: 15_000 }).toBe('title');
  await page.getByRole('button', { name: 'Wanderer' }).focus();
  await page.keyboard.press('Enter');
  // Whoever has no wishes goes down as the one who stands there.
  await expect(page.getByRole('dialog', { name: 'Who goes down there?' })).toBeVisible();
  await page.getByRole('button', { name: /^Go down/ }).focus();
  await page.keyboard.press('Enter');

  await expect(page.getByRole('button', { name: 'Skip' })).toBeVisible({ timeout: 40_000 });
  await expect(page.getByRole('status').first()).not.toBeEmpty();
  await page.keyboard.press('Space');
  await playing(page);
  // The first picture of the village takes long without a graphics card, and the name waits for the black bars.
  await expect(page.getByText('Ashfold').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('[data-lesson="move"]')).toBeVisible({ timeout: 20_000 });

  // Closing the game here leads back to the village, not into the mine.
  await page.reload({ waitUntil: 'commit' });
  await page.getByRole('button', { name: 'Continue' }).click({ timeout: 100_000 });
  await playing(page);
  expect(await world(page)).toMatchObject({ boards: 3, place: 'ashfold' });

  const near = (x: number, z: number) =>
    page.evaluate(
      ([px, pz]) => {
        const p = window.__cd?.game.world.player;
        if (p) [p.x, p.z] = [px, pz];
      },
      [x, z] as const,
    );
  const lene = await page.evaluate(() => {
    const v = window.__cd?.game.world.prologue?.data.villagers.find((one) => one.id === 'lene');
    return v ? { x: v.x, z: v.z } : null;
  });
  if (!lene) throw new Error('Lene is not at home');
  await near(lene.x, lene.z + 1.3);
  await use(page, 'Lene');

  // The boards: three blows with the mouse, then the hero walks in alone.
  const boards = await page.evaluate(() => window.__cd?.game.world.prologue?.data.boards);
  if (!boards) throw new Error('no boards');
  await near(boards.x, boards.z + 1.5);
  await page.mouse.move(320, 40);
  await page.mouse.down();
  await expect.poll(async () => (await world(page)).boards ?? 0, { timeout: 30_000 }).toBeLessThanOrEqual(0);
  await page.mouse.up();
  // These words are only there for a moment. On a slow machine they are gone again before anybody looks for them.
  const words = page.getByText('The way back is gone.').waitFor({ timeout: 90_000 });
  words.catch(() => undefined);
  await page.keyboard.down('KeyW');
  await expect.poll(async () => (await world(page)).place, { timeout: 45_000 }).toBe('old-adit');
  await page.keyboard.up('KeyW');
  await playing(page);
  await words;
  await expect.poll(() => track(page)).toBe('mine');
  const at = await player(page);
  expect(at.health).toBe(at.most);
  expect(problems).toEqual([]);
});

test('the Foreman: his bar, his music, the seal, and the records afterwards', async ({ page }) => {
  const problems = await open(page, FEW_PICTURES);
  await page.mouse.click(5, 5);
  await page.evaluate(async () => {
    const cd = window.__cd;
    if (!cd) throw new Error('no test access');
    await cd.begin(false, 7, 1, 10);
    const [foreman] = cd.game.world.realm?.bosses ?? [];
    await cd.go(foreman.spot.x, foreman.spot.z + 6);
  });
  await expect(page.getByRole('meter', { name: 'The Cursed Foreman' })).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => track(page)).toBe('foreman');
  await page.evaluate(() => {
    const game = window.__cd?.game;
    const [foreman] = game?.world.realm?.bosses ?? [];
    if (!game || !foreman?.body) throw new Error('nobody there');
    const { player: hero } = game.world;
    // One blow is left to do, and it is done with the mouse.
    foreman.body.health = 1;
    foreman.body.state = 'recover';
    [hero.x, hero.z] = [foreman.body.x, foreman.body.z + 1.7];
    hero.health = hero.maxHealth;
  });
  await page.mouse.move(320, 60);
  await page.mouse.down();
  await expect(page.getByText('The shift is over').first()).toBeVisible({ timeout: 30_000 });
  await page.mouse.up();
  await expect.poll(() => track(page), { timeout: 15_000 }).toBeNull();

  // The last blow may still carry the hero away from the place where they were put.
  await expect(async () => {
    await page.evaluate(() => {
      const game = window.__cd?.game;
      const [foreman] = game?.world.realm?.bosses ?? [];
      game?.world.player.place(foreman?.seal.x ?? 0, (foreman?.seal.z ?? 0) + 1);
    });
    await expect(page.getByText('Take the grave seal').first()).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 60_000 });
  await use(page, 'First Grave Seal');
  await page.keyboard.press('Escape');
  await playing(page);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Leave the mine' }).click();
  await page.getByRole('button', { name: 'Records' }).click({ timeout: 40_000 });
  // One line for each boss. The first number counts the victories.
  const line = page
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader', { name: 'The Cursed Foreman' }) });
  await expect(line.getByRole('cell').first()).toHaveText('1');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Credits' }).click();
  await expect(page.getByText('Thank you for playing.')).toBeVisible();
  const licences = await page.request.get('/licenses.txt');
  expect(await licences.text()).toContain('SIL OPEN FONT LICENSE');
  expect(problems).toEqual([]);
});

for (const rate of [44_100, 48_000, 96_000])
  test(`a new game starts and has music with a sound card of ${rate} Hz`, async ({ page }) => {
    const problems = await open(page, FEW_PICTURES, rate);
    await page.getByRole('button', { name: 'New game' }).click();
    await page.getByRole('button', { name: 'Wanderer' }).click();
    await expect(page.getByText('Skip')).toBeVisible({ timeout: 40_000 });
    await expect.poll(() => track(page), { timeout: 20_000 }).toBe('title');
    // Those of the Frost Caverns arrive a little later.
    await expect
      .poll(() => page.evaluate(() => window.__cd?.game.audio.missing), { timeout: 60_000 })
      .toBe(0);
    expect(problems).toEqual([]);
  });

test('a new game starts even when the sound breaks', async ({ page }) => {
  await page.addInitScript(() => {
    AudioContext.prototype.createConvolver = () => {
      throw new Error('broken on purpose');
    };
  });
  await open(page, FEW_PICTURES);
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'One life' }).click();
  await expect(page.getByText('Skip')).toBeVisible({ timeout: 40_000 });
});

/** The last seal lies: from here on the story tells itself. */
const putToRest = (page: Page) =>
  page.evaluate(async () => {
    const cd = window.__cd;
    if (!cd) throw new Error('no test access');
    await cd.begin(false, 7, 6);
    const { world } = cd.game;
    world.player.growth.charLevel = 30;
    world.realm?.finish(world);
  });
/** Whether the saved game knows that the story is over. */
const finished = async (page: Page): Promise<boolean | undefined> => {
  const stored = await page.evaluate(() => ({ ...localStorage }));
  const storage = {
    read: (key: string) => stored[`cursed-depths:${key}`] ?? null,
    write: () => {},
    remove: () => {},
  };
  return loadRun(storage)?.finished;
};

test('the end of the story can be skipped, and the game goes on afterwards', async ({ page }) => {
  const problems = await open(page, FEW_PICTURES);
  await page.getByRole('button', { name: 'New game' }).focus();
  await putToRest(page);
  await expect(page.getByText('The last seal lies where it was taken from.')).toBeVisible({
    timeout: 20_000,
  });
  // Whoever closes the page now sees the end again.
  expect(await finished(page)).toBe(false);
  await page.keyboard.press('Space');
  await expect(page.getByRole('heading', { name: 'Morning' })).toBeVisible({ timeout: 60_000 });
  expect(await finished(page)).toBe(true);
  await expect(page.getByText('It is yours.')).toBeVisible();
  await page.getByRole('button', { name: 'Go down again' }).click();
  await playing(page);
  const after = await page.evaluate(() => {
    const game = window.__cd?.game;
    return { layer: game?.world.layer, finale: game?.view.finale, music: game?.audio.playing };
  });
  expect(after).toMatchObject({ layer: 6, finale: null });
  expect(problems).toEqual([]);
});

test('the end of the story from the tomb to the morning: every picture, the names, the numbers', async ({
  page,
}) => {
  const problems = await open(page, '?manual');
  await putToRest(page);
  const seen = await page.evaluate(async () => {
    const cd = window.__cd;
    if (!cd) throw new Error('no test access');
    const { game } = cd;
    const gl = game.view.stage.renderer.getContext();
    const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
    const pixels = new Uint8Array(w * h * 4);
    const shots: { line: string; light: number }[] = [];
    let last = '';
    for (let i = 0; i < 6000 && cd.ui.getState().screen !== 'ending'; i++) {
      game.tick(1 / 30);
      if (game.travelling) await new Promise((done) => setTimeout(done, 16));
      const line = cd.ui.getState().scene?.line ?? '';
      // In the middle of the fade there is nothing to see yet.
      if (!line || line === last || game.view.fade < 0.99) continue;
      last = line;
      game.draw(1 / 30);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      let sum = 0;
      for (let k = 0; k < pixels.length; k += 4) sum += pixels[k] + pixels[k + 1] + pixels[k + 2];
      shots.push({ line, light: sum / (w * h * 3) });
    }
    return shots;
  });
  expect(seen).toHaveLength(9);
  for (const { line, light } of seen) expect(light, line).toBeGreaterThan(5);
  // The names begin on their own.
  await expect(page.getByRole('heading', { name: 'The Cursed Depths' })).toBeVisible();
  await page.getByRole('button', { name: 'Go on' }).click();
  await expect(page.getByRole('heading', { name: 'Morning' })).toBeVisible();
  // The way back needs a clock that runs, and a machine that is not busy with pictures.
  await page.evaluate(() => {
    if (window.__cd) Object.assign(window.__cd.game, { manual: false, drawEvery: 5 });
  });
  await page.getByRole('button', { name: 'To the title' }).click();
  await expect(page.getByRole('button', { name: 'New game' })).toBeVisible({ timeout: 30_000 });
  expect(await finished(page)).toBe(true);
  expect(problems).toEqual([]);
});
