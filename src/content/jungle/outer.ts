import { across, gateFrame, oval, type PlacePlan, pillar, way } from '../world/plan.ts';

/** The last step of the shaft is overgrown. Whoever comes from the fire breathes water here. */
const gate: PlacePlan = {
  id: 'green-gate',
  depth: 1,
  mood: { sky: 0x7fb59a, ground: 0x2c5a40, light: 0.62, mist: 1 },
  water: 1,
  stone: 0xaeb8a4,
  veins: 0.3,
  style: { lamps: 12, crystals: 15, goods: 14, rocks: 3.2, traces: 11, ferns: 2.1, caps: 7 },
  carve: [
    oval(-10, 8, 10.5, 7),
    way(2.8, [-3, 6], [4, 3], [9, 0]),
    oval(12, -2, 10.8, 8.2),
    way(2.7, [4, -6], [2, -12], [2, -26]),
    way(2.7, [16, 4], [20, 12], [28, 14], [34, 14]),
    way(2.3, [-12, 2], [-14, -5]),
    oval(-15.6, -9, 8, 5),
    pillar(13.4, -3.4, 1.9, 1.5, 14),
    // Behind loose stones
    way(1.7, [19, -6], [22.4, -10.4]),
    oval(24.4, -13.2, 4.4, 3.8),
  ],
  ponds: [oval(-15, 11.4, 3.4, 1.9, 10), oval(17.6, 1.6, 2.7, 1.7)],
  vines: [
    [5.4, 2.2],
    [2.4, -14.4],
    [-13.4, -3.6],
  ],
  dewcups: [
    [-3.4, 10.6],
    [8.4, -7.4],
  ],
  props: [
    { kind: 'ropeCoil', x: -14.6, z: 4.8, turn: 40 },
    { kind: 'signpost', x: 4.6, z: -0.4, turn: 10 },
    { kind: 'signpost', x: 14.4, z: 5.6, turn: -12 },
    { kind: 'jungleTrunk', x: -20.4, z: -8.6, turn: 62 },
  ],
  camps: [{ id: 'camp-gate', x: -8, z: 8.6 }],
  packs: [
    { id: 'gate-east', x: 13.6, z: 0, radius: 3.4, budget: 6, kinds: ['thornling', 'rootwalker'] },
    { id: 'gate-west', x: -15.6, z: -9, radius: 3, budget: 6, kinds: ['thornling'] },
  ],
  chests: [
    { id: 'chest-gate-west', x: -19.6, z: -11.4, turn: 45 },
    { id: 'chest-gate-secret', x: 26.4, z: -14.4, turn: -40, rich: true },
  ],
  keepsakes: [{ id: 'keep-seedling', x: -11.2, z: -11.6 }],
  cracks: [{ id: 'crack-gate', x: 20.9, z: -8.5, turn: across(3.4, -4.4) }],
};

