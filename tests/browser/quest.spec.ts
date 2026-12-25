import { expect, type Page, test } from '@playwright/test';
import { ORE } from '../../src/content/ores.ts';
import type { PickaxeQuest } from '../../src/sim/quests/finds.ts';
import { open, playing } from './helpers.ts';

test.use({ viewport: { width: 640, height: 360 } });

/** Takes the errand of Runa, gets her pickaxe back, and digs with it for the first time. */
const errand = (page: Page) =>
  page.evaluate(async () => {
    const cd = window.__cd;
    if (!cd) throw new Error('no test access');
    await cd.begin(false, 7, 1, 1);
    const { world } = cd.game;
    const { realm, player: p } = world;
    const q = realm?.errands.list.find((o) => o.tale.id === 'runa') as PickaxeQuest | undefined;
    if (!realm || !q) throw new Error('nobody asks for anything');
    world.cheats.godMode = true;
    world.cheats.oneHitKills = true;
    const talk = async (enough: () => boolean) => {
      const visit = () => cd.go((q.soul?.x ?? 0) + 1.3, (q.soul?.z ?? 0) + 1.1);
      await visit();
      // Nobody talks to somebody who is hunted.
      cd.bot(60, { until: () => !realm.threatened(world) });
      await visit();
      for (let i = 0; i < 9 && !enough(); i++) {
        cd.use();
        cd.bot(0.3, { fight: false });
      }
    };
    await talk(() => q.record.phase === 'open');
    cd.play(0.2, { fight: false });
    const asked = cd.ui.getState().hud.errands;
    const [x, z] = q.spot.points[0];
    await cd.go(x + 2, z);
    cd.bot(90, { until: () => q.lies !== null });
    for (const pack of realm.packs) pack.restore([]);
    world.dismiss(() => true);
    await cd.go(q.lies?.x ?? 0, (q.lies?.z ?? 0) + 1);
    cd.use();
    const { borrowed } = q;
    await talk(() => p.pick);
    const vein = realm.veins.list.find((v) => v.spot.first);
    if (!vein) throw new Error('no vein');
    const a = (vein.spot.turn * Math.PI) / 180;
    await cd.go(vein.spot.x + Math.sin(a) * 1.1, vein.spot.z + Math.cos(a) * 1.1);
    for (let i = 0; i < 3; i++) {
      cd.use();
      cd.bot(1.6, { fight: false });
    }
    cd.play(0.2, { fight: false });
    return {
      asked,
      borrowed,
      pick: p.pick,
      left: vein.left,
      shards: p.shards,
    };
  });

/** Beats the Foreman and stands in front of the forge that this uncovers. */
const smithy = (page: Page, shards: number) =>
  page.evaluate(async (gems) => {
    const cd = window.__cd;
    if (!cd) throw new Error('no test access');
    await cd.begin(false, 7, 1, 10);
    const { world } = cd.game;
    const { realm, player: p } = world;
    const [spot] = realm?.data.forges ?? [];
    const [den] = realm?.bosses ?? [];
    if (!realm || !spot) throw new Error('no forge');
    world.cheats.godMode = true;
    p.shards = gems;
    const wall = realm.hollows.find((h) => h.sealed);
    const before = wall?.found;
    await cd.go(den.spot.x, den.spot.z + 5);
    cd.bot(1, { fight: false });
    if (den.body) den.body.health = 30;
    cd.bot(240, { until: () => den.phase === 'won' });
    cd.bot(8, { fight: false });
    await cd.go(spot.x + 0.6, spot.z + 1.6);
    cd.play(0.5, { fight: false });
    cd.use();
    return { before, after: wall?.found, screen: cd.ui.getState().screen };
  }, shards);

const hands = (page: Page) =>
  page.evaluate(() => {
    const p = window.__cd?.game.world.player;
    return { weapon: p?.gear.worn.weapon?.base, rarity: p?.gear.worn.weapon?.rarity, shards: p?.shards };
  });

test('the pickaxe of Runa brings gems, and the forge behind the Foreman takes them', async ({ page }) => {
  test.setTimeout(360_000);
  const problems = await open(page, '?manual');
  const found = await errand(page);
  expect(found).toMatchObject({ asked: 'Find Runa’s pickaxe', borrowed: true, pick: true, left: 0 });
  expect(found.shards).toBeGreaterThanOrEqual(ORE.shards[0]);
  // The quest log has her story, over the game and over the pause menu.
  const log = page.getByRole('dialog', { name: 'Quest Log' });
  await page.keyboard.press('KeyJ');
  await expect(log.getByText('Promises kept: 1 / 37')).toBeVisible();
  await expect(log.getByRole('heading', { name: 'Runa' })).toBeVisible();
  await expect(log.getByText('What became of it')).toBeVisible();
  await page.keyboard.press('KeyJ');
  await expect(log).toBeHidden();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Quest Log' }).click();
  await expect(log).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  await page.keyboard.press('Escape');
  await playing(page);
  // They have a pouch of their own.
  await page.evaluate(() => window.__cd?.ui.getState().set({ screen: 'hero' }));
  await expect(page.getByText(`Gem shards: ${found.shards}`)).toBeVisible();

  expect(await smithy(page, 120)).toEqual({ before: false, after: true, screen: 'forge' });
  await expect(page.getByRole('heading', { name: 'The Forge' })).toBeVisible();
  await page.getByRole('button', { name: 'Rimesteel Hammer' }).click();
  await page.getByRole('button', { name: 'Epic' }).click();
  await page.getByRole('button', { name: 'Forge it' }).click();
  await page.getByRole('button', { name: 'Put it on' }).click();
  await expect(page.getByRole('button', { name: 'In your hand' })).toBeDisabled();
  const now = await hands(page);
  expect(now).toEqual({ weapon: 'hammer', rarity: 'epic', shards: 20 });
  // The rest is not enough for another one.
  await page.getByRole('button', { name: 'Make another one' }).click();
  await expect(page.getByRole('button', { name: /gem shards? (is|are) missing/ })).toBeDisabled();
  expect(problems).toEqual([]);
});
