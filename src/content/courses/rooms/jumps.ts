import type { Carve, Spot } from '../../map.ts';
import type { PartSpot, Step } from '../../works/types.ts';
import { box } from '../../world/plan.ts';
import { type Chamber, type Course, go } from '../chamber.ts';

const island = (x: number, z: number, r: number, turn = 0): Carve => ({
  kind: 'pillar',
  x,
  z,
  w: r * 1.12,
  d: r,
  turn,
});
/** Firm ground on both sides of a gap. */
const shores = (w: number, d: number): Carve[] => [box(-w + 2.6, 0, 3, d), box(w - 2.6, 0, 3, d)];

/**
 * Stepping stones from left to right: each lies one jump away from the last one. Returns where they are, and how
 * far it is from the first shore to the last one.
 */
function stones(
  c: Course,
  radii: readonly number[],
  gap: readonly [number, number],
  most: number,
): { walk: [number, number][]; long: number } {
  const { rng } = c;
  const walk: [number, number][] = [];
  let [x, z, last] = [0, rng.range(-1.4, 1.4), 0];
  let side: number = rng.sign();
  for (const r of radii) {
    const far = last + rng.range(...gap) + r;
    // Zigzag, but never out of the hole.
    const dz =
      walk.length === 0 ? 0 : Math.max(-most - z, Math.min(most - z, side * far * rng.range(0.25, 0.72)));
    x += Math.sqrt(far * far - dz * dz);
    z += dz;
    walk.push([x, z]);
    last = r;
    side = rng.chance(0.72) ? -side : side;
  }
  return { walk, long: x + last + rng.range(...gap) };
}

/** Pillars of rock in a deep hole. The way over them has forks, and one of them ends at a chest. */
export function islands(c: Course): Chamber {
  const small = 1.45 - c.hard * 0.3;
  const { walk, long } = stones(c, [small, small, 1.8, small, small], [1.2, 1.7 + c.hard * 0.5], 3.4);
  const [w, d] = [long / 2 + 5.4, 8];
  for (const s of walk) s[0] -= long / 2;
  const [bx, bz] = walk[2];
  const side = bz > 0 ? -1 : 1;
  const bay: Spot = [bx + 0.4, bz + side * 5];
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, w - 4, 7.6), ...shores(w, 4.4)],
      chasm: [
        box(0, 0, long / 2, 10),
        ...walk.map(([x, z], i) => island(x, z, i === 2 ? 1.8 : small, c.rng.range(-20, 20))),
        island(...bay, 1.6),
      ],
      chests: [{ id: c.id('chest'), x: bay[0], z: bay[1] - 0.2, turn: 0 }],
      works: {
        guide: [
          ...go([-long / 2 - 1, walk[0][1]]),
          ...walk.map((leap): Step => ({ leap })),
          { leap: [long / 2 + 1.5, walk[4][1] * 0.8] },
          ...go([w - 1, 0]),
        ],
      },
    },
  };
}

/** Lifts on chains. They go back and forth over the hole. */
export function lifts(c: Course): Chamber {
  const { rng } = c;
  const [w, d] = [18, 8.4];
  const speed = 2.5 + c.hard;
  const [z0, z1] = [rng.range(-4, -2.4), rng.range(2.4, 4)];
  // All three need the same time for their way and back, or somebody could wait for a minute until they meet.
  const across = 10;
  const mover = (path: readonly [Spot, Spot], wd = 1.7): PartSpot => ({
    kind: 'mover',
    id: c.id('lift'),
    x: path[0][0],
    z: path[0][1],
    w: wd,
    d: wd,
    path,
    speed,
    wait: 1.3 + (across - Math.hypot(path[1][0] - path[0][0], path[1][1] - path[0][1])) / speed,
  });
  const a = mover([
    [-w + 6.2, z0],
    [-3.4, z0],
  ]);
  const b = mover([
    [0.2, across / 2],
    [0.2, -across / 2],
  ]);
  const e = mover([
    [3.8, z1],
    [w - 6.2, z1],
  ]);
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, w - 4, 8), ...shores(w, 5.4)],
      chasm: [box(0, 0, w - 5.4, 10)],
      works: {
        parts: [a, b, e],
        guide: [
          ...go([-w + 4.2, z0]),
          { board: a.id, at: [-w + 6.2, z0] },
          { board: b.id, at: [-3.4, z0] },
          { board: e.id, at: [0.2, z1] },
          { ashore: [w - 3.4, z1], from: [w - 6.2, z1] },
          ...go([w - 1, 0]),
        ],
      },
    },
  };
}

