import { expect, test } from '@playwright/test';
import { POTION } from '../../src/content/hazards.ts';
import { FEW_PICTURES, open, player, practice } from './helpers.ts';

test.use({ viewport: { width: 640, height: 360 } });

test('starts, moves, attacks, dashes and pauses with real keys', async ({ page }) => {
  const version = page.getByText(/^Version \d+\.\d+\.\d+/);
  const problems = await open(page, FEW_PICTURES);
  await expect(version).toBeVisible();
  await practice(page);
  // Whoever reports something can always say which version they have played.
  await expect(version).toBeVisible();
  await expect(page.getByText('Wave 1').first()).toBeVisible({ timeout: 20_000 });
  // The interface: every ornament is drawn, and the mouse pointer is our own.
  // The highest value, because the first enemy may already have bitten.
  const health = await page.evaluate(() => window.__cd?.game.world.player.maxHealth);
  expect(health).toBeGreaterThan(0);
  await expect(page.getByRole('meter', { name: 'Health' })).toHaveAttribute('aria-valuemax', `${health}`);
  const look = await page.evaluate(() => ({
    missing: [...document.querySelectorAll('img')].filter((i) => !i.complete || !i.naturalWidth).length,
    pointer: getComputedStyle(document.getElementById('ui') as HTMLElement).cursor,
  }));
  expect(look.missing).toBe(0);
  expect(look.pointer).toContain('url(');

  // An empty room: being hit rightly interrupts a swing, and this test is only about the keys.
  await page.evaluate(() => {
    const world = window.__cd?.game.world;
    if (!world) return;
    world.waves.enabled = false;
    world.enemies.length = 0;
  });

  const before = await player(page);
  await page.keyboard.down('KeyD');
  await expect.poll(async () => (await player(page)).x - before.x, { timeout: 15_000 }).toBeGreaterThan(0.5);
  await page.keyboard.press('Space');
  await expect.poll(async () => (await player(page)).dash, { timeout: 5_000 }).toBeGreaterThan(0);
  await page.keyboard.up('KeyD');

  const swings = await page.evaluateHandle(() => {
    const seen: string[] = [];
    const game = window.__cd?.game;
    const audio = game?.audio;
    if (audio) {
      const handle = audio.handle.bind(audio);
      audio.handle = (e, w) => {
        if (e.type === 'swing') seen.push(e.attack);
        handle(e, w);
      };
    }
    return seen;
  });
  await page.mouse.click(420, 120);
  await expect.poll(() => swings.evaluate((s) => s.includes('slash')), { timeout: 10_000 }).toBe(true);
  await page.mouse.click(420, 120, { button: 'right' });
  await expect.poll(() => swings.evaluate((s) => s.includes('heavy')), { timeout: 10_000 }).toBe(true);

  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  const frozen = await page.evaluate(() => window.__cd?.game.world.time);
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => window.__cd?.game.world.time)).toBe(frozen);
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => window.__cd?.game.world.time)).toBeGreaterThan(frozen ?? 0);
  expect(problems).toEqual([]);
});

test('death shows the summary, and one key starts again quickly', async ({ page }) => {
  const problems = await open(page, FEW_PICTURES);
  await practice(page);
  await page.evaluate(() => {
    const world = window.__cd?.game.world;
    if (!world) return;
    world.player.health = 1;
    // The armour of the Knight would hold off the first bite.
    world.player.kit.hero = 'viking';
    world.player.refresh();
    world.spawn('rat', world.player.x + 2, world.player.z);
  });
  await expect(page.getByRole('heading', { name: 'You have fallen' })).toBeVisible({ timeout: 45_000 });
  // The new fight must begin within the key press itself, not some frames later.
  // The listener must be in place before the key is pressed, so wait for it.
  await page.evaluate(() => {
    const stop = window.__cd?.ui.subscribe((s) => {
      if (s.screen !== 'playing') return;
      document.body.dataset.startedBy = window.event?.type ?? 'later';
      stop?.();
    });
  });
  await page.keyboard.press('KeyR');
  await expect(page.getByRole('heading', { name: 'You have fallen' })).toBeHidden();
  // The first rat may already have bitten.
  await expect.poll(async () => (await player(page)).health).toBeGreaterThan(80);
  await expect(page.locator('body')).toHaveAttribute('data-started-by', 'keydown');
  expect(problems).toEqual([]);
});

test('a cleared room leads into the next one, and its name appears', async ({ page }) => {
  const problems = await open(page, FEW_PICTURES);
  await practice(page);
  await page.evaluate(() => {
    const cd = window.__cd;
    if (!cd) return;
    // The name is only on screen for a moment, so every name is written down.
    cd.ui.subscribe((s) => {
      if (s.banner?.kind === 'room') document.body.dataset.room = s.banner.text;
    });
    const { waves } = cd.game.world;
    waves.jumpTo(4);
    const timer = setInterval(() => {
      const { world } = cd.game;
      if (waves.wave > 4 || world.map.id !== 'mine-rail-hub') return clearInterval(timer);
      world.enemies.length = 0;
    }, 50);
  });
  await expect
    .poll(() => page.evaluate(() => window.__cd?.game.world.map.id), { timeout: 60_000 })
    .toBe('mine-powder-store');
  await expect(page.locator('body')).toHaveAttribute('data-room', 'Powder Store');
  await expect
    .poll(() => page.evaluate(() => window.__cd?.game.world.waves.wave), { timeout: 20_000 })
    .toBe(5);
  expect(problems).toEqual([]);
});

