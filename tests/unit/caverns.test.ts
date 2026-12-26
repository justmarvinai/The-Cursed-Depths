import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../src/content/balance.ts';
import { ENEMIES } from '../../src/content/enemies.ts';
import { STAGE } from '../../src/content/realm.ts';
import { depthOfCamp } from '../../src/sim/realm/layers.ts';
import { World } from '../../src/sim/world.ts';
import { deeper } from '../tools/journey.ts';
import { run } from './helpers.ts';
import { at, checkLevels, enter, level } from './levelChecks.ts';

checkLevels(STAGE.frost);

describe('the frost caverns', () => {
  it('are only home to those who do not feel the cold', () => {
    for (const p of level(STAGE.frost, 6).realm.packs)
      for (const k of p.kinds) expect(ENEMIES[k].cold, `${p.id} ${k}`).toBe(true);
  });

  it.each([1, 3, 5, 6, 8, 9])('hang vents and spears on real walls in level %i', (n) => {
    const { map, field } = level(STAGE.frost, n);
    const { vents = [], spears = [] } = map.traps ?? {};
    for (const [x, z] of [...vents, ...spears])
      expect(Math.abs(field.wallDistance(x, z)), at(x, z)).toBeLessThan(0.35);
  });

  it('have cold vents and spears in most of their levels', () => {
    const all = [2, 3, 4, 5, 6, 7, 8, 9].map((n) => level(STAGE.frost, n).map.traps);
    expect(all.filter((t) => (t?.vents?.length ?? 0) + (t?.spears?.length ?? 0) > 1).length).toBeGreaterThan(
      5,
    );
  });
});

describe('from level to level', () => {
  it('every fire knows where it burns', () => {
    expect(depthOfCamp('camp-adit')).toEqual({ layer: 1, level: 1 });
    expect(depthOfCamp('camp-warden')).toEqual({ layer: 3, level: 10 });
    expect(depthOfCamp('fire-3.7')).toEqual({ layer: 3, level: 7 });
    expect(depthOfCamp('fire-4.9-door')).toEqual({ layer: 4, level: 9 });
    // This one was built by hand, and only sounds like a door.
    expect(depthOfCamp('camp-door')).toEqual({ layer: 5, level: 1 });
  });

  it('takes the hero down with everything they own, and back up again', () => {
    const to = level(1, 9, 8);
    const above = enter(to, 8);
    above.player.gold = 77;
    const { realm } = above;
    if (!realm) throw new Error('no realm');
    realm.chests[2].done = true;
    for (const c of realm.camps) c.done = c.spot.id === 'fire-1.9-door' || c.done;
    const boss = deeper(above);
    expect([boss.layer, boss.realm?.level]).toEqual([1, 10]);
    const below = deeper(boss);
    expect([below.layer, below.realm?.level]).toEqual([2, 1]);
    expect(below.player.gold).toBe(77);
    expect(below.realm?.camp).toBe('camp-gate');
    if (!below.realm) throw new Error('no realm');
    below.realm.chests[1].done = true;
    // By fire: next to it. Through the door: in front of it.
    const back = below.realm.elsewhere(below, to, { camp: 'camp-crystal' });
    expect([back.layer, back.level, back.camp]).toEqual([1, 9, 'camp-crystal']);
    expect(back.chests).toEqual(
      expect.arrayContaining([realm.chests[2].spot.id, below.realm.chests[1].spot.id]),
    );
    expect(back.camps).toEqual(expect.arrayContaining(['fire-1.9', 'camp-foreman', 'camp-gate']));
    const up = below.realm.elsewhere(below, to, { up: true });
    expect(Math.hypot(up.x - (to.realm.door?.x ?? 0), up.z - (to.realm.door?.z ?? 0))).toBeLessThan(4);
    expect(new World(8, to.map, to.field, up).realm?.chests[2].done).toBe(true);
    // They stand beside the fire at the door. If it burns, it is the last one they have seen.
    expect(up.camp).toBe('fire-1.9-door');
    const other = enter(level(1, 10, 8), 8);
    expect(other.realm?.elsewhere(other, to, { up: true }).camp).toBe('fire-1.9');
  });

  it('never keeps a hero who was pushed into a gap', () => {
    const { map, field } = level(STAGE.frost, 1);
    const world = enter(level(STAGE.frost, 1), 3);
    const { player: p } = world;
    run(world, 0.2);
    const free = { x: p.x, z: p.z };
    // The tightest hole that can be found: nobody gets out of it by walking.
    let hole: { x: number; z: number } | null = null;
    for (let z = 10; z < map.bounds[3] - 10 && !hole; z += 0.2)
      for (let x = 10; x < map.bounds[2] - 10 && !hole; x += 0.2) {
        const d = field.distance(x, z);
        if (d < 0.05 || d > PLAYER.radius - 0.12) continue;
        const shut = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8).every(
          (a) => field.distance(x + Math.sin(a) * 0.5, z + Math.cos(a) * 0.5) < PLAYER.radius - 0.1,
        );
        if (shut) hole = { x, z };
      }
    if (!hole) return;
    p.x = hole.x;
    p.z = hole.z;
    run(world, 1.6, { moveX: 1 });
    expect(field.distance(p.x, p.z)).toBeGreaterThan(PLAYER.radius - 0.02);
    const far = (o: { x: number; z: number }): number => Math.hypot(p.x - o.x, p.z - o.z);
    expect(Math.min(far(free), far(hole))).toBeLessThan(10);
  });

  it('leaves a hero alone who only walks against a wall', () => {
    const world = enter(level(STAGE.frost, 1), 3);
    const { player: p } = world;
    // Nobody is there to push
    for (const pack of world.realm?.packs ?? []) pack.restore([]);
    // Long enough to slide along the rock into the last corner
    run(world, 30, { moveX: -1 });
    const { x, z } = p;
    run(world, 3, { moveX: -1 });
    expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(0.3);
  });
});
