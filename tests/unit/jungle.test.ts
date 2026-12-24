import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../src/content/balance.ts';
import { CHAMPIONS } from '../../src/content/champions.ts';
import { ENEMIES } from '../../src/content/enemies.ts';
import type { Spot } from '../../src/content/map.ts';
import { CAMP, EXIT_REACH, KEEPSAKE, LEVER } from '../../src/content/realm.ts';
import { TEXT } from '../../src/content/text/en.ts';
import { BOG } from '../../src/content/wild.ts';
import { barId } from '../../src/sim/realm/ambush.ts';
import { ALL_CAMPS, layerOfCamp, openLayer, startOf } from '../../src/sim/realm/layers.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { World } from '../../src/sim/world.ts';
import { run } from './helpers.ts';

const { map, field, realm: data } = openLayer(4);
const STEP = 0.4;
const COLS = Math.round(map.bounds[2] / STEP);
const ROWS = Math.round(map.bounds[3] / STEP);

/** Every spot the hero can walk to from here. Without `wades` they never set a foot into the poison. */
function reach([sx, sz]: Spot, wades = false): (spot: Spot, near?: number) => boolean {
  const seen = new Uint8Array(COLS * ROWS);
  const start = Math.round(sz / STEP) * COLS + Math.round(sx / STEP);
  const queue = [start];
  seen[start] = 1;
  for (let i = queue.pop(); i !== undefined; i = queue.pop())
    for (const j of [i - 1, i + 1, i - COLS, i + COLS]) {
      const [x, z] = [(j % COLS) * STEP, Math.floor(j / COLS) * STEP];
      if (seen[j] || field.distance(x, z) < PLAYER.radius) continue;
      if (!wades && field.bogDistance(x, z) > BOG.rim) continue;
      seen[j] = 1;
      queue.push(j);
    }
  return ([x, z], near = 1) => {
    for (let r = Math.floor((z - near) / STEP); r <= (z + near) / STEP; r++)
      for (let c = Math.floor((x - near) / STEP); c <= (x + near) / STEP; c++)
        if (seen[r * COLS + c] && Math.hypot(c * STEP - x, r * STEP - z) <= near) return true;
    return false;
  };
}

const doors = (closed: boolean): void => {
  for (const d of [...data.gates, ...data.cracks]) field.setClosed(d.id, closed);
  for (const a of data.ambushes) for (const i of a.bars.keys()) field.setClosed(barId(a.id, i), false);
};
const at = (x: number, z: number): string => `${x.toFixed(1)}/${z.toFixed(1)}`;

