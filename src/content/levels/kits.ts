import type { Carve, Spot } from '../map.ts';
import type { PropKind, PropPlacement, RoomLight, ShadowHall } from '../rooms/types.ts';
import { CANDLE } from '../tomb.ts';
import { DEG } from '../world/furnish.ts';
import type { PlacePlan } from '../world/plan.ts';
import type { CaveKind } from './caves.ts';
import type { Site } from './site.ts';

/** What a cave of this layer is made of, besides rock. */
export interface Kit {
  caves: readonly CaveKind[];
  square: boolean;
  half: number;
  /** What rivers and lakes are here. */
  pool: 'lava' | 'bog' | 'chasm' | 'water' | null;
  /** Slippery ground, or clear water, in some of the rooms. */
  patches: 'ice' | 'ponds' | null;
  /** Traps and plants for one cave. Later levels have more of them. */
  traps: (site: Site, level: number, out: Traps) => void;
  /** Small groups of things that tell something. They stand with their back to a wall in the north. */
  scenes: readonly Scene[];
  /** What lies in a tunnel that has fallen in. */
  rubble: readonly PropKind[];
  /** Graves and statues that stand alone, with their back to a wall. */
  shells: readonly PropKind[];
  /** What a heavy blow can bring down. */
  pillar: PropKind;
  /** What stands in the rooms that nobody has found yet, and what lights them. */
  stash: readonly PropKind[];
  glimmer: { prop: PropKind; light: RoomLight['kind']; y: number };
  /** The shadow owns some of its halls. */
  shadow?: boolean;
}
export interface Scene {
  /** Half of its width. */
  half: number;
  props: readonly PropPlacement[];
  lights?: readonly RoomLight[];
}

type Lists =
  | 'spikes'
  | 'kegs'
  | 'rockfall'
  | 'vents'
  | 'spears'
  | 'jets'
  | 'geysers'
  | 'vines'
  | 'snappers'
  | 'puffs'
  | 'dewcups'
  | 'rifts'
  | 'wells'
  | 'candles'
  | 'glooms';
type Mutable<T> = {
  -readonly [K in keyof T]-?: NonNullable<T[K]> extends readonly (infer E)[] ? E[] : never;
};
export type Traps = Mutable<Pick<PlacePlan, Lists>> & { shadows: ShadowHall[] };
export const noTraps = (): Traps => ({
  ...{ spikes: [], kegs: [], rockfall: [], vents: [], spears: [], jets: [], geysers: [], vines: [] },
  ...{ snappers: [], puffs: [], dewcups: [], rifts: [], wells: [], candles: [], glooms: [], shadows: [] },
});

const p = (
  kind: PropKind,
  x: number,
  z: number,
  turn = 0,
  more: Partial<PropPlacement> = {},
): PropPlacement => ({
  kind,
  x,
  z,
  turn,
  ...more,
});

/** A wall whose direction decides where something comes from. */
const aimed = (site: Site, keep: number): readonly [number, number, number] | null => {
  const f = site.foot(0.3, keep);
  if (!f) return null;
  site.take(f.x + f.nx * 1.6, f.z + f.nz * 1.6, 1.8);
  return [f.x, f.z, Math.round(Math.atan2(f.nx, f.nz) * DEG)];
};
/** Several of the same kind on free ground. */
function strew(site: Site, count: number, room: number, keep: number, out: Spot[]): void {
  for (let i = 0; i < count; i++) {
    const at = site.ground(room, keep);
    if (!at) return;
    site.take(...at, keep * 0.7);
    out.push(at);
  }
}
/** The middle of a tunnel to a neighbour. */
function inTunnel(site: Site): Spot | null {
  const { rng, cell } = site;
  const { side, mouth } = rng.pick(cell.links);
  const flat = side === 'e' || side === 'w';
  const at: Spot = flat
    ? [cell.x + Math.sign(mouth[0]) * 25, cell.z + mouth[1]]
    : [cell.x + mouth[0], cell.z + Math.sign(mouth[1]) * 17.5];
  return site.open(...at, 1.4) && site.free(...at, 2) ? at : null;
}
/** One more for every so many levels. */
const more = (level: number, every: number): number => Math.floor(level / every);

/** The same caves after the water has come. */
export const drenched = (kit: Kit): Kit => ({
  ...kit,
  pool: 'water',
  caves: kit.caves.filter((c) => c !== 'twins' && c !== 'den'),
});
/** These are dug before any other cave of a flooded level. */
export const WET_CAVES: readonly CaveKind[] = ['river', 'island', 'river'];

