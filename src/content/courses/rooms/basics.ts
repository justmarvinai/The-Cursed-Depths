import type { Rng } from '../../../shared/rng.ts';
import type { PackSpot, Spot } from '../../map.ts';
import type { PropPlacement } from '../../rooms/types.ts';
import type { PartSpot } from '../../works/types.ts';
import { box, oval, way } from '../../world/plan.ts';
import { type Chamber, type Course, go, group, rubble } from '../chamber.ts';

/** The floor of a plain chamber: a cave, or a hall with corners. */
export const floor = (c: Pick<Course, 'square'>, x: number, z: number, w: number, d: number) =>
  c.square ? box(x, z, w, d * 0.95) : oval(x, z, w * 1.06, d * 1.1);

/** Bars in the tunnel behind a chamber. They stay open once `when` was true. */
export const exitGate = (c: Course, w: number, out: number, when: string): PartSpot => ({
  kind: 'gate',
  id: c.id('gate'),
  ...{ x: w + 1.5, z: out, turn: 90, w: 2.35, when },
});

/** The strong one with a name who belongs to this level, if there is one. */
const named = (c: Course, x: number, z: number): PackSpot | null => {
  const pack = c.home.packs?.find((p) => p.champion);
  return pack ? { ...pack, x, z, radius: 3 } : null;
};

/** Behind the door: a quiet cave with a fire, and sometimes with the trader. */
export function arrive(c: Course): Chamber {
  const { rng } = c;
  const door = rng.range(-5, 0);
  const trader = c.level % 2 === 0;
  return {
    ...{ w: 11, d: 9.5, in: 3, out: 3 },
    door: [door, -9.6],
    plan: {
      carve: [floor(c, 0, 3, 10.4, 5.6), way(2.7, [door, 1], [door, -6]), box(door, -8.2, 2.7, 3.4)],
      camps: [{ id: `fire-${c.layer}.${c.level}`, x: door + 5.4, z: 1.6 }],
      ...(trader && { traders: [{ id: `trader-${c.layer}.${c.level}`, x: -6.2, z: 3.6, turn: 14 }] }),
      works: { guide: go([door, -2], [door + 2.6, 4.2], [10, 3]) },
    },
  };
}

/** In front of the next door: enough room for whoever guards it. */
export function farewell(c: Course, champion = true): Chamber {
  const { rng } = c;
  const door = rng.range(-1, 5);
  const boss = champion ? named(c, door - 1, 3) : null;
  const props: PropPlacement[] = [];
  return {
    ...{ w: 14, d: 11.5, in: 4, out: 4 },
    door: [door, -11.6],
    plan: {
      chests: [{ id: c.id('chest'), x: 11.2, z: 1.2, turn: -60 }],
      carve: [
        floor(c, 0, 4, 13.4, 7.2),
        way(2.8, [door, 1], [door, -8]),
        box(door, -10.2, 2.7, 3.4),
        { kind: 'pillar', x: door - 6.4, z: 0.4, w: 1.5, d: 1.4 },
        { kind: 'pillar', x: door + 6.2, z: 0.6, w: 1.4, d: 1.3 },
      ],
      props,
      packs: [
        boss ?? group(c, 'door', door - 1, 3, 1, { guard: true }),
        group(c, 'beside', -8, 6.4, 0.7, { small: true }),
        ...(c.level > 3 ? [group(c, 'dark', 9, 6.6, 0.5, { small: true })] : []),
      ],
      works: { guide: go([-9, 4], [door - 1, 3], [door, -8.4]) },
    },
  };
}