describe('the enchanted jungle', () => {
  it('uses every id only once, also together with the other layers', () => {
    const ids = [1, 2, 3, 4].flatMap((n) => {
      const r = openLayer(n).realm;
      return [
        ...r.places,
        ...r.camps,
        ...r.packs,
        ...r.chests,
        ...r.keepsakes,
        ...r.gates,
        ...r.cracks,
        ...r.ambushes,
        ...r.bosses,
      ].map((t) => t.id);
    });
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has a name for everything', () => {
    for (const p of data.places) expect(TEXT.places[p.id], p.id).toBeTruthy();
    for (const c of data.camps) expect(TEXT.camps[c.id], c.id).toBeTruthy();
    for (const k of data.keepsakes) expect(TEXT.keepsakes[k.id]?.note, k.id).toBeTruthy();
    for (const b of data.bosses) {
      expect(TEXT.bosses[b.id], b.id).toBeTruthy();
      expect(TEXT.graveSeals[b.id], b.id).toBeTruthy();
    }
    expect(TEXT.layers[4]).toBeTruthy();
    expect(TEXT.descent[4]).toBeTruthy();
    expect(data.keepsakes).toHaveLength(9);
    expect(data.chests).toHaveLength(20);
    expect(data.places).toHaveLength(10);
    expect(data.camps).toHaveLength(7);
    expect(data.packs.filter((p) => p.champion)).toHaveLength(8);
  });

  it('is only home to those who belong to the jungle', () => {
    const WILD = ['thornling', 'rootwalker', 'spittingBloom', 'bladeMantis', 'hornedBeetle', 'sporeMother'];
    for (const p of data.packs) {
      if (p.champion) expect(WILD).toContain(ENEMIES[CHAMPIONS[p.champion].kind].kind);
      for (const k of p.kinds ?? []) expect(WILD).toContain(k);
    }
    const world = new World(3, map, field, {
      ...newRun(3, false, 'camp-gate', map.start[0], map.start[1]),
      layer: 4,
    });
    world.cheats.godMode = true;
    for (const p of data.packs) {
      world.player.place(p.x, p.z);
      run(world, 0.2);
    }
    expect(world.enemies.length).toBeGreaterThan(20);
    for (const e of world.enemies.filter((n) => n.def.role !== 'boss')) expect(WILD).toContain(e.def.kind);
  });

  it('lets the hero walk to everything that matters without touching the poison', () => {
    doors(true);
    const can = reach(map.start);
    for (const c of data.camps) expect(can([c.x, c.z], CAMP.reach - 0.4), c.id).toBe(c.id !== 'camp-heart');
    for (const p of data.packs) expect(can([p.x, p.z], 1.6), p.id).toBe(true);
    for (const a of data.ambushes) expect(can([a.x, a.z], 1.5), a.id).toBe(true);
    for (const t of data.traders) expect(can([t.x, t.z], 2), t.id).toBe(true);
    for (const g of data.gates)
      if (g.lever) expect(can([g.lever[0], g.lever[1]], LEVER.reach - 0.3), g.id).toBe(true);
    expect(can(data.exit as Spot, 2)).toBe(false);
    // Only a dash or a heavy blow leads to these.
    const hidden = data.chests.filter((c) => !can([c.x, c.z], 1.4)).map((c) => c.id);
    expect(hidden.sort()).toEqual(
      [
        'chest-ferns-stream',
        'chest-gate-secret',
        'chest-gardens-nook',
        'chest-gardens-secret',
        'chest-mire-island',
        'chest-tree-nook',
        'chest-tree-secret',
      ].sort(),
    );
  });

  it('has shortcuts: without the levers the way round is long', () => {
    doors(true);
    for (const g of data.gates.filter((d) => d.lever)) {
      field.setClosed(g.id, true);
      // Both sides of the gate can be reached, but only the way round leads there.
      const can = reach(map.start);
      expect(can([g.x, g.z - 1.6], 1), g.id).toBe(true);
      expect(can([g.x, g.z + 1.6], 1), g.id).toBe(true);
    }
  });

  it('opens everything in the end', () => {
    doors(false);
    const all = reach(map.start, true);
    for (const c of data.chests) expect(all([c.x, c.z], 1.4), c.id).toBe(true);
    for (const k of data.keepsakes) expect(all([k.x, k.z], KEEPSAKE.reach - 0.3), k.id).toBe(true);
    for (const c of data.camps) expect(all([c.x, c.z], CAMP.reach - 0.4), c.id).toBe(true);
    expect(reach(map.start)(data.exit as Spot, EXIT_REACH)).toBe(true);
  });

  it('locks its arenas completely, also for those who wade', () => {
    doors(true);
    for (const a of data.ambushes) {
      for (const i of a.bars.keys()) field.setClosed(barId(a.id, i), true);
      expect(reach([a.x, a.z + 1.4], true)(map.start, 2), a.id).toBe(false);
      for (const s of a.spawns) {
        expect(field.distance(s[0], s[1]), `${a.id} ${s}`).toBeGreaterThan(0.5);
        expect(field.bogDistance(s[0], s[1]), `${a.id} ${s}`).toBeLessThan(-0.4);
      }
      for (const i of a.bars.keys()) field.setClosed(barId(a.id, i), false);
      expect(reach([a.x, a.z + 1.4])(map.start, 2), a.id).toBe(true);
    }
  });

  it('locks the clearing of the Root on both sides', () => {
    doors(true);
    field.setClosed('gate-heart', false);
    const [root] = data.bosses;
    expect(reach([root.x, root.z + 6])(map.start, 2)).toBe(true);
    expect(reach([root.x, root.z + 6])(data.exit as Spot, 2)).toBe(false);
    // Nothing stands in the clearing but the tree. Moss lies flat.
    for (const p of map.props) {
      const far = Math.hypot(p.x - root.x, p.z - root.z);
      if (far < 11.4) expect(p.kind, at(p.x, p.z)).toBe('jungleMoss');
    }
    field.setClosed('gate-heart', true);
  });

  it('plants its dangers on dry, open ground, and far enough from each other to be fair', () => {
    const { vines = [], snappers = [], puffs = [], dewcups = [] } = map.traps ?? {};
    expect(vines.length).toBeGreaterThan(20);
    expect(snappers.length).toBeGreaterThan(14);
    expect(puffs.length).toBeGreaterThan(12);
    expect(dewcups.length).toBeGreaterThan(18);
    const all = [...vines, ...snappers, ...puffs, ...dewcups];
    for (const [i, [x, z]] of all.entries()) {
      expect(field.distance(x, z), at(x, z)).toBeGreaterThan(0.3);
      expect(field.bogDistance(x, z), at(x, z)).toBeLessThan(0);
      expect(field.pondDistance(x, z), at(x, z)).toBeLessThan(0);
      for (const [ox, oz] of all.slice(i + 1))
        expect(Math.hypot(ox - x, oz - z), at(x, z)).toBeGreaterThan(1.8);
    }
    for (const c of data.camps)
      for (const [x, z] of [...vines, ...snappers, ...puffs])
        expect(Math.hypot(c.x - x, c.z - z), `${c.id} ${at(x, z)}`).toBeGreaterThan(3.4);
  });

  it('keeps solid things out of the water', () => {
    for (const p of map.props) {
      // Leaves swim, and curtains of vines hang above it.
      if (/junglePads|jungleVines/.test(p.kind) || (p.y ?? 0) > 0.6) continue;
      expect(field.bogDistance(p.x, p.z), `${p.kind} ${at(p.x, p.z)}`).toBeLessThan(0.1);
      expect(field.pondDistance(p.x, p.z), `${p.kind} ${at(p.x, p.z)}`).toBeLessThan(0.1);
    }
  });

  it('always has clear water near the poison', () => {
    const { dewcups = [] } = map.traps ?? {};
    for (const place of data.places) {
      const [x0, z0, x1, z1] = place.area;
      const cups = dewcups.filter(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1);
      expect(cups.length, place.id).toBeGreaterThan(1);
    }
  });

  it('keeps fires and the way in away from every danger', () => {
    for (const c of data.camps)
      for (const p of data.packs)
        expect(Math.hypot(c.x - p.x, c.z - p.z), `${c.id} ${p.id}`).toBeGreaterThan(8);
  });

  it('knows where every fire burns', () => {
    expect(layerOfCamp('camp-mire')).toBe(4);
    expect(ALL_CAMPS.filter((c) => c.layer === 4)).toHaveLength(data.camps.length);
    expect(startOf(4).camp).toBe('camp-gate');
  });
});
