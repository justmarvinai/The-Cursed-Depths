import { across, box, bridge, oval, type PlacePlan, pillar, way } from '../world/plan.ts';

/** Columns that carry a hall: two rows along its length. */
export const columns = (xs: readonly number[], zs: readonly number[], r = 1): ReturnType<typeof pillar>[] =>
  xs.flatMap((x) => zs.map((z) => pillar(x, z, r, r)));

/** Here the miners broke through. In front of the wall is their tunnel, behind it is something much older. */
const door: PlacePlan = {
  id: 'broken-door',
  depth: 1,
  x: 90,
  z: 110,
  mood: { sky: 0xa79bc4, ground: 0x3a3048, light: 0.62, mist: 0.8 },
  water: 0.12,
  stone: 0xc2bcc8,
  veins: 0.5,
  style: { lamps: 13, crystals: 9, goods: 9, rocks: 4, traces: 6, coffins: 9, skulls: 8 },
  carve: [
    oval(14, 9, 11, 8),
    way(2.2, [8, 4], [2, 0]),
    box(-6, -1.5, 11, 6.5),
    box(0, -17, 2.7, 11),
    box(-24, 3, 9, 2.6),
    // The first of many side chambers
    way(2.1, [-9, -7], [-10, -11]),
    box(-12, -14.6, 7, 4),
    // Behind loose stones
    way(1.7, [21, 3], [23.6, -2]),
    oval(24.4, -6.4, 4.4, 4.2),
    ...columns([-10.5, -2.5], [-1.5], 1.05),
  ],
  chasm: [box(-15, -5.4, 1.7, 1.5)],
  candles: [
    [-6.4, -6.6],
    [1.7, -11],
    [-17.4, -12.2],
    [-15.6, 4.2],
  ],
  rifts: [
    [-6.4, 1.4, 90],
    [0, -16.6, 90],
  ],
  props: [
    { kind: 'signpost', x: 9.6, z: 6.8, turn: -14 },
    { kind: 'tombDoor', x: 1.6, z: 3.1, turn: 34 },
    { kind: 'tombGuard', x: -2.6, z: -6.9, turn: 0 },
    { kind: 'tombGuard', x: 3.2, z: -6.9, turn: 0 },
    { kind: 'tombSarcophagus', x: -12.6, z: -16.2, turn: 90 },
    { kind: 'pickaxeProp', x: 3.4, y: 0.05, z: -1.8, tilt: [0, 40, 0] },
    { kind: 'ropeCoil', x: 11.6, z: 3.4, turn: 30 },
  ],
  camps: [{ id: 'camp-door', x: 15.6, z: 8.6 }],
  packs: [
    { id: 'door-hall', x: -7, z: 0, radius: 3.2, budget: 7, kinds: ['delver', 'graveHand'] },
    { id: 'door-chapel', x: -12, z: -13.8, radius: 2.6, budget: 6, kinds: ['graveHand', 'shade'] },
  ],
  chests: [
    { id: 'chest-door-chapel', x: -17.4, z: -16.6, turn: 45 },
    { id: 'chest-door-secret', x: 26.4, z: -8, turn: -50, rich: true },
  ],
  keepsakes: [{ id: 'keep-matches', x: 3.4, z: -4.6 }],
  cracks: [{ id: 'crack-door', x: 22.3, z: 0.5, turn: across(2.6, -5) }],
};