/** Plain caves full of enemies between two riddles: here only a weapon helps. */
export function guards(
  c: Course,
  o: { champion?: boolean; strong?: boolean; prize?: boolean; share?: number } = {},
): Chamber {
  const { rng } = c;
  const [w, d] = [rng.range(12, 15), rng.range(7.5, 9.5)];
  const strong = o.champion ? named(c, 1, 0) : null;
  const side = rng.sign();
  const chest = { id: c.id('chest'), x: w * 0.72, z: side * d * 0.62, turn: side > 0 ? 200 : -20 };
  const bay: Spot = [rng.range(-3, 4), side * (d - 0.4)];
  const share = o.share ?? 1;
  return {
    ...{ w, d: d + 2, in: rng.range(-2, 2), out: rng.range(-2, 2), host: true },
    plan: {
      carve: [
        floor(c, 0, 0, w, d),
        oval(...bay, 4.4, 3.4),
        { kind: 'pillar', x: -w * 0.42, z: -side * d * 0.3, w: rng.range(1.4, 2.2), d: rng.range(1.2, 1.8) },
        { kind: 'pillar', x: w * 0.44, z: side * d * 0.22, w: rng.range(1.4, 2), d: rng.range(1.2, 1.7) },
      ],
      props: rubble(c, -w * 0.42, -side * d * 0.3, 4, 2.6),
      packs: [
        strong ?? group(c, 'camp', 1, -1, share, o.strong ? { guard: true } : {}),
        group(c, 'edge', w * 0.55, side * -2.5, share * 0.7, { small: true }),
        group(c, 'mouth', -w * 0.35, side * 3.4, share * 0.6, { small: true }),
        ...(c.level > 2 ? [group(c, 'corner', -w * 0.62, side * -3.2, share * 0.5, { small: true })] : []),
      ],
      ...(o.prize
        ? { keepsakes: keep(c, bay[0], bay[1]), chests: [chest] }
        : { chests: [{ id: c.id('chest'), x: bay[0], z: bay[1] + side * 0.8, turn: side > 0 ? 180 : 0 }] }),
      works: { guide: go([-w + 3, 0], [bay[0], bay[1] - side * 2.4], [w - 3, 0]) },
    },
  };
}

/** A quiet cave for somebody who asks for something. It is wide enough for a light, a duel or an instrument. */
export function parlour(square: boolean, rng: Rng): Chamber {
  const [w, d] = [rng.range(8.6, 9.8), rng.range(8, 8.8)];
  return {
    ...{ w, d, in: rng.range(1.5, 4), out: rng.range(1.5, 4) },
    plan: {
      carve: [floor({ square }, 0, 0, w, d)],
      works: { guide: go([-w + 2.5, 3.6], [w - 2.5, 3.6]) },
    },
  };
}

/**
 * A small cave with a fire, half of the way behind and half of it ahead. In every second one a ladder leads down
 * into the cellar of somebody who once lived here. `prefix`: the names of this level begin with it.
 */
export function refuge(square: boolean, rng: Rng, fire: string, prefix: string): Chamber {
  const [w, d] = [rng.range(7.4, 8.4), rng.range(6.6, 7.4)];
  const z = rng.sign() * 1.6;
  if (rng.chance(0.5)) return cellar(square, d, z, fire, prefix);
  return {
    ...{ w, d, in: z * 1.4, out: z * 1.4 },
    plan: {
      carve: [floor({ square }, 0, 0, w, d)],
      camps: [{ id: fire, x: 0, z: -z }],
      works: { guide: go([-w + 2.5, z * 1.4], [w - 2.5, z * 1.4]) },
    },
  };
}

/** The same cave, and next to it a room without a door. Only the ladder leads there. */
function cellar(square: boolean, d: number, z: number, fire: string, prefix: string): Chamber {
  const w = 13.4;
  const up = Math.sign(z);
  // The heads of the two ladders, and where somebody stands who has just used one.
  const [top, below]: Spot[] = [
    [-0.4, -up * 3.4],
    [6.4, -up * 5.4],
  ];
  const turn = up > 0 ? 0 : 180;
  return {
    ...{ w, d: d + 0.6, in: z * 1.4, out: z * 1.4 },
    plan: {
      carve: [
        floor({ square }, -5.4, 0, 7.6, d),
        way(2.1, [-4, z * 1.4], [w, z * 1.4]),
        box(8.4, -up * 4.9, 3.2, 2.3),
      ],
      camps: [{ id: fire, x: -6.4, z: -z }],
      chests: [{ id: `${prefix}-cellar`, x: 10.4, z: -up * 4.9, turn: -90 }],
      works: {
        parts: [
          {
            kind: 'ladder',
            id: `${prefix}-down`,
            x: top[0],
            z: top[1],
            turn,
            to: [below[0] + 1.1, below[1]],
          },
          { kind: 'ladder', id: `${prefix}-up`, x: below[0], z: below[1], turn, to: [top[0] - 1.1, top[1]] },
        ],
        guide: go([-w + 2.5, z * 1.4], [w - 2.5, z * 1.4]),
      },
    },
  };
}

/** The thing that somebody has left behind in this level. */
export const keep = (c: Course, x: number, z: number) =>
  (c.home.keepsakes ?? []).slice(0, 1).map((k) => ({ ...k, x, z }));