export const MINE: Kit = {
  shells: ['mineGrave'],
  caves: ['cavern', 'twins', 'ring', 'winding', 'gallery', 'rails', 'den', 'vault'],
  square: false,
  pillar: 'minePillar',
  stash: ['crate', 'barrel', 'crate'],
  glimmer: { prop: 'crystals', light: 'crystal', y: 1 },
  half: 2.6,
  pool: null,
  patches: null,
  traps: (site, level, out) => {
    const { rng } = site;
    if (level > 1 && rng.chance(0.5)) {
      const at = inTunnel(site);
      if (at) {
        site.take(...at, 2);
        out.spikes.push(at);
      }
    }
    if (level > 2 && rng.chance(0.7)) {
      const at = site.ground(2.6, 3.4);
      if (at) {
        site.take(...at, 2.4);
        out.rockfall.push([...at, rng.range(2.2, 2.9)]);
      }
    }
    const kegs = rng.int(level > 1 ? 1 : 0, 2);
    for (let i = 0; i < kegs; i++) {
      const f = site.foot(0.75, 1.1);
      if (!f) break;
      site.take(f.x, f.z, 1);
      out.kegs.push([f.x, f.z]);
    }
  },
  scenes: [
    {
      half: 2.8,
      props: [
        p('mineGrave', -1.8, 1.35, -4),
        p('mineGrave', 0, 1.3, 3),
        p('mineGrave', 1.8, 1.35, 2),
        p('shovel', 2.7, 0.7, 20),
      ],
      lights: [],
    },
    {
      half: 2.2,
      props: [
        p('cot', -1, 0.85, 4),
        p('crate', 0.75, 0.7, 12),
        p('bucket', 1.7, 0.95),
        p('sack', 0.2, 1.5, 70),
      ],
      lights: [{ kind: 'lantern', x: 0.75, y: 1.35, z: 0.8, strength: 0.7 }],
    },
    {
      half: 2.1,
      props: [
        p('table', 0, 1.2, 3),
        p('stool', -1.35, 1.35),
        p('stool', 1.3, 1.5),
        p('bones', 1.9, 2.1, 40),
        p('barrel', -1.9, 0.6),
      ],
      lights: [{ kind: 'lantern', x: 0.3, y: 1.3, z: 1.2, strength: 0.75 }],
    },
    {
      half: 2.4,
      props: [
        p('mineCart', -0.6, 1.1, 74, { tilt: [0, 74, 16] }),
        p('rubble', 0.8, 0.8, 30),
        p('rockC', 1.5, 1.3, 80, { scale: 0.7 }),
        p('shovel', 0.6, 1.9, 0, { y: 0.03, tilt: [-14, 60, 8] }),
      ],
    },
    {
      half: 1.9,
      props: [
        p('crate', -0.9, 0.6, -6),
        p('crate', 0.2, 0.65, 9),
        p('crate', -0.4, 0.62, 22, { y: 0.97, scale: 0.82 }),
        p('ropeCoil', 1.3, 0.8),
        p('pickaxeProp', 1.2, 1.7, 0, { y: 0.05, tilt: [0, 110, 0] }),
      ],
    },
  ],
  rubble: ['rockB', 'rockA', 'rockC'],
};