/** Every stone has a name on it. Nobody who can read should do it. */
const names: PlacePlan = {
  id: 'hall-of-names',
  depth: 2,
  x: 90,
  z: 66,
  mood: { sky: 0x9a94b8, ground: 0x342c44, light: 0.56, mist: 0.9 },
  water: 0.1,
  stone: 0xc6c0c6,
  veins: 0.35,
  style: { lamps: 13, crystals: 14, goods: 30, rocks: 4.4, traces: 9, coffins: 12, skulls: 7, mourners: 13 },
  carve: [
    box(0, 21, 2.7, 7),
    box(0, 0, 8.5, 15),
    box(4, -20, 2.7, 7),
    box(-20, -2, 13, 2.7),
    way(2.1, [8, 7], [12, 7]),
    box(16.4, 7, 6, 5),
    way(2.1, [8, -9], [12, -9]),
    box(17, -9.5, 7, 4.6),
    way(2.1, [-8, 9.6], [-10.4, 9.6]),
    box(-14, 9.6, 4.6, 4),
    ...columns([-4.4, 4.4], [-10, -3.5, 3, 9.5]),
  ],
  candles: [
    [-7.4, 13],
    [7.3, 1.6],
    [-7.3, -9],
    [20.8, -6.6],
    [-17.4, 7],
  ],
  rifts: [
    [0, -6.8, 0],
    [0, 6.4, 90],
    [-16, -2, 0],
  ],
  glooms: [
    {
      points: [
        [0, 9],
        [0, -11],
      ],
      radius: 4.6,
    },
  ],
  props: [
    { kind: 'signpost', x: 3.2, z: 13.4, turn: 8 },
    { kind: 'tombTablet', x: -2.6, z: -14.7, turn: 0 },
    { kind: 'tombTablet', x: -6.4, z: -14.7, turn: 0 },
    { kind: 'tombSarcophagus', x: 17.2, z: -11.6, turn: 90 },
  ],
  camps: [{ id: 'camp-names', x: 17.2, z: 7.4 }],
  packs: [
    { id: 'names-south', x: 0, z: 2, radius: 3, budget: 8, kinds: ['delver', 'graveHand', 'shade'] },
    { id: 'names-north', x: 0, z: -9, radius: 3.4, budget: 8, kinds: ['miner', 'guard', 'delver'] },
    {
      id: 'names-nook',
      x: 17.4,
      z: -9,
      radius: 2.6,
      budget: 6,
      kinds: ['graveHand'],
      champion: 'leftHand',
    },
  ],
  chests: [
    { id: 'chest-names-nook', x: 22.2, z: -12.2, turn: -45 },
    { id: 'chest-names-west', x: -16.8, z: 11.6, turn: 60 },
  ],
  keepsakes: [{ id: 'keep-chalk', x: 7.2, z: -13.6 }],
};

/** The first who was put here to keep something in. Then somebody was put here to keep watch over them. */
const watch: PlacePlan = {
  id: 'first-watch',
  depth: 3,
  x: 30,
  z: 66,
  mood: { sky: 0xa6a0b4, ground: 0x3e3446, light: 0.6, mist: 0.8 },
  water: 0.1,
  stone: 0xcac4c2,
  veins: 0.4,
  style: { lamps: 12, crystals: 12, goods: 30, rocks: 4, traces: 8, coffins: 14, skulls: 9, mourners: 20 },
  carve: [
    way(2.7, [34, -2], [24, -2]),
    way(1.95, [25, -2], [12, -2]),
    box(0, 0, 14, 9.5),
    box(-4, 23, 2.7, 6),
    way(1.95, [-4, 18], [-4, 8]),
    box(6, -23, 2.7, 6),
    way(1.95, [6, -18], [6, -8]),
    way(1.95, [-13, 1], [-19, 1]),
    box(-22.6, 1, 5.4, 6.4),
    way(2.1, [-3, 18.4], [4, 16.4]),
    box(11.6, 15.6, 8.6, 3.8),
    ...columns([-7, 7], [-4.4, 4.8], 1.05),
  ],
  candles: [
    [-12.6, -8.2],
    [12.6, 8.2],
    [18.8, 13.2],
    [-26.6, -4],
  ],
  rifts: [
    [-9.6, 0.4, 0],
    [0, -6.4, 90],
    [21, -2, 90],
  ],
  wells: [[11.4, 15.6]],
  props: [
    { kind: 'tombGuard', x: -2.6, z: -8.8, turn: 0 },
    { kind: 'tombGuard', x: -10.4, z: -8.8, turn: 0 },
    { kind: 'tombGuard', x: 9.4, z: -8.8, turn: 0 },
    { kind: 'tombGuard', x: 13.2, z: 3, turn: -90 },
    { kind: 'tombSarcophagus', x: -22.8, z: 5.4, turn: 90 },
    { kind: 'signpost', x: 14.6, z: -5.2, turn: 10 },
  ],
  packs: [
    {
      id: 'watch-hall',
      x: 5,
      z: -0.6,
      radius: 3.2,
      budget: 8,
      kinds: ['delver', 'shardCaster', 'graveHand'],
    },
    { id: 'watch-south', x: 13, z: 15.6, radius: 2.4, budget: 8, kinds: ['shardCaster', 'graveHand'] },
    { id: 'watch-nook', x: -23, z: 0.6, radius: 2.6, budget: 6, kinds: ['delver'], champion: 'bertil' },
  ],
  chests: [
    { id: 'chest-watch-seal', x: 1, z: -8.4, turn: 0, rich: true, ambush: 'seal-watch' },
    { id: 'chest-watch-nook', x: -26.6, z: 5.6, turn: 45 },
  ],
  keepsakes: [{ id: 'keep-helmet', x: 18.4, z: 17.8 }],
  ambushes: [
    {
      id: 'seal-watch',
      x: 0,
      z: 0.6,
      radius: 4.2,
      bars: [
        [17.5, -2, 90],
        [-4, 12.8, 0],
        [6, -12.8, 0],
        [-15.6, 1, 90],
      ],
      spawns: [
        [-10.4, -5],
        [10.4, -5],
        [-10.4, 6],
        [10, 6.4],
        [0, -4.6],
      ],
      waves: [9, 10, 13],
      kinds: ['graveHand', 'delver', 'shardCaster', 'shade', 'tombGuardian'],
      seal: true,
    },
  ],
};

