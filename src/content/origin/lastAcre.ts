import type { Spot } from '../map.ts';
import { across, gateFrame, oval, type PlacePlan, way } from '../world/plan.ts';

/** Middle of the graveyard and half of its size. */
export const ACRE = { x: -4, z: -1.5, w: 14.6, d: 9.4 } as const;

/** Along the walls, where nobody trips over them. In the end somebody has to walk to every single one. */
const CANDLES: readonly Spot[] = [
  [ACRE.x - 13, ACRE.z + 1],
  [ACRE.x - 8.4, ACRE.z - 6.6],
  [ACRE.x - 7.4, ACRE.z + 7],
  [ACRE.x + 7.4, ACRE.z + 7],
  [ACRE.x + 8.4, ACRE.z - 6.6],
  [ACRE.x + 13, ACRE.z + 1],
];

/** He has buried everybody who ever came down here. There is one hole left, and it is for him. */
export const lastAcre: PlacePlan = {
  id: 'last-acre',
  depth: 10,
  mood: { sky: 0x9cb0b4, ground: 0x34402e, light: 0.62, mist: 1.4 },
  water: 0.1,
  stone: 0xbcc2b4,
  veins: 0.5,
  style: { lamps: 11, crystals: 14, goods: 30, rocks: 3.4, traces: 6, coffins: 9, skulls: 12, mourners: 11 },
  carve: [
    way(2.4, [34, 8], [27, 8]),
    way(1.95, [28, 8], [23.4, 3]),
    // The last fire
    oval(21.4, -2, 5.6, 6.6),
    way(1.95, [21, 3], [20.6, 12], [14, 15], [ACRE.x, 15], [ACRE.x, 6]),
    oval(ACRE.x, ACRE.z, ACRE.w, ACRE.d),
    oval(ACRE.x - 7, ACRE.z, 8.4, 8.6),
    oval(ACRE.x + 7, ACRE.z, 8.4, 8.6),
    // The way he never showed to anybody
    way(1.95, [ACRE.x, -9], [ACRE.x, -16]),
    oval(ACRE.x, -17, 6, 3.6),
  ],
  candles: CANDLES,
  props: [
    ...gateFrame(ACRE.x, -12.1),
    // Rows of those who came before, all of them with their feet towards the middle
    { kind: 'tombGrave', x: ACRE.x - 5.6, z: ACRE.z - 8.3, turn: 6 },
    { kind: 'tombGrave', x: ACRE.x - 3.6, z: ACRE.z - 8.7, turn: -4 },
    { kind: 'tombGrave', x: ACRE.x + 3.6, z: ACRE.z - 8.7, turn: 5 },
    { kind: 'tombGrave', x: ACRE.x + 5.6, z: ACRE.z - 8.3, turn: -7 },
    { kind: 'tombGrave', x: ACRE.x - 12, z: ACRE.z - 4.4, turn: 52 },
    { kind: 'tombGrave', x: ACRE.x + 12, z: ACRE.z - 4.4, turn: -56 },
    { kind: 'tombTablet', x: ACRE.x - 12.2, z: ACRE.z + 5, turn: 130 },
    { kind: 'tombTablet', x: ACRE.x + 12.2, z: ACRE.z + 5, turn: -130 },
    { kind: 'tombMourner', x: ACRE.x - 2.9, z: -16.8, turn: 24 },
    { kind: 'tombMourner', x: ACRE.x + 2.9, z: -16.8, turn: -24 },
    { kind: 'tombCoffinA', x: 24.8, z: -5.6, turn: 62 },
    { kind: 'tombCoffinA', x: 25.4, z: 0.2, turn: 84 },
    { kind: 'shovel', x: 18.4, y: 0.03, z: -4.6, tilt: [-14, 50, 8] },
    { kind: 'signpost', x: 18.2, z: 2.8, turn: -8 },
  ],
  lights: [
    { kind: 'soul', x: ACRE.x - 3.4, y: 1.7, z: -10, strength: 1.15, shadow: true },
    { kind: 'soul', x: ACRE.x + 3.4, y: 1.7, z: -10, strength: 1.15 },
    { kind: 'soul', x: ACRE.x - 13.8, y: 1.7, z: ACRE.z - 1.6, strength: 1.2, shadow: true },
    { kind: 'soul', x: ACRE.x + 13.8, y: 1.7, z: ACRE.z - 1.6, strength: 1.2, shadow: true },
    { kind: 'soul', x: ACRE.x, y: 1.6, z: -18.6, strength: 1.1 },
  ],
  bosses: [
    {
      id: 'gravedigger',
      kind: 'gravedigger',
      x: ACRE.x,
      z: ACRE.z - 5.4,
      turn: across(0, 1),
      hall: [ACRE.x - ACRE.w, ACRE.z - ACRE.d, ACRE.x + ACRE.w, ACRE.z + ACRE.d - 1],
      bars: [[ACRE.x, 9.6, 0]],
      pillars: [],
      girth: 0.6,
    },
  ],
  camps: [{ id: 'camp-acre', x: 21.4, z: -2 }],
  gates: [{ id: 'gate-grave-5', x: ACRE.x, z: -12.4, turn: 0, boss: 'gravedigger' }],
};

export const ACRE_EXIT = [ACRE.x, -17.4] as const;