export const FROST: Kit = {
  shells: ['frostTombA', 'frostTombB'],
  caves: ['cavern', 'twins', 'ring', 'winding', 'gallery', 'den', 'vault'],
  square: false,
  pillar: 'frostPillar',
  stash: ['crate', 'barrel', 'frostSpiresA'],
  glimmer: { prop: 'frostCrystals', light: 'ice', y: 1.2 },
  half: 2.6,
  pool: null,
  patches: 'ice',
  traps: (site, level, out) => {
    const { rng } = site;
    for (let i = 0; i < 1 + more(level, 5) + rng.int(0, 1); i++) {
      const at = aimed(site, 1.8);
      if (at) out.vents.push(at);
    }
    if (level > 2 && rng.chance(0.55)) {
      const at = aimed(site, 1.8);
      if (at) out.spears.push(at);
    }
    if (rng.chance(0.6)) {
      const at = site.ground(2.6, 3.4);
      if (at) {
        site.take(...at, 2.4);
        out.rockfall.push([...at, rng.range(2.2, 2.9)]);
      }
    }
  },
  scenes: [
    {
      half: 2.6,
      props: [
        p('frostTent', -1.1, 1.3, 14),
        p('frostStove', 0.8, 1.2),
        p('frostFlag', 1.9, 0.8, -12),
        p('crate', 1.6, 2, 30, { scale: 0.85 }),
      ],
    },
    {
      half: 2.6,
      props: [
        p('frostTombA', -1.6, 0.7, 6),
        p('frostPane', -1.6, 0.7, 6),
        p('frostTombB', 0.1, 0.5, -4),
        p('frostPane', 0.1, 0.5, -4),
        p('frostTombA', 1.8, 0.75, -10),
        p('frostPane', 1.8, 0.75, -10),
      ],
    },
    {
      half: 2.2,
      props: [p('frostSled', -0.3, 1.2, 12), p('frostDrift', 1.4, 0.8, 40), p('sack', -1.6, 1.9, 40)],
    },
    {
      half: 2,
      props: [
        p('frostCrystals', -0.9, 0.6, 20, { scale: 1.3 }),
        p('frostCrystals', 0.8, 0.5, 140, { scale: 1.05 }),
        p('bones', 0.1, 1.7, 80),
      ],
      lights: [{ kind: 'ice', x: 0, y: 1.3, z: 1.2, strength: 0.9 }],
    },
  ],
  rubble: ['frostRockA', 'frostRockB', 'frostCrystals'],
};

export const FIRE: Kit = {
  shells: ['lavaKneeler', 'lavaKneeler', 'lavaStatue'],
  caves: ['cavern', 'twins', 'ring', 'winding', 'gallery', 'river', 'island', 'river', 'vault'],
  square: false,
  pillar: 'lavaPillar',
  stash: ['crate', 'barrel', 'lavaKneeler'],
  glimmer: { prop: 'lavaBrazier', light: 'fire', y: 1.5 },
  half: 2.6,
  pool: 'lava',
  patches: null,
  traps: (site, level, out) => {
    const { rng } = site;
    for (let i = 0; i < rng.int(1, 2) + more(level, 6); i++) {
      const at = aimed(site, 1.8);
      if (at) out.jets.push([...at, Math.round(rng.next() * 4) / 4]);
    }
    strew(site, rng.int(1, 3) + more(level, 4), 2, 2.6, out.geysers as Spot[]);
  },
  scenes: [
    {
      half: 2.6,
      props: [p('lavaOven', -0.8, 0.8), p('lavaAnvil', 1.2, 1.5, 20), p('lavaIngots', 1.7, 0.7, -12)],
      lights: [{ kind: 'lava', x: -0.8, y: 1, z: 1.7, strength: 0.9 }],
    },
    { half: 2.4, props: [p('lavaCrucible', -1, 1), p('lavaMould', 1, 1.2, 8), p('bones', 0.2, 2.2, 60)] },
    {
      half: 2.6,
      props: [p('lavaStatue', -1.7, 0.8, 12), p('lavaBrazier', 0, 1), p('lavaStatue', 1.7, 0.8, -12)],
      lights: [{ kind: 'fire', x: 0, y: 1.5, z: 1, strength: 0.9 }],
    },
    {
      half: 2.6,
      props: [
        p('lavaAltar', 0, 0.9),
        p('lavaKneeler', -1.4, 2.2, 150),
        p('lavaKneeler', 0.1, 2.6, 180),
        p('lavaKneeler', 1.5, 2.1, 205),
      ],
    },
  ],
  rubble: ['lavaRockA', 'lavaRockB', 'lavaRockA'],
};

