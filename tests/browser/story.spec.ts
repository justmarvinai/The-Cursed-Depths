import { expect, type Page, test } from '@playwright/test';
import { FEW_PICTURES, open, player, playing } from './helpers.ts';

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
  const problems = await open(page, FEW_PICTURES);
  // Silent until the first key.
  expect(await track(page)).toBeNull();
  // With the keyboard alone: the first entry of every menu is ready.
  await page.getByRole('button', { name: 'New game' }).focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => track(page), { timeout: 15_000 }).toBe('title');
  await page.getByRole('button', { name: 'Wanderer' }).focus();
  await page.keyboard.press('Enter');

  await expect(page.getByRole('button', { name: 'Skip' })).toBeVisible({ timeout: 40_000 });
  await expect(page.getByRole('status').first()).not.toBeEmpty();
  await page.keyboard.press('Space');
  await playing(page);
  await expect(page.getByText('Ashfold').first()).toBeVisible();
  await expect(page.locator('[data-lesson="move"]')).toBeVisible({ timeout: 20_000 });

  // Closing the game here leads back to the village, not into the mine.
  await page.reload({ waitUntil: 'commit' });
  await page.getByRole('button', { name: 'Continue' }).click({ timeout: 60_000 });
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
  await page.keyboard.press('KeyE');
  await expect(page.getByRole('heading', { name: 'Lene' })).toBeVisible({ timeout: 15_000 });

  // The boards: three blows with the mouse, then the hero walks in alone.
  const boards = await page.evaluate(() => window.__cd?.game.world.prologue?.data.boards);
  if (!boards) throw new Error('no boards');
  await near(boards.x, boards.z + 1.5);
  await page.mouse.move(320, 40);
  await page.mouse.down();
  await expect.poll(async () => (await world(page)).boards ?? 0, { timeout: 30_000 }).toBeLessThanOrEqual(0);
  await page.mouse.up();
  await page.keyboard.down('KeyW');
  await expect.poll(async () => (await world(page)).place, { timeout: 45_000 }).toBe('old-adit');
  await page.keyboard.up('KeyW');
  await playing(page);
  await expect(page.getByText('The way back is gone.')).toBeVisible();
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
    await cd.begin();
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

  await page.evaluate(() => {
    const game = window.__cd?.game;
    const [foreman] = game?.world.realm?.bosses ?? [];
    if (!game || !foreman) return;
    const { player: hero } = game.world;
    [hero.x, hero.z] = [foreman.seal.x, foreman.seal.z + 1];
  });
  await expect(page.getByText('Take the grave seal').first()).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press('KeyE');
  await expect(page.getByRole('heading', { name: 'First Grave Seal' })).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press('Escape');
  await playing(page);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Leave the mine' }).click();
  await page.getByRole('button', { name: 'Records' }).click({ timeout: 40_000 });
  await expect(page.getByRole('heading', { name: 'The Cursed Foreman' })).toBeVisible();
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
