import type { Rng } from '../../shared/rng.ts';
import { ENEMIES } from '../enemies.ts';
import type { Carve, PackSpot, Spot } from '../map.ts';
import { HORDE } from '../realm.ts';
import type { PropKind, PropPlacement } from '../rooms/types.ts';
import type { Skin, Step, TaskSpot } from '../works/types.ts';
import type { PlacePlan } from '../world/plan.ts';

/**
 * One room of a course. The hero comes in on the west side and leaves on the east side. All positions count
 * from its middle. Every second row of a level shows its rooms in a mirror.
 */
export interface Chamber {
  /** Half of its width and depth. */
  w: number;
  d: number;
  /** How far south of the middle the way in and the way out are. */
  in: number;
  out: number;
  /** A cave behind this one is a good place for somebody who asks for help. */
  host?: true;
  /** A door in the wall in the north. Only the first and the last chamber have one. */
  door?: Spot;
  plan: Partial<PlacePlan>;
}

/** What a chamber knows about its level. */
export interface Course {
  rng: Rng;
  level: number;
  layer: number;
  skin: Skin;
  /** 0 in the first level of a stage, 1 in front of its boss. */
  hard: number;
  /** Halls of hewn stone instead of caves. */
  square: boolean;
  /** A name that no other chamber of this level has. */
  id: (name: string) => string;
  /** Who lives here. */
  groups: readonly PackSpot['kinds'][];
  /** What a group in this level costs. */
  budget: number;
  /** The place that gives the level its name. */
  home: PlacePlan;
  /** The door of this level asks for this, and every chamber that has one counts. */
  task: string | null;
  /** What lies around where rock has fallen. */
  rubble: readonly PropKind[];
}

export type Room = (c: Course) => Chamber;

/** How little a machine forgives, 0 to 1: more in later levels of a stage, and more in every deeper stage. */
export const tough = (c: Course): number => Math.min(1, 0.55 * c.hard + 0.15 * (c.layer - 1));

/** Small groups stand close to large ones, so nobody heavy is among them. */
function kindsOf(c: Course, small = false): PackSpot['kinds'] {
  const kinds = c.rng.pick(c.groups);
  if (!small) return kinds;
  const light = kinds.filter((k) => ENEMIES[k].cost < HORDE.heavy);
  return light.length > 0
    ? light
    : (c.groups.find((g) => g.every((k) => ENEMIES[k].cost < HORDE.heavy)) ?? kinds);
}

/** A group of those who live here. `share` of the usual size. */
export const group = (
  c: Course,
  name: string,
  x: number,
  z: number,
  share = 1,
  more: Partial<PackSpot> = {},
): PackSpot => ({
  id: c.id(name),
  x,
  z,
  radius: 3,
  budget: c.budget * share,
  kinds: kindsOf(c, more.small),
  ...more,
});

/** Counts for the door. */
export const task = (_c: Course, text: string, when: string, x: number, z: number): TaskSpot => ({
  id: text,
  text,
  when,
  x,
  z,
  of: [when],
});

/** Some of them, each only once. */
export function some<T>(c: Course, list: readonly T[], n: number): T[] {
  const all = [...list];
  c.rng.shuffle(all);
  return all.slice(0, n);
}

export const go = (...points: readonly Spot[]): Step[] => points.map((p) => ({ go: p }));
/** A block of rock, or of masonry in a tomb. */
export const block = (c: Course, x: number, z: number, w: number, d: number): Carve => ({
  kind: 'pillar',
  ...{ x, z, w, d },
  ...(c.square ? {} : { turn: c.rng.range(-8, 8) }),
});

/** Loose stones at the foot of something. */
export const rubble = (c: Course, x: number, z: number, n: number, r: number): PropPlacement[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 6.283 + c.rng.range(-0.4, 0.4);
    return {
      kind: c.rng.pick(c.rubble),
      x: x + Math.sin(a) * r * c.rng.range(0.6, 1),
      z: z + Math.cos(a) * r * c.rng.range(0.6, 1),
      turn: c.rng.range(0, 360),
      scale: c.rng.range(0.5, 0.95),
    };
  });
