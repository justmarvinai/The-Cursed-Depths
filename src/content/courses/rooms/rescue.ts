import type { Spot } from '../../map.ts';
import type { PartSpot } from '../../works/types.ts';
import { box, way } from '../../world/plan.ts';
import { type Chamber, type Course, go, group, rubble, task } from '../chamber.ts';
import { exitGate, floor } from './basics.ts';

const saved = (c: Course, id: string, x: number, z: number) => (c.task ? [task(c, c.task, id, x, z)] : []);

/** A side tunnel has come down on somebody. Digging takes time, and the noise calls others. */
export function buried(c: Course, who: number): Chamber {
  const { rng } = c;
  const [w, d] = [15, 10];
  const id = c.id('captive');
  const x = rng.range(-3, 4);
  return {
    ...{ w, d, in: rng.range(-1, 2), out: rng.range(-1, 2) },
    plan: {
      carve: [
        floor(c, 0, 1, w - 0.4, 7.2),
        way(2.5, [x, -3], [x, -7.4]),
        { kind: 'pillar', x: x - 6.4, z: 2.4, w: 1.5, d: 1.3 },
        { kind: 'pillar', x: x + 6.6, z: 1.2, w: 1.4, d: 1.5 },
      ],
      props: [...rubble(c, x - 6.4, 2.4, 3, 2.3), ...rubble(c, x + 6.6, 1.2, 3, 2.3)],
      packs: [group(c, 'heap', x + 1, 1.4, 0.8), group(c, 'side', -w * 0.55, 3.8, 0.5, { small: true })],
      works: {
        parts: [
          { kind: 'captive', id, x, z: -7.2, who },
          {
            ...{ kind: 'brood', id: c.id('noise'), x: x + 1, z: 4, when: id },
            ...{ kinds: rng.pick(c.groups), budget: c.budget * 0.7, radius: 4 },
          },
        ],
        tasks: saved(c, id, x, -7),
        guide: [
          ...go([-w + 3, 1], [x, 1]),
          { calm: true },
          ...go([x, -5.4]),
          { use: id },
          { calm: true },
          ...go([x, 1], [w - 3, 1]),
        ],
      },
    },
  };
}

/** Somebody has climbed out on the last beam of a broken scaffold. A winch brings the bridge back. */
export function winch(c: Course, who: number): Chamber {
  const { rng } = c;
  const [w, d] = [16, 11];
  const id = c.id('captive');
  const crank = c.id('winch');
  const x = rng.range(1, 5);
  const wheel: Spot = [x - 8.4, 2];
  return {
    ...{ w, d, in: 3, out: 3 },
    plan: {
      carve: [box(0, -1, w - 0.6, 9.6), { kind: 'pillar', x: -w + 4, z: -8, w: 4.6, d: 4 }],
      chasm: [
        box(0, -6.6, w + 1, 5.4),
        { kind: 'pillar', x, z: -7.6, w: 2.5, d: 2.1 },
        { kind: 'pillar', x: -w + 4, z: -6, w: 5, d: 6 },
      ],
      packs: [group(c, 'winch', wheel[0], 3.4, 0.9), group(c, 'far', w - 4.6, 4.6, 0.5, { small: true })],
      works: {
        parts: [
          { kind: 'valve', id: crank, x: wheel[0], z: wheel[1] },
          { kind: 'bridge', id: c.id('bridge'), x, z: -3.4, w: 1.3, d: 3, when: crank },
          { kind: 'captive', id, x, z: -8, who },
        ],
        tasks: saved(c, id, x, -8),
        guide: [
          { calm: true },
          {
            unless: id,
            steps: [
              ...go([wheel[0], wheel[1] + 1.4]),
              { use: crank },
              { wait: crank },
              ...go([x, 1.6], [x, -6.6]),
              { use: id },
            ],
          },
          ...go([x, 1.6], [w - 3, 3]),
        ],
      },
    },
  };
}

/** Behind a wall of loose stone somebody knocks. A strong blow or a keg opens the way. */
export function walled(c: Course, who: number): Chamber {
  const { rng } = c;
  const [w, d] = [15, 10.5];
  const id = c.id('captive');
  const x = rng.range(-2, 3);
  const crack = c.id('crack');
  return {
    ...{ w, d, in: 2, out: 2 },
    plan: {
      carve: [floor(c, 0, 2, w - 0.4, 7), way(1.9, [x, -3], [x, -6.2]), box(x, -8, 3.2, 2.2)],
      cracks: [{ id: crack, x, z: -5.4, turn: 0 }],
      kegs: [
        [x + 3.4, -1.4],
        [x - 5, 5.4],
      ],
      packs: [group(c, 'wall', x, 3, 0.9), group(c, 'corner', w * 0.6, 4.4, 0.5, { small: true })],
      works: {
        parts: [{ kind: 'captive', id, x, z: -8.6, who }],
        tasks: saved(c, id, x, -8),
        guide: [
          { calm: true },
          {
            unless: id,
            steps: [...go([x, -3.6]), { smash: crack }, ...go([x, -7.2]), { use: id }, ...go([x, -3.6])],
          },
          ...go([w - 3, 2]),
        ],
      },
    },
  };
}