/** Ferns as high as a house. Something walks between them, and it is always one step behind. */
const ferns: PlacePlan = {
  id: 'fern-hollow',
  depth: 2,
  mood: { sky: 0x86bd84, ground: 0x2a5236, light: 0.6, mist: 1.1 },
  water: 0.9,
  stone: 0xa6b49a,
  veins: 0.25,
  style: { lamps: 13, crystals: 13, goods: 20, rocks: 3.6, traces: 9, ferns: 1.5, caps: 11 },
  carve: [
    way(2.7, [2, 26], [2, 19], [1, 11]),
    oval(0, 2, 17.4, 11),
    way(2.7, [14, -1], [22, -2], [34, -2]),
    way(2.7, [-6, -6], [-6, -14], [-6, -26]),
    way(2.3, [-15, 4], [-19, 6.4]),
    oval(-22, 9, 6.6, 6.2),
    way(2.3, [12, 8], [16, 11.4]),
    oval(20, 14, 8, 4.8),
    way(2.3, [9, -7], [12, -11]),
    oval(14.4, -14.4, 7.4, 4.4),
    pillar(-5.4, 1.4, 2, 1.6, 20),
    pillar(7, 4.4, 1.9, 1.5, -10),
  ],
  // The first poison. A dash carries over it.
  bog: [way(1.15, [15.2, 7], [16.4, 13], [14.6, 20])],
  ponds: [oval(-1.6, -5.4, 2.9, 1.7)],
  vines: [
    [2.2, 14.6],
    [-10.4, 5.6],
    [10.4, -9],
    [18.4, -2.4],
  ],
  snappers: [
    [-6.4, -11.4],
    [17.4, -14.6],
  ],
  dewcups: [
    [11.4, 1.4],
    [-13, -2.4],
    [21, 11.6],
  ],
  props: [
    { kind: 'signpost', x: 5, z: 11.2, turn: 8 },
    { kind: 'signpost', x: -9.4, z: -5.6, turn: -10 },
    { kind: 'jungleTrunk', x: 1.4, z: 8, turn: -14 },
  ],
  packs: [
    { id: 'ferns-west', x: -9.6, z: 0.4, radius: 3.4, budget: 7, kinds: ['thornling', 'rootwalker'] },
    { id: 'ferns-east', x: 8.6, z: -1.4, radius: 3.4, budget: 7, kinds: ['spittingBloom', 'thornling'] },
    { id: 'ferns-nook', x: -22, z: 9.4, radius: 2.6, budget: 6, kinds: ['thornling'], champion: 'bristle' },
  ],
  chests: [
    { id: 'chest-ferns-stream', x: 25, z: 15, turn: -60 },
    { id: 'chest-ferns-north', x: 19, z: -16, turn: -50 },
  ],
  keepsakes: [{ id: 'keep-herbs', x: -25.6, z: 6 }],
};

/** The water is so clear that the ceiling lies in it. Whoever was poisoned comes here, and so does whatever follows them. */
const ponds: PlacePlan = {
  id: 'mirror-ponds',
  depth: 3,
  mood: { sky: 0x78b8b4, ground: 0x1f5a5c, light: 0.6, mist: 1.1 },
  water: 0.9,
  stone: 0xa2b4ac,
  veins: 0.55,
  style: { lamps: 15, crystals: 14, goods: 22, rocks: 3.2, traces: 10, ferns: 2, caps: 8 },
  carve: [
    way(2.7, [-34, -2], [-25, -2]),
    way(1.95, [-26, -2], [-16, -1]),
    oval(0, 0, 19, 11.8),
    oval(-8, 3, 10.6, 7.6),
    oval(9, -3, 10.6, 7.6),
    way(2.7, [-4, 26], [-4, 19]),
    way(1.95, [-4, 20], [-3, 9]),
    // North, past the gate
    way(2.7, [6, -26], [6, -19]),
    oval(8.2, -20.4, 3.6, 2.2),
    way(1.95, [6, -20], [6, -9]),
    way(1.95, [14, 4], [18, 7.4]),
    oval(21.4, 10, 6.8, 5.8),
    pillar(-13, -2.6, 1.9, 1.5, 10),
    pillar(13.6, 1.8, 1.8, 1.4),
  ],
  ponds: [
    oval(-7.6, 4, 4.6, 2.6, -8),
    oval(8.6, -4, 4.3, 2.4, 6),
    oval(3.4, 7, 2.6, 1.4),
    oval(24, 13, 2.4, 1.5),
  ],
  vines: [
    [-21.6, -1.8],
    [12.4, -8],
    [-13, 6.6],
  ],
  snappers: [
    [-4.4, 16.4],
    [15.6, -1.6],
  ],
  dewcups: [
    [-11.6, -6],
    [12.4, 6],
  ],
  props: [
    ...gateFrame(6, -15.2),
    { kind: 'signpost', x: 3, z: -8.8, turn: 10 },
    { kind: 'signpost', x: -7, z: 9.4, turn: -8 },
    { kind: 'jungleStatue', x: -1.6, z: -9.8, turn: 8 },
    { kind: 'jungleStatue', x: -14.6, z: 0.6, turn: 74 },
  ],
  lights: [{ kind: 'lantern', x: 8.05, y: 2.3, z: -14.9, strength: 0.9 }],
  packs: [
    {
      id: 'ponds-west',
      x: -11,
      z: 1,
      radius: 3,
      budget: 8,
      kinds: ['rootwalker', 'thornling', 'spittingBloom'],
    },
    { id: 'ponds-east', x: 9, z: 1.4, radius: 3, budget: 8, kinds: ['bladeMantis', 'thornling'] },
    {
      id: 'ponds-nook',
      x: 21,
      z: 9.6,
      radius: 2.6,
      budget: 5,
      kinds: ['rootwalker', 'spittingBloom'],
      champion: 'mossback',
    },
  ],
  chests: [
    { id: 'chest-ponds-seal', x: 2.6, z: -9.2, turn: 0, rich: true, ambush: 'seal-ponds' },
    { id: 'chest-ponds-nook', x: 25.4, z: 8.4, turn: -70 },
  ],
  keepsakes: [{ id: 'keep-mirror', x: -14.8, z: 5.2 }],
  ambushes: [
    {
      id: 'seal-ponds',
      x: 0,
      z: 0.6,
      radius: 4,
      bars: [
        [-20.4, -1.5, across(10, 1)],
        [-3.6, 14.8, across(1, -11)],
        [6, -12, 0],
        [16.2, 5.9, across(4, 3.4)],
      ],
      spawns: [
        [-13.6, 2],
        [-5, -6],
        [6, 5],
        [13, -5],
        [-3, 7.6],
      ],
      waves: [8, 9, 12],
      kinds: ['thornling', 'rootwalker', 'spittingBloom', 'bladeMantis'],
      elite: true,
      heart: true,
    },
  ],
};