/** Somebody lights them every evening, down here, where there are no evenings. */
const gallery: PlacePlan = {
  id: 'candle-gallery',
  depth: 4,
  x: 30,
  z: 110,
  mood: { sky: 0x8c86a8, ground: 0x2e2640, light: 0.5, mist: 1 },
  water: 0.1,
  stone: 0xc0bac4,
  veins: 0.4,
  style: { lamps: 17, crystals: 16, goods: 24, rocks: 4.6, traces: 8, coffins: 11, skulls: 6, mourners: 15 },
  carve: [
    box(-4, -18, 2.7, 10),
    box(-2, -3, 18, 6),
    box(25, 3, 10, 1.95),
    // Where the lever stands
    box(18.6, -1.4, 2.4, 2.8),
    way(2.1, [-16, 2], [-16, 7]),
    box(-17, 10.8, 7.4, 5),
    way(2.1, [2, 2], [2, 7]),
    box(4, 11, 8.4, 5),
    // Behind loose stones
    way(1.7, [12, 11.5], [18, 12]),
    oval(21.4, 12.6, 4.4, 4.2),
    ...columns([-11.5, 3, 10], [-3]),
  ],
  candles: [
    [-18.6, -7.8],
    [-8.6, 1.8],
    [-0.8, -7.8],
    [7, 1.8],
    [14.6, -7.8],
    [11.2, 14.6],
  ],
  rifts: [
    [6.6, -4, 0],
    [-15.4, -4, 90],
  ],
  glooms: [
    {
      points: [
        [-15, -4],
        [12, -4],
      ],
      radius: 5,
    },
  ],
  props: [
    { kind: 'signpost', x: 0.4, z: -13, turn: 12 },
    { kind: 'cot', x: -22.4, z: 13.6, turn: 88 },
    { kind: 'tombTablet', x: 6.6, z: -8.7, turn: 0 },
    { kind: 'tombSarcophagus', x: 1.6, z: 14.2, turn: 90 },
  ],
  camps: [{ id: 'camp-candles', x: -19.2, z: 11 }],
  packs: [
    { id: 'candles-west', x: -13.6, z: -4.4, radius: 2.8, budget: 8, kinds: ['shade', 'delver'] },
    {
      id: 'candles-east',
      x: 9.4,
      z: -4.4,
      radius: 3,
      budget: 9,
      kinds: ['shardCaster', 'graveHand', 'graveSinger', 'delver'],
    },
    { id: 'gallery-nook', x: 4.6, z: 11, radius: 2.6, budget: 6, kinds: ['shade'], champion: 'hushed' },
  ],
  traders: [{ id: 'trader-candles', x: -12.8, z: 8.4, turn: -10 }],
  chests: [
    { id: 'chest-gallery-nook', x: 10.8, z: 8.2, turn: -70 },
    { id: 'chest-gallery-secret', x: 23.6, z: 14.4, turn: -40, rich: true },
  ],
  keepsakes: [{ id: 'keep-wick', x: -18.6, z: -1 }],
  gates: [{ id: 'gate-gallery', x: 24.4, z: 3, turn: 90, lever: [18.6, -3.2, 0] }],
  cracks: [{ id: 'crack-gallery', x: 14.9, z: 11.7, turn: across(6, 0.5) }],
};