export const WILD: Kit = {
  shells: ['jungleHeld', 'jungleHeld', 'jungleStatue'],
  caves: ['cavern', 'twins', 'ring', 'winding', 'river', 'island', 'den', 'cavern', 'vault'],
  square: false,
  pillar: 'junglePillar',
  stash: ['jungleCapA', 'barrel', 'jungleStump'],
  glimmer: { prop: 'jungleLantern', light: 'glow', y: 1 },
  half: 2.6,
  pool: 'bog',
  patches: 'ponds',
  traps: (site, level, out) => {
    const { rng } = site;
    strew(site, 2 + more(level, 3), 1.3, 2, out.vines as Spot[]);
    strew(site, 1 + more(level, 4), 1.6, 2.4, out.snappers as Spot[]);
    strew(site, rng.int(1, 3), 1.2, 1.8, out.puffs as Spot[]);
    if (rng.chance(0.6)) strew(site, 1, 1, 1.6, out.dewcups as Spot[]);
  },
  scenes: [
    {
      half: 2.2,
      props: [p('jungleStatue', 0, 0.9), p('jungleLantern', -1.4, 0.9), p('jungleMoss', 1.2, 1.3)],
      lights: [{ kind: 'glow', x: -1.4, y: 1, z: 1.2, strength: 0.8 }],
    },
    {
      half: 2.4,
      props: [
        p('jungleCapA', -1.2, 0.8, 20),
        p('jungleCapB', 0.8, 0.7, 100),
        p('jungleCapSmall', 0, 1.8, 40),
        p('jungleCapSmall', 1.8, 1.7, 200),
      ],
      lights: [{ kind: 'bloom', x: 0, y: 1.1, z: 1.4, strength: 0.8 }],
    },
    {
      half: 2.2,
      props: [p('jungleHeld', 0, 0.7), p('jungleRootA', -1.6, 0.8, 30), p('bones', 1.2, 1.6, 200)],
    },
    {
      half: 2.4,
      props: [p('jungleTrunk', 0, 1.1, 8), p('jungleFernA', 1.7, 1.6, 50), p('jungleStump', -1.8, 1.7)],
    },
  ],
  rubble: ['jungleRockA', 'jungleRockB', 'jungleStump'],
};

export const TOMB: Kit = {
  shells: ['tombGrave', 'tombGrave', 'tombCoffinA', 'tombGuard', 'tombMourner'],
  shadow: true,
  caves: ['cavern', 'twins', 'ring', 'winding', 'gallery', 'river', 'island', 'den', 'vault'],
  square: true,
  pillar: 'tombPillar',
  stash: ['tombUrnA', 'tombUrnB', 'crate'],
  glimmer: { prop: 'tombBrazier', light: 'soul', y: 1.5 },
  half: 2.4,
  pool: 'chasm',
  patches: null,
  traps: (site, level, out) => {
    const { rng } = site;
    for (let i = 0; i < 1 + rng.int(0, 1) + more(level, 6); i++) {
      const at = site.ground(1.7, 2.6);
      if (!at) break;
      site.take(...at, 2.2);
      out.rifts.push([...at, rng.pick([0, 90])]);
    }
    for (let i = 0; i < 3; i++) {
      const f = site.foot(0.65, 1.4);
      if (!f) break;
      site.take(f.x, f.z, 1.2);
      out.candles.push([f.x, f.z]);
    }
    if (rng.chance(0.45)) {
      const [a, b] = [site.ground(2.4, 0), site.ground(2.4, 0)];
      const radius = 4.2;
      // Every way that the darkness takes leads past a candle.
      const lit = [a, b].some(
        (p) => p && out.candles.some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < radius + CANDLE.radius),
      );
      if (a && b && lit && Math.hypot(a[0] - b[0], a[1] - b[1]) > 7)
        out.glooms.push({ points: [a, b], radius });
    }
  },
  scenes: [
    {
      half: 2.8,
      props: [p('tombGrave', -1.8, 1.1), p('tombGrave', 0, 1.1), p('tombGraveOpen', 1.8, 1.1)],
    },
    {
      half: 2.8,
      props: [p('tombSarcophagus', 0, 1.2, 90), p('tombGuard', -2.1, 0.9, 8), p('tombGuard', 2.1, 0.9, -8)],
    },
    {
      half: 2.4,
      props: [p('tombMourner', -1.5, 0.9, 20), p('tombBrazier', 0, 1), p('tombMourner', 1.5, 0.9, -20)],
      lights: [{ kind: 'soul', x: 0, y: 1.5, z: 1, strength: 0.8 }],
    },
    { half: 2, props: [p('tombTablet', 0, 0.7), p('tombUrnA', -1.3, 0.8), p('tombUrnB', 1.2, 0.9, 40)] },
  ],
  rubble: ['tombRubbleA', 'tombRubbleB', 'tombStump'],
};

/** Slippery ground or clear water does not fill a room to its edges. */
export const patch = (x: number, z: number, r: number): Carve => ({
  kind: 'oval',
  x,
  z,
  w: r * 1.25,
  d: r * 0.8,
});
