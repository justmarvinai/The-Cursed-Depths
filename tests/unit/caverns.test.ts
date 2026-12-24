import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../src/content/balance.ts';
import { CHAMPIONS } from '../../src/content/champions.ts';
import { ENEMIES } from '../../src/content/enemies.ts';
import type { Spot } from '../../src/content/map.ts';
import { CAMP, EXIT_REACH, KEEPSAKE, LEVER } from '../../src/content/realm.ts';
import { TEXT } from '../../src/content/text/en.ts';
import { barId } from '../../src/sim/realm/ambush.ts';
import { ALL_CAMPS, layerOfCamp, openLayer, startOf } from '../../src/sim/realm/layers.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { World } from '../../src/sim/world.ts';
import { deeper } from '../tools/journey.ts';
import { run } from './helpers.ts';

const { map, field, realm: data } = openLayer(2);
const mine = openLayer(1);
const STEP = 0.4;
const COLS = Math.round(map.bounds[2] / STEP);
const ROWS = Math.round(map.bounds[3] / STEP);

/** Every spot the player can walk to from here. */
function reach([sx, sz]: Spot): (spot: Spot, near?: number) => boolean {
  const seen = new Uint8Array(COLS * ROWS);
  const start = Math.round(sz / STEP) * COLS + Math.round(sx / STEP);
  const queue = [start];
  seen[start] = 1;
  for (let i = queue.pop(); i !== undefined; i = queue.pop())
    for (const j of [i - 1, i + 1, i - COLS, i + COLS]) {
      if (seen[j] || field.distance((j % COLS) * STEP, Math.floor(j / COLS) * STEP) < PLAYER.radius) continue;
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

describe('the frost caverns', () => {
  it('uses every id only once, also together with the mine', () => {
    const ids = [data, mine.realm].flatMap((r) =>
      [
        ...r.places,
        ...r.camps,
        ...r.packs,
        ...r.chests,
        ...r.keepsakes,
        ...r.gates,
        ...r.cracks,
        ...r.ambushes,
      ].map((t) => t.id),
    );
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has a name for everything', () => {
    for (const p of data.places) expect(TEXT.places[p.id], p.id).toBeTruthy();
    for (const c of data.camps) expect(TEXT.camps[c.id], c.id).toBeTruthy();
    for (const k of data.keepsakes) expect(TEXT.keepsakes[k.id]?.note, k.id).toBeTruthy();
    expect(data.keepsakes).toHaveLength(9);
    expect(data.chests).toHaveLength(20);
    expect(data.places).toHaveLength(10);
  });

  it('is only home to those who belong to the ice', () => {
    for (const p of data.packs)
      if (p.champion) expect(ENEMIES[CHAMPIONS[p.champion].kind].cold, p.champion).toBe(true);
    const world = new World(3, map, field, {
      ...newRun(3, false, 'camp-landing', map.start[0], map.start[1]),
      layer: 2,
    });
    world.cheats.godMode = true;
    for (const p of data.packs) {
      world.player.place(p.x, p.z);
      run(world, 0.2);
    }
    expect(world.enemies.length).toBeGreaterThan(20);
    for (const e of world.enemies) expect(e.def.cold, e.def.kind).toBe(true);
  });

  it('lets the player walk to everything that is not behind a door', () => {
    doors(true);
    const can = reach(map.start);
    for (const c of data.camps) expect(can([c.x, c.z], CAMP.reach - 0.4), c.id).toBe(c.id !== 'camp-warden');
    for (const p of data.packs) expect(can([p.x, p.z], 1.5), p.id).toBe(true);
    for (const a of data.ambushes) expect(can([a.x, a.z], 1.5), a.id).toBe(true);
    for (const t of data.traders) expect(can([t.x, t.z], 2), t.id).toBe(true);
    for (const g of data.gates)
      if (g.lever) expect(can([g.lever[0], g.lever[1]], LEVER.reach - 0.3), g.id).toBe(true);
    expect(can(data.exit as Spot, 2)).toBe(false);
    const hidden = data.chests.filter((c) => !can([c.x, c.z], 1.4)).map((c) => c.id);
    expect(hidden.sort()).toEqual(['chest-expedition-secret', 'chest-landing-secret', 'chest-quarry-secret']);
  });

  it('opens everything in the end', () => {
    doors(false);
    const can = reach(map.start);
    expect(can(data.exit as Spot, EXIT_REACH)).toBe(true);
    for (const c of data.chests) expect(can([c.x, c.z], 1.4), c.id).toBe(true);
    for (const k of data.keepsakes) expect(can([k.x, k.z], KEEPSAKE.reach - 0.3), k.id).toBe(true);
    for (const c of data.camps) expect(can([c.x, c.z], CAMP.reach - 0.4), c.id).toBe(true);
  });

  it('locks its arenas completely', () => {
    doors(true);
    for (const a of data.ambushes) {
      for (const i of a.bars.keys()) field.setClosed(barId(a.id, i), true);
      expect(reach([a.x, a.z + 1.4])(map.start, 2), a.id).toBe(false);
      for (const s of a.spawns) expect(field.distance(s[0], s[1]), a.id).toBeGreaterThan(0.5);
      for (const i of a.bars.keys()) field.setClosed(barId(a.id, i), false);
      expect(reach([a.x, a.z + 1.4])(map.start, 2), a.id).toBe(true);
    }
  });

  it('hangs vents and spears on real walls', () => {
    const { vents = [], spears = [] } = map.traps ?? {};
    expect(vents.length).toBeGreaterThan(3);
    expect(spears.length).toBeGreaterThan(3);
    for (const [x, z] of [...vents, ...spears])
      expect(Math.abs(field.wallDistance(x, z)), `${x.toFixed(1)}/${z.toFixed(1)}`).toBeLessThan(0.35);
  });

  it('keeps fires and the way in away from every danger', () => {
    for (const c of data.camps)
      for (const p of data.packs)
        expect(Math.hypot(c.x - p.x, c.z - p.z), `${c.id} ${p.id}`).toBeGreaterThan(8);
  });
});

describe('two layers', () => {
  it('knows where every fire burns', () => {
    expect(layerOfCamp('camp-adit')).toBe(1);
    expect(layerOfCamp('camp-breath')).toBe(2);
    expect(ALL_CAMPS.filter((c) => c.layer === 2)).toHaveLength(data.camps.length);
    expect(startOf(2).camp).toBe('camp-landing');
  });

  it('takes the hero down with everything they own, and back up again', () => {
    const { map: m, field: f } = mine;
    const above = new World(8, m, f, newRun(8, false, 'camp-adit', m.start[0], m.start[1]));
    above.player.gold = 77;
    const { realm } = above;
    if (!realm) throw new Error('no realm');
    realm.chests[2].done = true;
    const below = deeper(above);
    expect(below.layer).toBe(2);
    expect(below.player.gold).toBe(77);
    expect(below.realm?.camp).toBe('camp-landing');
    if (!below.realm) throw new Error('no realm');
    below.realm.chests[4].done = true;
    const back = below.realm.elsewhere(below, mine, 'camp-adit');
    expect(back.layer).toBe(1);
    expect(back.chests).toEqual(
      expect.arrayContaining([realm.chests[2].spot.id, below.realm.chests[4].spot.id]),
    );
    expect(back.camps).toEqual(expect.arrayContaining(['camp-adit', 'camp-landing']));
  });

  it('never keeps a hero who was pushed into a gap', () => {
    const world = new World(3, map, field, {
      ...newRun(3, false, 'camp-landing', map.start[0], map.start[1]),
      layer: 2,
    });
    const { player: p } = world;
    const free = [map.start[0], map.start[1]];
    p.place(free[0], free[1]);
    run(world, 0.2);
    // Between things that stand so close together that nobody gets out by walking
    p.x = 77.8;
    p.z = 18;
    run(world, 1.6, { moveX: 1 });
    expect(Math.hypot(p.x - free[0], p.z - free[1])).toBeLessThan(8);
    expect(field.distance(p.x, p.z)).toBeGreaterThan(PLAYER.radius - 0.02);
  });

  it('leaves a hero alone who only walks against a wall', () => {
    const world = new World(3, map, field, {
      ...newRun(3, false, 'camp-landing', map.start[0], map.start[1]),
      layer: 2,
    });
    const { player: p } = world;
    run(world, 4, { moveX: -1 });
    const { x, z } = p;
    run(world, 3, { moveX: -1 });
    expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(0.3);
  });
});
