import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../src/content/balance.ts';
import { CHAMPIONS } from '../../src/content/champions.ts';
import { ENEMIES } from '../../src/content/enemies.ts';
import { LAVA } from '../../src/content/fire.ts';
import type { Spot } from '../../src/content/map.ts';
import { CAMP, EXIT_REACH, KEEPSAKE, LEVER } from '../../src/content/realm.ts';
import { TEXT } from '../../src/content/text/en.ts';
import { barId } from '../../src/sim/realm/ambush.ts';
import { ALL_CAMPS, layerOfCamp, openLayer, startOf } from '../../src/sim/realm/layers.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { World } from '../../src/sim/world.ts';
import { run } from './helpers.ts';

const { map, field, realm: data } = openLayer(3);
const STEP = 0.4;
const COLS = Math.round(map.bounds[2] / STEP);
const ROWS = Math.round(map.bounds[3] / STEP);
const { slabs = [] } = map.traps ?? {};

/** Every spot the hero can walk to from here. Without `burns` they never set a foot into the lava. */
function reach([sx, sz]: Spot, burns = false): (spot: Spot, near?: number) => boolean {
  const seen = new Uint8Array(COLS * ROWS);
  const start = Math.round(sz / STEP) * COLS + Math.round(sx / STEP);
  const queue = [start];
  seen[start] = 1;
  for (let i = queue.pop(); i !== undefined; i = queue.pop())
    for (const j of [i - 1, i + 1, i - COLS, i + COLS]) {
      const [x, z] = [(j % COLS) * STEP, Math.floor(j / COLS) * STEP];
      if (seen[j] || field.distance(x, z) < PLAYER.radius) continue;
      if (!burns && field.lavaDistance(x, z) > LAVA.rim) continue;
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
const [lake] = data.bosses;

describe('the lava chambers', () => {
  it('uses every id only once, also together with the other layers', () => {
    const ids = [data, openLayer(1).realm, openLayer(2).realm].flatMap((r) =>
      [
        ...r.places,
        ...r.camps,
        ...r.packs,
        ...r.chests,
        ...r.keepsakes,
        ...r.gates,
        ...r.cracks,
        ...r.ambushes,
        ...r.bosses,
      ].map((t) => t.id),
    );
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
    expect(TEXT.layers[3]).toBeTruthy();
    expect(TEXT.descent[3]).toBeTruthy();
    expect(data.keepsakes).toHaveLength(9);
    expect(data.chests).toHaveLength(20);
    expect(data.places).toHaveLength(10);
    expect(data.camps).toHaveLength(7);
    expect(data.packs.filter((p) => p.champion)).toHaveLength(8);
  });

  it('is only home to those who belong to the fire', () => {
    const LAVA_ONES = ['magmaTick', 'salamander', 'fireDemon', 'ashHound', 'lavaGolem', 'cinderPriest'];
    for (const p of data.packs) {
      if (p.champion) expect(LAVA_ONES).toContain(ENEMIES[CHAMPIONS[p.champion].kind].kind);
      for (const k of p.kinds ?? []) expect(LAVA_ONES).toContain(k);
    }
    const world = new World(3, map, field, {
      ...newRun(3, false, 'camp-stair', map.start[0], map.start[1]),
      layer: 3,
    });
    world.cheats.godMode = true;
    for (const p of data.packs) {
      world.player.place(p.x, p.z);
      run(world, 0.2);
    }
    expect(world.enemies.length).toBeGreaterThan(20);
    for (const e of world.enemies.filter((n) => n.def.role !== 'boss')) {
      expect(LAVA_ONES).toContain(e.def.kind);
      if (!e.def.wades) expect(field.lavaDistance(e.x, e.z), e.def.kind).toBeLessThan(LAVA.rim);
    }
  });

  it('lets the hero walk to everything that matters without burning their feet', () => {
    doors(true);
    const can = reach(map.start);
    for (const c of data.camps) expect(can([c.x, c.z], CAMP.reach - 0.4), c.id).toBe(c.id !== 'camp-hearth');
    // Two named ones wait behind a stream.
    const across = data.packs.filter((p) => !can([p.x, p.z], 1.5)).map((p) => p.id);
    expect(across.sort()).toEqual(['mouths-nook', 'slag-east']);
    for (const a of data.ambushes) expect(can([a.x, a.z], 1.5), a.id).toBe(true);
    for (const t of data.traders) expect(can([t.x, t.z], 2), t.id).toBe(true);
    for (const g of data.gates)
      if (g.lever) expect(can([g.lever[0], g.lever[1]], LEVER.reach - 0.3), g.id).toBe(true);
    expect(can(data.exit as Spot, 2)).toBe(false);
    // Only a dash, floating stones or a heavy blow lead to these.
    const hidden = data.chests.filter((c) => !can([c.x, c.z], 1.4)).map((c) => c.id);
    expect(hidden.sort()).toEqual(
      [
        'chest-ash-nook',
        'chest-slag-east',
        'chest-causeway-island',
        'chest-chapel-altar',
        'chest-chapel-secret',
        'chest-foundry-secret',
        'chest-mouths-nook',
        'chest-organ-low',
        'chest-river-nook',
        'chest-stair-secret',
        'chest-stair-stream',
      ].sort(),
    );
  });

  it('opens everything in the end', () => {
    doors(false);
    const all = reach(map.start, true);
    for (const c of data.chests) expect(all([c.x, c.z], 1.4), c.id).toBe(true);
    for (const k of data.keepsakes) expect(all([k.x, k.z], KEEPSAKE.reach - 0.3), k.id).toBe(true);
    for (const c of data.camps) expect(all([c.x, c.z], CAMP.reach - 0.4), c.id).toBe(true);
    // The way down leads over the lake, as soon as it has turned to stone.
    expect(reach(map.start)(data.exit as Spot, EXIT_REACH)).toBe(false);
    field.cooled = lake.lake ?? null;
    expect(reach(map.start)(data.exit as Spot, EXIT_REACH)).toBe(true);
    field.cooled = null;
  });

  it('locks its arenas completely, also for those who wade through lava', () => {
    doors(true);
    for (const a of data.ambushes) {
      for (const i of a.bars.keys()) field.setClosed(barId(a.id, i), true);
      expect(reach([a.x, a.z + 1.4], true)(map.start, 2), a.id).toBe(false);
      for (const s of a.spawns) expect(field.dry(s[0], s[1]), `${a.id} ${s}`).toBeGreaterThan(0.4);
      for (const i of a.bars.keys()) field.setClosed(barId(a.id, i), false);
      expect(reach([a.x, a.z + 1.4])(map.start, 2), a.id).toBe(true);
    }
  });

  it('hangs jets on real walls, and nothing else into the lava', () => {
    const { jets = [], geysers = [] } = map.traps ?? {};
    expect(jets.length).toBeGreaterThan(8);
    expect(geysers.length).toBeGreaterThan(8);
    for (const [x, z] of jets)
      expect(Math.abs(field.wallDistance(x, z)), `${x.toFixed(1)}/${z.toFixed(1)}`).toBeLessThan(0.35);
    for (const [x, z] of geysers)
      expect(field.dry(x, z), `${x.toFixed(1)}/${z.toFixed(1)}`).toBeGreaterThan(0.3);
    for (const p of map.props)
      if (!/lavaAltar|lavaStatue/.test(p.kind) && (p.y ?? 0) < 0.6)
        expect(field.lavaDistance(p.x, p.z), `${p.kind} ${p.x.toFixed(1)}/${p.z.toFixed(1)}`).toBeLessThan(
          0.1,
        );
  });

  it('lays floating stones where they are needed', () => {
    expect(slabs.length).toBeGreaterThan(4);
    for (const [x, z] of slabs) expect(field.lavaDistance(x, z)).toBeGreaterThan(0.2);
  });

  it('keeps fires and the way in away from every danger', () => {
    for (const c of data.camps)
      for (const p of data.packs)
        expect(Math.hypot(c.x - p.x, c.z - p.z), `${c.id} ${p.id}`).toBeGreaterThan(8);
  });

  it('knows where every fire burns', () => {
    expect(layerOfCamp('camp-mouths')).toBe(3);
    expect(ALL_CAMPS.filter((c) => c.layer === 3)).toHaveLength(data.camps.length);
    expect(startOf(3).camp).toBe('camp-stair');
  });
});