/** Somebody stands in the ice, or in roots. Fires all around them have to burn at the same time. */
export function frozen(c: Course, who: number): Chamber {
  const { rng } = c;
  const [w, d] = [15, 10];
  const id = c.id('captive');
  const thaw = c.id('thaw');
  const burns = 26 - c.hard * 6;
  const fires = [-140, 0, 140].map((a): PartSpot => {
    const r = a === 0 ? 5.6 : 8.4;
    return {
      ...{ kind: 'brazier', id: c.id('fire'), burns, done: thaw },
      ...{ x: Math.sin((a * Math.PI) / 180) * r * 1.3, z: Math.cos((a * Math.PI) / 180) * r * 0.62 },
    };
  });
  return {
    ...{ w, d, in: 0, out: 0 },
    plan: {
      carve: [floor(c, 0, 0, w - 0.4, 8.6)],
      packs: [group(c, 'watch', 3, 4.4, 0.8), group(c, 'edge', -w * 0.5, -3.8, 0.5, { small: true })],
      works: {
        parts: [
          ...fires,
          { kind: 'latch', id: thaw, x: 0, z: 0, when: fires.map((f) => f.id).join(' & ') },
          { kind: 'captive', id, x: 0, z: -0.6, who, when: thaw },
          {
            ...{ kind: 'brood', id: c.id('cold'), x: rng.range(-3, 3), z: 5, when: fires[0].id },
            ...{ kinds: rng.pick(c.groups), budget: c.budget * 0.6, radius: 4 },
          },
        ],
        tasks: saved(c, id, 0, 0),
        guide: [
          { calm: true },
          {
            unless: id,
            steps: [
              { use: fires[0].id },
              { calm: true },
              ...fires.map((f) => ({ use: f.id })),
              { wait: thaw },
              { find: [0, 1.2] },
              { use: id },
            ],
          },
          { find: [w, 0] },
        ],
      },
    },
  };
}

/** Three gifts lie somewhere in this level. The one behind the altar wants them all before it lets anybody pass. */
export function altar(c: Course, gifts: readonly string[]): Chamber {
  const [w, d] = [14, 10];
  const id = c.id('altar');
  return {
    ...{ w, d, in: 2, out: 2 },
    plan: {
      carve: [
        floor(c, 0, 0, w - 0.4, 8.6),
        { kind: 'pillar', x: -7, z: -4, w: 1.2, d: 1.2 },
        { kind: 'pillar', x: 7, z: -4, w: 1.2, d: 1.2 },
      ],
      packs: [group(c, 'altar', 2, 3.6, 0.9)],
      works: {
        parts: [{ kind: 'altar', id, x: 0, z: -3.4, needs: gifts }, exitGate(c, w, 2, id)],
        tasks: c.task ? [{ ...task(c, c.task, id, 0, -3), of: [...gifts, id] }] : [],
        guide: [
          { calm: true },
          { unless: id, steps: [...go([0, -1.6]), { use: id }, { wait: id }] },
          { find: [w, 2] },
        ],
      },
    },
  };
}

/** A gift on a pedestal, and those who do not want to give it away. */
export function gift(c: Course, id: string, look: string): Chamber {
  const { rng } = c;
  const [w, d] = [14, 9.5];
  const at: Spot = [rng.range(-3, 4), -5.4];
  return {
    ...{ w, d, in: rng.range(0, 3), out: rng.range(0, 3) },
    plan: {
      carve: [floor(c, 0, 1, w - 0.4, 7), box(at[0], at[1] + 0.6, 3.2, 2.6)],
      props: rubble(c, at[0] + 5, 1, 3, 2),
      packs: [group(c, 'gift', at[0], 1, 1.05), group(c, 'side', -w * 0.55, 3, 0.5, { small: true })],
      works: {
        parts: [
          { kind: 'relic', id, x: at[0], z: at[1], look },
          {
            ...{ kind: 'brood', id: c.id('thieves'), x: at[0], z: 1.6, when: id },
            ...{ kinds: rng.pick(c.groups), budget: c.budget * 0.65, radius: 4.4 },
          },
        ],
        guide: [
          ...go([at[0], 0]),
          { calm: true },
          { unless: id, steps: [...go([at[0], at[1] + 1.4]), { use: id }] },
          { calm: true },
          ...go([w - 3, 1]),
        ],
      },
    },
  };
}