/** The stump of one tree. A village would fit into it, and once one did. */
const tree: PlacePlan = {
  id: 'hollow-tree',
  depth: 4,
  mood: { sky: 0xb0b47e, ground: 0x3c5230, light: 0.62, mist: 0.9 },
  water: 0.7,
  stone: 0xb4ac94,
  veins: 0.2,
  style: { lamps: 11, crystals: 16, goods: 9, rocks: 3.8, traces: 8, ferns: 2.2, caps: 8 },
  carve: [
    way(2.7, [-4, -26], [-4, -18], [-3, -9]),
    oval(3, 0, 17, 10.8),
    // West, past the gate
    way(2.7, [-34, 14], [-25, 14]),
    way(1.95, [-26, 14], [-21, 13.4], [-19.6, 11], [-19.6, 2.6], [-12, 0]),
    oval(-18, 1, 4, 3),
    way(2.4, [15, -4], [18, -6]),
    oval(21, -8.6, 7.4, 6.8),
    way(2.4, [6, 8], [7, 12]),
    oval(9, 15.2, 9.4, 4.6),
    // Behind loose stones
    way(1.7, [22.6, -3], [23.6, 3]),
    oval(24, 6.8, 4.6, 4),
    pillar(-7, 3.2, 1.7, 1.4, 10),
    pillar(13.6, 3.4, 1.8, 1.4, -14),
  ],
  bog: [way(1.15, [2.2, 10.4], [3.6, 15], [2.4, 20.6]), oval(-2.6, 7.4, 2.4, 1.4)],
  ponds: [oval(12.4, -6.6, 2.6, 1.6)],
  vines: [
    [-19.6, 9.4],
    [-3.6, -13.4],
    [7, 11],
  ],
  snappers: [
    [-9.4, -3.4],
    [13.6, 14.6],
  ],
  dewcups: [
    [9.4, 5.6],
    [-1.4, -6.4],
  ],
  props: [
    ...gateFrame(-19.6, 7.2),
    { kind: 'jungleHollow', x: 4.4, z: -1.6, turn: 0 },
    { kind: 'signpost', x: -14.6, z: 3.2, turn: 12 },
    { kind: 'signpost', x: -0.4, z: -9, turn: -8 },
    { kind: 'table', x: 25.6, z: -11.4, turn: -18 },
    { kind: 'cot', x: 26, z: -6.4, turn: -72 },
  ],
  lights: [
    { kind: 'lantern', x: -17.55, y: 2.3, z: 7.5, strength: 0.9 },
    // Somebody lives in the tree, or did. It shines out of the crack and out of the top.
    { kind: 'glow', x: 4.4, y: 1.5, z: 1.7, strength: 1.1 },
    { kind: 'glow', x: 4.4, y: 4.1, z: -1.8, strength: 1 },
  ],
  camps: [{ id: 'camp-tree', x: 22.4, z: -8.8 }],
  packs: [
    {
      id: 'tree-west',
      x: -5,
      z: -1,
      radius: 3,
      budget: 9,
      kinds: ['rootwalker', 'bladeMantis', 'thornling'],
    },
    {
      id: 'tree-south',
      x: 9.4,
      z: 5.4,
      radius: 3,
      budget: 8,
      kinds: ['spittingBloom', 'thornling', 'bladeMantis'],
    },
    {
      id: 'tree-nook',
      x: 10.4,
      z: 15.2,
      radius: 2.8,
      budget: 6,
      kinds: ['spittingBloom', 'thornling'],
      champion: 'ladyNettle',
    },
  ],
  traders: [{ id: 'trader-tree', x: 17, z: -11.2, turn: 14 }],
  chests: [
    { id: 'chest-tree-nook', x: 0.7, z: 14.6, turn: 70 },
    { id: 'chest-tree-secret', x: 25.8, z: 8, turn: -45, rich: true },
  ],
  keepsakes: [{ id: 'keep-spoon', x: 16, z: 2.4 }],
  cracks: [{ id: 'crack-tree', x: 23.1, z: -0.4, turn: across(1, 6) }],
};

