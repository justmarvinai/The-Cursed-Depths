import type { Spot } from '../map.ts';
import { SEAL_COUNT } from '../realm.ts';
import { box, oval, type PlacePlan, way } from '../world/plan.ts';

/** Middle of the chamber. The tomb stands here. */
export const TOMB = { x: -5, z: -1 } as const;
const REACH = 12.5;

/** A spot around the tomb: degrees from the south, metres from the middle. */
const around = (turn: number, far: number): Spot => [
  TOMB.x + Math.sin((turn * Math.PI) / 180) * far,
  TOMB.z + Math.cos((turn * Math.PI) / 180) * far,
];

/** One place for every seal, and candles behind them. */
const SEATS = Array.from({ length: SEAL_COUNT }, (_, i) => around(((i + 0.5) * 360) / SEAL_COUNT, 8.4));
const CANDLES = [22, 68, 112, 158, 202, 248, 292, 338].map((a) => around(a, 10.7));

/** Everything began here. It has been waiting for somebody who finishes it. */
export const burialChamber: PlacePlan = {
  id: 'burial-chamber',
  depth: 10,
  mood: { sky: 0xa490cc, ground: 0x3a2650, light: 0.6, mist: 0.9 },
  water: 0.08,
  stone: 0xc4bccc,
  veins: 1,
  style: { lamps: 11, crystals: 8, goods: 60, rocks: 4, traces: 12, coffins: 40, skulls: 9, mourners: 30 },
  carve: [
    box(30, 8, 5, 2.4),
    way(1.95, [27, 8], [23, 5]),
    box(20.8, 0, 5.4, 6.4),
    way(1.95, [20.4, 5], [20.4, 13], [16, 17], [TOMB.x, 17], [TOMB.x, 10]),
    oval(TOMB.x, TOMB.z, REACH, REACH),
  ],
  candles: CANDLES,
  props: [
    { kind: 'tombGrand', x: TOMB.x, z: TOMB.z, turn: 0 },
    { kind: 'tombMourner', x: 17, z: -4.6, turn: 40 },
    { kind: 'signpost', x: 17.4, z: 4.4, turn: -8 },
  ],
  camps: [{ id: 'camp-last', x: 20.8, z: -0.6 }],
  // Whoever waits behind the bars has carried it for a long time.
  keepsakes: [{ id: 'keep-doll', x: 23.8, z: 3.2 }],
  bosses: [
    {
      id: 'unquietOne',
      kind: 'unquietOne',
      x: TOMB.x,
      z: TOMB.z + 4.4,
      turn: 0,
      hall: [TOMB.x - REACH, TOMB.z - REACH, TOMB.x + REACH, TOMB.z + REACH],
      bars: [[TOMB.x, 13.2, 0]],
      pillars: [],
      girth: 0.6,
      seats: SEATS,
      trophy: [TOMB.x, TOMB.z + 5],
    },
  ],
};