test('falling right after the last wave ends the run in the same room', async ({ page }) => {
  const problems = await open(page, FEW_PICTURES);
  await practice(page);
  await page.evaluate(() => {
    const world = window.__cd?.game.world;
    if (!world) return;
    world.waves.jumpTo(4);
    const timer = setInterval(() => {
      world.enemies.length = 0;
      if (world.waves.phase !== 'travel') return;
      clearInterval(timer);
      world.player.kit.hero = 'viking';
      world.player.refresh();
      world.player.health = 1;
      world.bombs.drop(world, world.player.x, world.player.z);
    }, 50);
  });
  await expect(page.getByRole('heading', { name: 'You have fallen' })).toBeVisible({ timeout: 45_000 });
  // Long enough for the change of rooms that must not happen.
  await page.waitForTimeout(3500);
  expect(await page.evaluate(() => window.__cd?.game.world.map.id)).toBe('mine-rail-hub');
  expect(problems).toEqual([]);
});

test('the potion key drinks, and the developer menu changes the room', async ({ page }) => {
  const problems = await open(page, FEW_PICTURES);
  await practice(page);
  await page.evaluate(() => {
    const world = window.__cd?.game.world;
    if (!world) return;
    world.waves.enabled = false;
    world.enemies.length = 0;
    world.player.health = 30;
  });
  await page.keyboard.press('KeyQ');
  const { most } = await player(page);
  await expect
    .poll(async () => (await player(page)).health, { timeout: 15_000 })
    .toBeCloseTo(30 + most * POTION.heal, 0);
  expect(await page.evaluate(() => window.__cd?.game.world.player.potions)).toBe(0);

  await page.keyboard.press('F1');
  await page.getByLabel('Room').selectOption('mine-deep-shaft');
  await expect
    .poll(() => page.evaluate(() => window.__cd?.game.world.map.id), { timeout: 30_000 })
    .toBe('mine-deep-shaft');
  expect(problems).toEqual([]);
});

test('settings are kept, keys can be changed', async ({ page }) => {
  const problems = await open(page, FEW_PICTURES);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('tab', { name: 'Keys' }).click();
  await page.getByRole('button', { name: 'Space' }).click();
  await page.keyboard.press('KeyG');
  await expect(page.getByRole('button', { name: 'G', exact: true })).toBeVisible();
  // A mouse button works as well. Its own click must not open the next question.
  await page.getByRole('button', { name: 'G', exact: true }).click();
  await page.getByRole('button', { name: 'Press a key' }).click({ button: 'middle' });
  await expect(page.getByRole('button', { name: 'Middle mouse' })).toBeVisible();
  await page.getByRole('button', { name: 'Middle mouse' }).click();
  await page.keyboard.press('KeyG');
  await page.getByRole('tab', { name: 'Game' }).click();
  await page.getByText('Damage numbers').locator('..').getByRole('button', { name: 'Off' }).click();
  // Both ways out: the round button and Escape.
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'New game' })).toBeVisible();
  await page.reload({ waitUntil: 'commit' });
  await expect(page.getByRole('button', { name: 'New game' })).toBeVisible({ timeout: 100_000 });
  const settings = await page.evaluate(() => window.__cd?.ui.getState().settings);
  expect(settings?.keys.dash).toBe('KeyG');
  expect(settings?.damageNumbers).toBe(false);
  expect(problems).toEqual([]);
});

test('changing the quality rebuilds the picture and the fight goes on', async ({ page }) => {
  const problems = await open(page, FEW_PICTURES);
  await practice(page);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Settings' }).click();
  // The whole picture is built anew. Without a graphics card that takes 20 seconds, and the browser may
  // answer the click only after it.
  await page.getByRole('button', { name: 'Medium' }).click({ timeout: 60_000 });
  await expect(page.getByRole('button', { name: 'Medium' })).toHaveAttribute('aria-pressed', 'true', {
    timeout: 60_000,
  });
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => window.__cd?.ui.getState().screen)).toBe('playing');
  expect(problems).toEqual([]);
});

test('two minutes of fighting through several rooms: no errors, never a black picture', async ({ page }) => {
  // GitHub's machine draws without a graphics card. Many small pictures find the same errors as large ones.
  await page.setViewportSize({ width: 640, height: 360 });
  const problems = await open(page, '?manual');
  const result = await page.evaluate(async () => {
    const cd = window.__cd;
    if (!cd) throw new Error('no test access');
    const rooms = new Set<string>();
    cd.game.practice({ seed: 77 });
    await cd.settle();
    cd.game.world.cheats.godMode = true;
    const gl = cd.game.view.stage.renderer.getContext();
    const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
    const pixels = new Uint8Array(w * h * 4);
    let darkest = 255;
    for (let i = 0; i < 24; i++) {
      cd.bot(5);
      rooms.add(cd.game.world.map.id);
      // The next room is built while the browser has a moment to breathe.
      const patience = performance.now() + 40_000;
      while (cd.game.world.waves.phase === 'travel' && performance.now() < patience) {
        await new Promise((done) => setTimeout(done, 20));
        cd.bot(0.1, { fight: false });
      }
      // Fade in after a room change, and draw: a pause empties the picture that is read below.
      if (cd.game.view.fade < 1) cd.bot(1, { fight: false });
      cd.draw();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      let sum = 0;
      for (let k = 0; k < pixels.length; k += 4) sum += pixels[k];
      darkest = Math.min(darkest, sum / (w * h));
    }
    return { darkest, kills: cd.game.world.kills, wave: cd.game.world.waves.wave, rooms: rooms.size };
  });
  expect(result.darkest).toBeGreaterThan(15);
  expect(result.kills).toBeGreaterThan(20);
  expect(result.wave).toBeGreaterThan(4);
  expect(result.rooms).toBeGreaterThan(1);
  expect(problems).toEqual([]);
});
