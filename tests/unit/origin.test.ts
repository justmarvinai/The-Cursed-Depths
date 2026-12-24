import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../src/content/balance.ts';
import { CHAMPIONS } from '../../src/content/champions.ts';
import { CORRUPTED, ENEMIES } from '../../src/content/enemies.ts';
import type { Spot } from '../../src/content/map.ts';
import { CAMP, KEEPSAKE, LEVER } from '../../src/content/realm.ts';
import { TEXT } from '../../src/content/text/en.ts';
import { CANDLE, WELL } from '../../src/content/tomb.ts';
import { UNQUIET } from '../../src/content/unquietOne.ts';
import { barId } from '../../src/sim/realm/ambush.ts';
import { bossBar } from '../../src/sim/realm/bossFight.ts';
import { ALL_CAMPS, layerOfCamp, openLayer, startOf } from '../../src/sim/realm/layers.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { World } from '../../src/sim/world.ts';
import { run } from './helpers.ts';

const { map, field, realm: data } = openLayer(5);
const STEP = 0.4;
const COLS = Math.round(map.bounds[2] / STEP);
const ROWS = Math.round(map.bounds[3] / STEP);

/** Every spot the hero can walk to from here. With `flies` the void does not count. */
function reach([sx, sz]: Spot, flies = false): (spot: Spot, near?: number) => boolean {
  const seen = new Uint8Array(COLS * ROWS);
  const start = Math.round(sz / STEP) * COLS + Math.round(sx / STEP);
  const queue = [start];
  seen[start] = 1;
  for (let i = queue.pop(); i !== undefined; i = queue.pop())
    for (const j of [i - 1, i + 1, i - COLS, i + COLS]) {
      const [x, z] = [(j % COLS) * STEP, Math.floor(j / COLS) * STEP];
      if (seen[j] || field.distance(x, z) < PLAYER.radius) continue;
      if (!flies && field.chasmDistance(x, z) > -0.1) continue;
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
  for (const b of data.bosses) for (const i of b.bars.keys()) field.setClosed(bossBar(b.id, i), false);
};
const at = (x: number, z: number): string => `${x.toFixed(1)}/${z.toFixed(1)}`;

describe('the origin of the curse', () => {
  it('uses every id only once, also together with the other layers', () => {
    const ids = [1, 2, 3, 4, 5].flatMap((n) => {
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
    for (const b of data.bosses) expect(TEXT.bosses[b.id], b.id).toBeTruthy();
    expect(TEXT.layers[5]).toBeTruthy();
    expect(data.keepsakes).toHaveLength(9);
    expect(data.chests).toHaveLength(20);
    expect(data.places).toHaveLength(10);
    expect(data.camps).toHaveLength(7);
    expect(data.packs.filter((p) => p.champion)).toHaveLength(8);
    // Below this layer there is nothing.
    expect(data.exit).toBeNull();
  });

  it('is home to the dead of the tomb and to those the curse has brought down', () => {
    const HERE: string[] = ['graveHand', 'delver', 'shade', 'shardCaster', 'tombGuardian', 'graveSinger'];
    const met = new Set<string>();
    for (const p of data.packs) {
      if (p.champion) expect(HERE).toContain(ENEMIES[CHAMPIONS[p.champion].kind].kind);
      for (const k of p.kinds ?? []) {
        met.add(k);
        expect([...HERE, ...CORRUPTED]).toContain(k);
      }
    }
    for (const k of CORRUPTED) expect(met, k).toContain(k);
    const world = new World(3, map, field, {
      ...newRun(3, false, 'camp-door', map.start[0], map.start[1]),
      layer: 5,
    });
    world.cheats.godMode = true;
    for (const p of data.packs) {
      world.player.place(p.x, p.z);
      run(world, 0.2);
    }
    expect(world.enemies.length).toBeGreaterThan(20);
    for (const e of world.enemies.filter((n) => n.def.role !== 'boss'))
      expect([...HERE, ...CORRUPTED]).toContain(e.def.kind);
  });

  it('lets the hero walk to everything that matters without a jump', () => {
    doors(true);
    const can = reach(map.start);
    // The last fire burns behind the gate that three seals hold.
    for (const c of data.camps) expect(can([c.x, c.z], CAMP.reach - 0.4), c.id).toBe(c.id !== 'camp-last');
    for (const p of data.packs) expect(can([p.x, p.z], 1.6), p.id).toBe(true);
    for (const a of data.ambushes) expect(can([a.x, a.z], 1.5), a.id).toBe(true);
    for (const t of data.traders) expect(can([t.x, t.z], 2), t.id).toBe(true);
    for (const g of data.gates)
      if (g.lever) expect(can([g.lever[0], g.lever[1]], LEVER.reach - 0.3), g.id).toBe(true);
    // Only a dash or a heavy blow leads to these.
    const hidden = data.chests.filter((c) => !can([c.x, c.z], 1.4)).map((c) => c.id);
    expect(hidden.sort()).toEqual(
      [
        'chest-bones-secret',
        'chest-door-secret',
        'chest-gallery-secret',
        'chest-nave-island',
        'chest-nave-secret',
        'chest-shift-island',
      ].sort(),
    );
  });

  it('has shortcuts: without the levers the way round is long', () => {
    doors(true);
    for (const g of data.gates.filter((d) => d.lever)) {
      const can = reach(map.start);
      const turn = (g.turn * Math.PI) / 180;
      const [dx, dz] = [Math.sin(turn) * 1.6, Math.cos(turn) * 1.6];
      expect(can([g.x - dx, g.z - dz], 1), g.id).toBe(true);
      expect(can([g.x + dx, g.z + dz], 1), g.id).toBe(true);
    }
  });

  it('opens everything in the end', () => {
    doors(false);
    const all = reach(map.start, true);
    for (const c of data.chests) expect(all([c.x, c.z], 1.4), c.id).toBe(true);
    for (const k of data.keepsakes) expect(all([k.x, k.z], KEEPSAKE.reach - 0.3), k.id).toBe(true);
    for (const c of data.camps) expect(all([c.x, c.z], CAMP.reach - 0.4), c.id).toBe(true);
    const [tomb] = data.bosses;
    expect(reach(map.start)([tomb.x, tomb.z + 1], 2)).toBe(true);
  });

  it('locks its arenas completely, and nobody comes out of the void', () => {
    doors(true);
    for (const a of data.ambushes) {
      for (const i of a.bars.keys()) field.setClosed(barId(a.id, i), true);
      expect(reach([a.x, a.z + 1.4], true)(map.start, 2), a.id).toBe(false);
      for (const s of a.spawns) {
        expect(field.distance(s[0], s[1]), `${a.id} ${s}`).toBeGreaterThan(0.5);
        expect(field.chasmDistance(s[0], s[1]), `${a.id} ${s}`).toBeLessThan(-0.4);
      }
      for (const i of a.bars.keys()) field.setClosed(barId(a.id, i), false);
      expect(reach([a.x, a.z + 1.4])(map.start, 2), a.id).toBe(true);
    }
  });

  it('keeps the chamber closed until three seals are broken, and empty but for the tomb and its candles', () => {
    doors(true);
    const [tomb] = data.bosses;
    const middle: Spot = [tomb.x, tomb.z + 6];
    expect(reach(map.start)(middle, 2)).toBe(false);
    field.setClosed('gate-chamber', false);
    expect(reach(map.start)(middle, 2)).toBe(true);
    field.setClosed('gate-chamber', true);
    const [x0, z0, x1, z1] = tomb.hall;
    const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    for (const p of map.props) {
      const far = Math.hypot(p.x - cx, p.z - cz);
      if (far > 11.4 || p.kind === 'tombGrand' || (p.y ?? 0) > 0.6) continue;
      expect(['tombSlab', 'tombTablet'], `${p.kind} ${at(p.x, p.z)}`).toContain(p.kind);
    }
    expect(tomb.seats).toHaveLength(4);
    for (const [x, z] of tomb.seats ?? []) {
      expect(field.distance(x, z)).toBeGreaterThan(UNQUIET.ritual.radius);
      expect(Math.hypot(x - cx, z - cz)).toBeLessThan(UNQUIET.arena - 1);
    }
    const near = (map.traps?.candles ?? []).filter(
      ([x, z]) => Math.hypot(x - cx, z - cz) < UNQUIET.arena + 1,
    );
    expect(near).toHaveLength(8);
  });

  it('puts its dangers on firm, open ground, and far enough from each other to be fair', () => {
    const { rifts = [], wells = [], candles = [], glooms = [] } = map.traps ?? {};
    expect(rifts.length).toBeGreaterThan(14);
    expect(wells.length).toBeGreaterThan(7);
    expect(candles.length).toBeGreaterThan(24);
    expect(glooms.length).toBeGreaterThan(4);
    const all: Spot[] = [...rifts, ...wells, ...candles].map(([x, z]) => [x, z]);
    for (const [i, [x, z]] of all.entries()) {
      expect(field.distance(x, z), at(x, z)).toBeGreaterThan(0.3);
      expect(field.chasmDistance(x, z), at(x, z)).toBeLessThan(-0.4);
      for (const [ox, oz] of all.slice(i + 1))
        expect(Math.hypot(ox - x, oz - z), at(x, z)).toBeGreaterThan(1.8);
    }
    for (const c of data.camps) {
      for (const [x, z] of rifts)
        expect(Math.hypot(c.x - x, c.z - z), `${c.id} ${at(x, z)}`).toBeGreaterThan(3.4);
      for (const [x, z] of wells)
        expect(Math.hypot(c.x - x, c.z - z), `${c.id} ${at(x, z)}`).toBeGreaterThan(WELL.radius + 1);
    }
  });

  it('has a candle near every way that the darkness takes', () => {
    const { candles = [], glooms = [] } = map.traps ?? {};
    for (const g of glooms)
      expect(
        g.points.some(([x, z]) =>
          candles.some(([cx, cz]) => Math.hypot(cx - x, cz - z) < g.radius + CANDLE.radius),
        ),
        at(...g.points[0]),
      ).toBe(true);
  });

  it('keeps solid things away from the void', () => {
    for (const p of map.props) {
      // Broken floors float above it, and cloths hang from the ceiling.
      if (/tombFloat/.test(p.kind) || (p.y ?? 0) > 0.6) continue;
      expect(field.chasmDistance(p.x, p.z), `${p.kind} ${at(p.x, p.z)}`).toBeLessThan(0.1);
    }
  });

  it('keeps fires and the way in away from every danger', () => {
    for (const c of data.camps)
      for (const p of data.packs)
        expect(Math.hypot(c.x - p.x, c.z - p.z), `${c.id} ${p.id}`).toBeGreaterThan(8);
  });

  it('knows where every fire burns', () => {
    expect(layerOfCamp('camp-echoes')).toBe(5);
    expect(ALL_CAMPS.filter((c) => c.layer === 5)).toHaveLength(data.camps.length);
    expect(startOf(5).camp).toBe('camp-door');
  });
});
