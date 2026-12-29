import { describe, expect, it } from 'vitest';
import { FORGE } from '../../src/content/forge.ts';
import { ARMOUR, FORGE_COST, PIECES, RANKS, rankCost, TIERS } from '../../src/content/gear.ts';
import { LEVELS } from '../../src/content/levels/numbers.ts';
import { ORE } from '../../src/content/ores.ts';
import { forge } from '../../src/sim/items/actions.ts';
import { addPattern } from '../../src/sim/items/parts.ts';
import { run } from './helpers.ts';
import { enter, level, reach } from './levelChecks.ts';

describe('the forge of a stage', () => {
  it('stands in the first level of every stage below the mine, and nowhere else', () => {
    for (let layer = 1; layer <= TIERS; layer++)
      for (const n of [1, 2, LEVELS])
        expect(level(layer, n, 3).realm.forges.length, `${layer}.${n}`).toBe(layer > 1 && n === 1 ? 1 : 0);
  });

  it.each([2, 3, 4, 5])(
    'of layer %i stands where the hero gets to at once, far from every enemy',
    (layer) => {
      for (const seed of [3, 8, 21]) {
        const to = level(layer, 1, seed);
        const [anvil] = to.realm.forges;
        const [x0, z0] = to.map.start;
        expect(Math.hypot(anvil.x - x0, anvil.z - z0)).toBeLessThan(40);
        expect(reach(to, [x0, z0], true)(anvil, FORGE.reach)).toBe(true);
        // The smith has room to stand
        const [x, z] = anvil.smith;
        expect(to.field.distance(x, z)).toBeGreaterThan(0.2);
        for (const p of to.realm.packs) expect(Math.hypot(p.x - anvil.x, p.z - anvil.z)).toBeGreaterThan(7);
        const w = enter(to);
        expect(w.realm?.forge?.id).toBe(anvil.id);
      }
    },
  );

  it('is used with the key for using things', () => {
    const to = level(2, 1, 3);
    const w = enter(to);
    const [anvil] = to.realm.forges;
    w.player.place(anvil.x, anvil.z + 1.6);
    run(w, 0.2);
    w.drainEvents();
    const events = run(w, 0.1, { interact: true });
    expect(events.some((e) => e.type === 'forge')).toBe(true);
  });

  it('makes all five pieces and the weapon for the stage', () => {
    const w = enter(level(2, 1, 3));
    const { player: p } = w;
    addPattern(w, 2, 0, 0);
    p.shards = PIECES.reduce((n, piece) => n + FORGE_COST[piece], 0);
    for (const piece of PIECES) expect(forge(w, piece)).toBe(true);
    expect(p.shards).toBe(0);
    for (const piece of PIECES) expect(p.kit.gear[piece]).toEqual({ tier: 2, rank: 0 });
  });

  it.each([1, 2, 3, 4])('the gems of stage %i pay for the weapon and most of the armour', (layer) => {
    let veins = 0;
    for (let n = 1; n < LEVELS; n++) veins += level(layer, n, 3).realm.ores.length;
    const gems = veins * ((ORE.shards[0] + ORE.shards[1]) / 2);
    const all = PIECES.reduce((n, p) => n + FORGE_COST[p], 0);
    // Whoever finds only two of three veins gets the weapon and the chest.
    expect(gems * 0.67).toBeGreaterThan(FORGE_COST.weapon + FORGE_COST.chest);
    expect(gems * 1.35).toBeGreaterThan(all);
  });

  it('every step at a fire costs more than the one before', () => {
    for (const piece of ['weapon', ...ARMOUR] as const)
      for (let tier = 1; tier <= TIERS; tier++) {
        let last = 0;
        for (let rank = 0; rank < RANKS; rank++) {
          const cost = rankCost(piece, { tier, rank });
          expect(cost?.scraps).toBeGreaterThan(last);
          last = cost?.scraps ?? 0;
        }
      }
  });
});