/** The bell rang for the end of the shift, and nothing fell to the ground. */
const shift: PlacePlan = {
  id: 'hanging-shift',
  depth: 5,
  x: 30,
  z: 22,
  mood: { sky: 0x9088c0, ground: 0x2c2244, light: 0.6, mist: 0.9 },
  water: 0.08,
  stone: 0xbab4c2,
  veins: 0.7,
  style: { lamps: 12, crystals: 6, goods: 12, rocks: 3.8, traces: 5, coffins: 18, skulls: 12 },
  carve: [
    box(6, 19, 2.7, 9),
    oval(-2, -1, 18.5, 13.5),
    box(25, 2, 12, 2.7),
    way(2.1, [13, -7], [17, -9.6]),
    box(21.4, -11.6, 6, 4.8),
    way(2.1, [-16, 7], [-19, 11]),
    box(-21.4, 14.2, 6.4, 4.2),
    way(2.1, [-6, -13], [-6, -16]),
    box(-6, -18, 6.4, 2.8),
  ],
  // A narrow way leads to the middle and out again on the other side. In the east one stone is missing.
  chasm: [
    oval(-2, -1, 12, 7.6),
    pillar(-2, -1, 3.6, 2.9),
    bridge(1, [-16, -0.4], [-11.6, 0.6], [-8, -1.6], [-3, -1]),
    bridge(1, [-1, -1], [3.2, 0.2]),
    bridge(1, [5.8, 0.4], [9, -0.8], [12, -0.6]),
  ],
  candles: [
    [-18.4, 3.4],
    [13.4, 5.6],
    [1.6, -12.4],
    [-10.8, -16.4],
    [-26.4, 11.8],
  ],
  wells: [
    [3.4, -10.6],
    [-14.6, 5.6],
  ],
  rifts: [
    [6, 9.6, 90],
    [-14.6, -7.4, 45],
  ],
  props: [
    { kind: 'signpost', x: 9.4, z: 9.2, turn: -10 },
    { kind: 'tombFloatA', x: -5.6, y: 1.1, z: -5.6, turn: 30 },
    { kind: 'tombFloatA', x: 2.2, y: 2.1, z: -5.8, turn: 200, scale: 0.8 },
    { kind: 'tombFloatB', x: -6, y: 1.5, z: 3.4, turn: 80 },
    { kind: 'tombFloatB', x: 2, y: 1.3, z: 4, turn: 10 },
    { kind: 'tombFloatB', x: 8.8, y: 1.7, z: -2.4, turn: 140 },
    { kind: 'tombFloatA', x: -12, y: 1.8, z: -2.8, turn: 120, scale: 0.7 },
  ],
  camps: [{ id: 'camp-shift', x: 21.8, z: -11.4 }],
  packs: [
    {
      id: 'hanging-west',
      x: -17,
      z: 0.4,
      radius: 2.4,
      budget: 9,
      kinds: ['delver', 'shade', 'graveHand'],
    },
    { id: 'shift-south', x: 1, z: 9.4, radius: 2.6, budget: 9, kinds: ['shardCaster', 'delver', 'lantern'] },
    {
      id: 'shift-nook',
      x: -21.6,
      z: 14,
      radius: 2.6,
      budget: 6,
      kinds: ['shardCaster', 'graveHand'],
      champion: 'lapidary',
    },
  ],
  chests: [
    { id: 'chest-shift-island', x: -2, z: -1.8, turn: 0, rich: true },
    { id: 'chest-shift-north', x: -10.6, z: -19, turn: 40 },
  ],
  keepsakes: [{ id: 'keep-bell', x: -2, z: -18.6 }],
};

export const OUTER: readonly PlacePlan[] = [door, names, watch, gallery, shift];