/** Loose slabs. Whoever stands on one should not stand there for long. */
export function crumbles(c: Course): Chamber {
  // A firm rock in the middle, to breathe.
  const half = 1.15;
  const { walk, long } = stones(c, [half, half, half, 1.6, half, half, half], [0.9, 1.3 + c.hard * 0.4], 3.2);
  const [w, d] = [long / 2 + 5.4, 7.6];
  for (const s of walk) s[0] -= long / 2;
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, w - 4, 7.2), ...shores(w, 4.8)],
      chasm: [box(0, 0, long / 2, 10), island(...walk[3], 1.6)],
      works: {
        parts: walk
          .filter((_, i) => i !== 3)
          .map(([x, z]): PartSpot => ({ kind: 'crumble', id: c.id('slab'), x, z, w: half, d: half })),
        guide: [
          ...go([-long / 2 - 1, walk[0][1]]),
          ...walk.map((leap): Step => ({ leap })),
          { leap: [long / 2 + 1.5, walk[6][1] * 0.8] },
          ...go([w - 1, 0]),
        ],
      },
    },
  };
}

/** Something in the floor throws whoever steps on it across the hole. */
export function pads(c: Course): Chamber {
  const { rng } = c;
  const [w, d] = [18.5, 8];
  const a: Spot = [-5, rng.range(-3.6, -2)];
  const b: Spot = [5, rng.range(2, 3.6)];
  const pad = (x: number, z: number, to: Spot): PartSpot => ({ kind: 'pad', id: c.id('pad'), x, z, to });
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, w - 4, 7.6), ...shores(w, 4.8)],
      chasm: [
        box(0, 0, w - 5.4, 10),
        island(...a, 2.3),
        island(...b, 2.3),
        island(a[0] + 1, a[1] + 6.4, 1.8),
      ],
      chests: [{ id: c.id('chest'), x: a[0] + 1.2, z: a[1] + 6.2, turn: 0 }],
      works: {
        parts: [
          pad(-w + 4.4, a[1], [a[0] - 0.9, a[1]]),
          pad(a[0] + 1.1, a[1], [b[0] - 0.9, b[1]]),
          pad(b[0] + 1.1, b[1], [w - 3.2, b[1]]),
          pad(a[0] - 0.4, a[1] + 1.5, [a[0] + 0.2, a[1] + 6.2]),
          pad(a[0] + 1.6, a[1] + 5.4, [a[0] - 1.2, a[1] - 0.4]),
        ],
        guide: [
          { fly: [-w + 4.4, a[1]] },
          { fly: [a[0] + 1.1, a[1]] },
          { fly: [b[0] + 1.1, b[1]] },
          ...go([w - 1, 0]),
        ],
      },
    },
  };
}

/** Wind comes and goes. It carries everybody away who is just in the air, or on a small rock. */
export function gusts(c: Course): Chamber {
  const { rng } = c;
  const [w, d] = [18, 7.6];
  const every = 5;
  const spots: Spot[] = [-9.3, -4.7, 0, 4.7, 9.3].map((x, i) => [x, (i % 2 ? 1 : -1) * rng.range(0.4, 1.8)]);
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, w - 4, 7.2), ...shores(w, 4.6)],
      chasm: [box(0, 0, w - 5.4, 10), ...spots.map(([x, z], i) => island(x, z, i === 2 ? 2.2 : 1.6))],
      works: {
        parts: [-7, 0, 7].map(
          (x, i): PartSpot => ({
            ...{ kind: 'flow', id: c.id('gust'), x, z: 0, w: 3.4, d: 7, turn: i % 2 ? 180 : 0 },
            ...{ style: 'wind', speed: 3 + c.hard, beat: { every, from: i * 1.1 } },
          }),
        ),
        guide: [
          ...go([-w + 4.4, 0]),
          ...spots.map((leap): Step => ({ leap, still: true })),
          { leap: [w - 3.6, 0], still: true },
          ...go([w - 1, 0]),
        ],
      },
    },
  };
}

/** Platforms that go round and round. */
export function wheel(c: Course): Chamber {
  const [w, d] = [16, 9];
  const r = 5.4;
  const ring: Spot[] = Array.from({ length: 8 }, (_, i) => [
    Math.sin((i / 8) * 6.283) * r * 1.25,
    Math.cos((i / 8) * 6.283) * r,
  ]);
  const n = 4;
  const list = Array.from(
    { length: n },
    (_, i): PartSpot => ({
      ...{ kind: 'mover', id: c.id('wheel'), x: ring[0][0], z: ring[0][1], w: 1.45, d: 1.45 },
      ...{ path: ring, ring: true, speed: 2.4 + c.hard * 0.8, wait: 0, from: i / n },
    }),
  );
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [box(0, 0, w - 4, 8.6), ...shores(w, 4.6)],
      chasm: [box(0, 0, w - 6.6, 11), island(0, 0, 2)],
      chests: [{ id: c.id('chest'), x: 0, z: -0.3, turn: 0 }],
      works: {
        parts: list,
        guide: [
          ...go([-w + 6.1, 0]),
          { board: list.map((l) => l.id).join('|'), at: [-r * 1.25, 0] },
          { ashore: [w - 3.6, 0], from: [r * 1.25, 0] },
          ...go([w - 1, 0]),
        ],
      },
    },
  };
}
