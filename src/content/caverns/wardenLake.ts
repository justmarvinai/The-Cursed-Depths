import { across, gateFrame, oval, type PlacePlan, way } from '../world/plan.ts';

/** Middle of the lake and half of its size. */
export const LAKE = { x: -4, z: -1.5, w: 14.6, d: 9.2 } as const;
/** Pillars of ice: the only cover against her breath. */
const PILLARS = [
  [LAKE.x - 8.4, LAKE.z - 3.4],
  [LAKE.x - 9.2, LAKE.z + 3.6],
  [LAKE.x - 2.6, LAKE.z + 5],
  [LAKE.x + 4.4, LAKE.z + 4.6],
  [LAKE.x + 9.6, LAKE.z + 1.4],
  [LAKE.x + 7.6, LAKE.z - 4.4],
] as const;

/** She has kept watch since the ice was water. Nobody ever came to relieve her. */
export const wardenLake: PlacePlan = {
  id: 'warden-lake',
  depth: 10,
  x: 30,
  z: 22,
  mood: { sky: 0x78b0ee, ground: 0x2a78b8, light: 0.67, mist: 1.1 },
  water: 0.3,
  stone: 0xb0d0ee,
  veins: 1,
  style: { lamps: 30, crystals: 7, goods: 30, rocks: 2.8, traces: 6, tombs: 9 },
  carve: [
    way(2.4, [34, -12], [28, -11]),
    way(1.95, [28, -11], [24, -8]),
    // The last fire
    oval(21.6, -2, 5.6, 6.6),
    way(1.95, [22, 3], [21, 12], [14, 15], [LAKE.x, 15], [LAKE.x, 6]),
    oval(LAKE.x, LAKE.z, LAKE.w, LAKE.d),
    oval(LAKE.x - 7, LAKE.z, 8.4, 8.4),
    oval(LAKE.x + 7, LAKE.z, 8.4, 8.4),
    // What she guards
    way(1.95, [LAKE.x, -9], [LAKE.x, -16]),
    oval(LAKE.x, -17, 6.4, 3.6),
  ],
  // All of it is ice. Until the storm begins, snow lies on it.
  ice: [oval(LAKE.x, LAKE.z, LAKE.w - 0.6, LAKE.d - 0.6)],
  props: [
    ...gateFrame(LAKE.x, -11.9),
    { kind: 'frostFlag', x: 24.4, z: -5.8, turn: 24 },
    { kind: 'frostSled', x: 25, z: 0.4, turn: 84 },
    { kind: 'signpost', x: 19.4, z: 3.6, turn: -8 },
    // Those who tried before
    { kind: 'frostTombA', x: LAKE.x - 6, z: LAKE.z - 9.3, turn: 6 },
    { kind: 'frostPane', x: LAKE.x - 6, z: LAKE.z - 9.3, turn: 6 },
    { kind: 'frostTombB', x: LAKE.x + 5.6, z: LAKE.z - 9.4, turn: -8 },
    { kind: 'frostPane', x: LAKE.x + 5.6, z: LAKE.z - 9.4, turn: -8 },
    { kind: 'frostCrystals', x: LAKE.x - 3.4, z: -10.9, turn: 20, scale: 1.2 },
    { kind: 'frostCrystals', x: LAKE.x + 3.4, z: -10.9, turn: 140, scale: 1.2 },
    { kind: 'frostCrystals', x: LAKE.x - 15, z: LAKE.z + 0.4, turn: 60, scale: 1.5 },
    { kind: 'frostCrystals', x: LAKE.x + 15, z: LAKE.z - 0.6, turn: 250, scale: 1.5 },
    { kind: 'frostCrystals', x: LAKE.x + 4.4, z: -18.4, turn: 250, scale: 1.1 },
    { kind: 'frostCrystals', x: LAKE.x - 4.4, z: -18.4, turn: 90, scale: 1.1 },
  ],
  lights: [
    { kind: 'ice', x: LAKE.x - 3.2, y: 1.5, z: -10.2, strength: 1.2, shadow: true },
    { kind: 'ice', x: LAKE.x + 3.2, y: 1.5, z: -10.2, strength: 1.2 },
    { kind: 'ice', x: LAKE.x - 14.2, y: 1.5, z: LAKE.z + 0.6, strength: 1.3, shadow: true },
    { kind: 'ice', x: LAKE.x + 14.2, y: 1.5, z: LAKE.z - 0.4, strength: 1.3, shadow: true },
    { kind: 'ice', x: LAKE.x + 3.8, y: 1.3, z: -17.8, strength: 1 },
    { kind: 'ice', x: LAKE.x - 3.8, y: 1.3, z: -17.8, strength: 1 },
  ],
  bosses: [
    {
      id: 'warden',
      kind: 'frostWarden',
      x: LAKE.x,
      z: LAKE.z - 6.4,
      turn: across(0, 1),
      hall: [LAKE.x - LAKE.w, LAKE.z - LAKE.d, LAKE.x + LAKE.w, LAKE.z + LAKE.d - 1],
      bars: [[LAKE.x, 9.4, 0]],
      pillars: PILLARS,
      girth: 0.62,
      snow: [LAKE.x, LAKE.z, LAKE.w, LAKE.d],
    },
  ],
  camps: [{ id: 'camp-warden', x: 21.4, z: -2 }],
  gates: [{ id: 'gate-grave-2', x: LAKE.x, z: -12.2, turn: 0, boss: 'warden' }],
};

export const WARDEN_EXIT = { x: 30 + LAKE.x, z: 22 - 17.4 } as const;
