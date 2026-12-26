import { expect, type Locator, type Page, test } from '@playwright/test';
import { ORE } from '../../src/content/ores.ts';
import type { PickaxeQuest } from '../../src/sim/quests/finds.ts';
import { FEW_PICTURES, mine, open, playing } from './helpers.ts';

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
  await page.getByRole('button', { name: 'Greenbronze Hammer' }).click();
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

// Feedback after 0.11.2: whoever closed the quest log saw the last message once more, every time.
test('old messages stay away after a menu, and the settings know how long somebody has played', async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('cursed-depths:records')) return;
    localStorage.setItem('cursed-depths:records', JSON.stringify({ version: 3, data: { total: 3590 } }));
  });
  const problems = await open(page, FEW_PICTURES);
  await mine(page);
  const thief = page.getByRole('heading', { name: 'Thief!' });
  const line = page.getByText('A line that helps');
  const closes = async (key: string) => {
    await page.keyboard.press(key);
    await expect(page.getByRole('dialog').first()).toBeVisible();
    await page.keyboard.press(key);
    await playing(page);
    await expect(page.getByRole('meter')).toBeVisible();
    await page.waitForTimeout(400);
    await expect(thief).toBeHidden();
    await expect(line).toBeHidden();
  };
  // These messages leave after two seconds. Whoever looks for them only afterwards misses them on a slow machine.
  const shows = async (words: Locator, act: () => Promise<void>) => {
    await Promise.all([words.waitFor({ timeout: 15_000 }), act()]);
  };
  await shows(thief, () =>
    page.evaluate(() => {
      const cd = window.__cd;
      const { x = 0, z = 0 } = cd?.game.world.player ?? {};
      cd?.game.world.emit({ type: 'stolen', x, z, tale: 'magpie1', gold: 12, potions: 0, item: null });
    }),
  );
  await closes('KeyJ');
  await shows(line, () =>
    page.evaluate(() => {
      window.__cd?.ui.getState().set({ toast: { id: 9001, text: 'A line that helps' } });
    }),
  );
  await closes('KeyE');
  // He says thank you, and somebody looks at the map in between.
  const words = page.getByText('a thief, dead for some time');
  await shows(words, () =>
    page.evaluate(() => {
      const { x = 0, z = 0 } = window.__cd?.game.world.player ?? {};
      const said = { tale: 'magpie1', part: 0, list: 'thanks', line: 0, more: true } as const;
      window.__cd?.game.world.emit({ type: 'tell', ...said, x, z });
    }),
  );
  await page.keyboard.press('KeyJ');
  await expect(page.getByRole('dialog', { name: 'Quest Log' })).toBeVisible();
  await page.keyboard.press('KeyJ');
  await playing(page);
  await page.waitForTimeout(400);
  await expect(words).toBeHidden();

  // Written down every few seconds, and when the game pauses.
  await expect
    .poll(() => page.evaluate(() => window.__cd?.ui.getState().records.total), { timeout: 60_000 })
    .toBeGreaterThan(3600);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByText('Time played')).toContainText('1 h 0 min');
  const kept = await page.evaluate(() => localStorage.getItem('cursed-depths:records'));
  expect(JSON.parse(kept ?? '').data.total).toBeGreaterThan(3600);
  expect(problems).toEqual([]);
});