/** One cap for each who lay down here to rest. They are soft, and they never close their eyes. */
const mushrooms: PlacePlan = {
  id: 'mushroom-halls',
  depth: 5,
  mood: { sky: 0x8a9ac8, ground: 0x2a4a5c, light: 0.56, mist: 1.4 },
  water: 0.8,
  stone: 0xa4a8b4,
  veins: 0.5,
  style: { lamps: 16, crystals: 16, goods: 20, rocks: 4, traces: 7, ferns: 3, caps: 3.6, held: 11 },
  carve: [
    way(2.7, [-6, 26], [-6, 16], [-5, 8]),
    oval(-2, 0, 18, 11),
    oval(8, -5, 10.4, 7.8),
    way(2.7, [14, 1], [22, 2], [34, 2]),
    way(2.3, [-15, -5], [-18, -9]),
    oval(-20, -12.8, 7, 5.2),
    way(2.3, [9, 8], [11, 12]),
    oval(13.6, 15.2, 9, 4.5),
    pillar(-8.4, -1.6, 2, 1.6, 14),
    pillar(6.4, 2, 2.1, 1.5, -8),
  ],
  ponds: [oval(-15.4, 3.4, 2.7, 1.9), oval(-22.6, -15.4, 2, 1.3)],
  puffs: [
    [-4.4, 3.4],
    [-12, -5.6],
    [1.4, -6.4],
    [11.6, -8],
    [13.4, -1.4],
    [2, 6.6],
    [-6.6, 13],
    [16.4, 13.4],
  ],
  vines: [
    [18.6, 1.4],
    [10.2, 10.4],
  ],
  dewcups: [
    [-10.6, 7],
    [15.4, -7],
    [9, 16.4],
  ],
  props: [
    { kind: 'signpost', x: -9.8, z: 9.2, turn: 8 },
    { kind: 'cot', x: -24.4, z: -10.8, turn: 74 },
  ],
  camps: [{ id: 'camp-caps', x: -19.4, z: -12.8 }],
  packs: [
    {
      id: 'caps-west',
      x: -11.4,
      z: 1,
      radius: 3.4,
      budget: 9,
      kinds: ['thornling', 'rootwalker', 'spittingBloom'],
    },
    {
      id: 'caps-east',
      x: 10,
      z: -3.4,
      radius: 3.4,
      budget: 10,
      kinds: ['bladeMantis', 'spittingBloom', 'rootwalker'],
    },
    {
      id: 'caps-nook',
      x: 14,
      z: 15,
      radius: 2.8,
      budget: 6,
      kinds: ['bladeMantis', 'thornling'],
      champion: 'quietOne',
    },
  ],
  chests: [
    { id: 'chest-caps-nook', x: 20, z: 16.2, turn: -65 },
    { id: 'chest-caps-north', x: 5, z: -11, turn: 0 },
  ],
  keepsakes: [{ id: 'keep-pillow', x: -2.6, z: -9.2 }],
};

export const OUTER: readonly PlacePlan[] = [gate, ferns, ponds, tree, mushrooms];
