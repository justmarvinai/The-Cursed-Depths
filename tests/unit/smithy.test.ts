import { describe, expect, it } from 'vitest';
import { FORGE } from '../../src/content/forge.ts';
import { AFFIX_COUNT } from '../../src/content/items/affixes.ts';
import { BAG } from '../../src/content/items/loot.ts';
import { WEAPON_CLASSES } from '../../src/content/weapons.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { Colossus } from '../../src/sim/entities/colossus.ts';
import { forgePrice, forgeWeapon } from '../../src/sim/realm/forge.ts';
import type { Level } from '../../src/sim/realm/layers.ts';
import { World } from '../../src/sim/world.ts';
import { run } from './helpers.ts';
import { enter, level, reach } from './levelChecks.ts';

const HIT = { weight: 'light', poise: 0, knockback: 0, guardBreak: false } as const;
const walls = (events: SimEvent[]): string[] =>
  events.filter((e): e is Extract<SimEvent, { type: 'hollow' }> => e.type === 'hollow').map((e) => e.phase);

/** The hero stands in the hall, and its boss is beaten with one blow. */
function victory(to: Level): World {
  const w = enter(to);
  w.cheats.godMode = true;
  for (const p of w.realm?.packs ?? []) p.restore([]);
  const fight = w.realm?.bosses[0];
  if (!fight) throw new Error('no boss');
  const [x0, z0, x1, z1] = fight.spot.hall;
  w.player.place((x0 + x1) / 2, (z0 + z1) / 2 + 2);
  run(w, 4.5);
  const { body } = fight;
  // Nothing but its heart hurts the Colossus.
  if (body instanceof Colossus) body.hurt(w, body.health + 1, 0, true);
  else body?.takeHit(w, 1e7, true, { ...HIT }, 0);
  run(w, 0.1);
  expect(fight.phase).toBe('won');
  return w;
}

describe('the forge behind the hall', () => {
  it.each([1, 2, 3, 4, 5])('of layer %i opens when its boss has fallen, and not before', (layer) => {
    for (const seed of [3, 8]) {
      const to = level(layer, 10, seed);
      const spot = to.realm.hollows.find((h) => h.kind === 'forge');
      const [anvil] = to.realm.forges;
      if (!spot || !anvil) throw new Error('no smithy');
      const before = enter(to);
      expect(before.realm?.forge).toBeNull();
      expect(to.field.isBuried(spot.id)).toBe(true);
      // No blow opens it, and no dust gives it away.
      const a = (spot.turn * Math.PI) / 180;
      before.player.place(spot.x + Math.sin(a) * 1.3, spot.z + Math.cos(a) * 1.3);
      const at = [before.player.x, before.player.z, a + Math.PI, 2.4, -1, 1] as const;
      for (let i = 0; i < 6; i++) before.realm?.strike(before, ...at, 'heavy', new Set());
      expect(walls(run(before, 3))).toEqual([]);

      const w = victory(to);
      expect(w.realm?.forge).toBeNull();
      expect(walls(run(w, FORGE.reveals + 1.5))).toContain('opens');
      expect(w.realm?.forge?.id).toBe(anvil.id);
      expect(reach(to, [w.player.x, w.player.z], true)(anvil, FORGE.reach)).toBe(true);
      // The smith has room to stand
      const [x, z] = anvil.smith;
      expect(to.field.distance(x, z)).toBeGreaterThan(0.2);
      to.field.setBuried(spot.id, true);
    }
  });

  it('is still open in a saved game, also in one that is older than the forge', () => {
    const to = level(1, 10, 3);
    const w = victory(to);
    const saved = w.realm?.snapshot(w);
    if (!saved) throw new Error('no snapshot');
    expect(saved.bosses.foreman?.won).toBe(true);
    const later = new World(3, to.map, to.field, saved);
    expect(later.realm?.forge).toBeTruthy();
    expect(to.field.wallDistance(to.realm.forges[0].x, to.realm.forges[0].z)).toBeGreaterThan(0.5);
    expect(enter(to).realm?.forge).toBeNull();
  });

  it('makes the weapon that the player asks for, for the next layer', () => {
    const w = victory(level(1, 10, 3));
    const { player: p } = w;
    expect(forgeWeapon(w, 'spear', 'rare')).toBeNull();
    expect(p.shards).toBe(0);
    for (const base of WEAPON_CLASSES)
      for (const rarity of ['rare', 'epic'] as const) {
        p.shards = FORGE.price[rarity] + 5;
        p.gear.bag.length = 0;
        const item = forgeWeapon(w, base, rarity);
        expect(item).toMatchObject({ base, rarity, level: 14 });
        expect(item?.affixes).toHaveLength(AFFIX_COUNT[rarity]);
        expect(p.gear.bag).toContain(item);
        expect(p.shards).toBe(5);
      }
  });

  it('takes nothing if the bag is full', () => {
    const w = victory(level(1, 10, 3));
    const { player: p } = w;
    p.shards = 5000;
    for (let i = 0; i < BAG; i++) forgeWeapon(w, 'daggers', 'rare');
    expect(p.gear.full).toBe(true);
    const { shards } = p;
    expect(forgeWeapon(w, 'daggers', 'rare')).toBeNull();
    expect(p.shards).toBe(shards);
  });

  it('is cheaper with Runa, and one layer full of gems pays for an epic weapon', () => {
    const w = victory(level(1, 10, 3));
    const alone = forgePrice(w, 'epic');
    w.player.pick = true;
    expect(forgePrice(w, 'epic')).toBe(Math.round(alone * FORGE.friend));
    let shards = 0;
    for (let n = 1; n < 10; n++) shards += level(1, n, 3).realm.ores.length * 3;
    // Even whoever finds only two of three veins, with the fewest gems in each
    expect(shards * 0.67).toBeGreaterThan(FORGE.price.rare);
    expect(shards).toBeGreaterThan(forgePrice(w, 'epic') * 0.9);
  });
});
