import { fallenHall } from '../rooms/fallenHall.ts';
import { spikeGallery } from '../rooms/spikeGallery.ts';
import { across, oval, type PlacePlan, pillar, way } from '../world/plan.ts';

/** Somebody built these plates to keep something down. They still work. */
const spikePlace: PlacePlan = {
  id: 'spike-gallery',
  depth: 4,
  x: 150,
  z: 66,
  mood: { sky: 0x667092, ground: 0x44342a, light: 0.95, mist: 1.05 },
  water: 0.3,
  stone: 0xd49a7c,
  veins: 0.05,
  style: { lamps: 9, crystals: 13, goods: 12, rocks: 3, traces: 7 },
  stamps: [{ room: spikeGallery, x: 4, z: -7, open: true }],
  carve: [
    way(1.95, [4, -24], [4, -12]),
    // Side cave towards the crossing
    way(3, [-7, -6], [-13, -2]),
    oval(-18, 0, 8.5, 6.5),
    pillar(-19, 0.5, 1.8, 1.4, 30),
    way(2.7, [-24, 2], [-34, 4]),
    // Lower gallery
    way(5.2, [4, -2], [5, 9]),
    oval(5, 12, 15, 6.6),
    pillar(0, 13.5, 1.7, 1.3),
    pillar(11, 12.6, 1.9, 1.3, 15),
    way(2.6, [-15, 5], [-8, 11]),
    // Down to the crystals, behind loose stones
    way(1.75, [8, 16], [8, 24]),
  ],
  spikes: [
    [5, 5.2],
    [-3.6, 12.4],
    [5.4, 13.6],
    [13.8, 14.4],
  ],
  props: [
    { kind: 'signpost', x: -10.4, z: -5.6, turn: -8 },
    { kind: 'signpost', x: 1.4, z: -14.6, turn: 5 },
  ],
  packs: [
    {
      id: 'spike-floor',
      x: 4,
      z: -6,
      radius: 5,
      budget: 8,
      kinds: ['rat', 'miner', 'bat', 'driller', 'fuseRat'],
    },
    {
      id: 'spike-west',
      x: -18,
      z: -2.8,
      radius: 3.4,
      budget: 5.5,
      kinds: ['crawler', 'bat'],
      champion: 'weaver',
    },
    {
      id: 'spike-south',
      x: 5.5,
      z: 11.4,
      radius: 4,
      budget: 9,
      kinds: ['miner', 'guard', 'crawler', 'driller'],
    },
  ],
  chests: [
    { id: 'chest-spike-south', x: 17.6, z: 13, turn: -80 },
    { id: 'chest-spike-west', x: -24.2, z: -2.6, turn: 45 },
  ],
  keepsakes: [{ id: 'keep-boots', x: -13.6, z: 3.8 }],
  cracks: [{ id: 'crack-crystal', x: 8, z: 21, turn: 0 }],
};

/** The carts still run, and nobody steers them. All ways of the mine meet here. */
const crossingPlace: PlacePlan = {
  id: 'cart-crossing',
  depth: 5,
  x: 90,
  z: 66,
  mood: { sky: 0x6a7898, ground: 0x4e3a28, light: 1, mist: 1 },
  water: 0.35,
  stone: 0xc4bcae,
  veins: 0,
  style: { lamps: 9, crystals: 15, goods: 9, rocks: 3.2, traces: 8 },
  carve: [
    oval(0, -1, 20.5, 12),
    oval(8, 4, 13, 8),
    pillar(-8.5, -5, 3, 2, 12),
    pillar(9.5, 5.2, 2.7, 2.1, -20),
    pillar(4, -8, 1.8, 1.4),
    // Where the carts come from
    way(1.75, [-17, 6], [-29, 7]),
    way(1.75, [17, -5], [29, -6]),
    // North, to the rail hub
    way(2.7, [2, -24], [2, -11]),
    // The fire
    way(2.1, [-10, -9], [-14, -13]),
    oval(-17, -14.5, 6.8, 4.4),
    // West and east
    way(2.7, [-17, -3], [-34, -4]),
    way(2.7, [17, 5], [34, 4]),
    // South, to the deep shaft
    way(2, [6, 9], [6, 24]),
    // Side caves
    way(1.9, [-8, 8], [-13, 13]),
    oval(-17, 14.5, 6.6, 4.2),
    way(1.8, [14, 10], [18, 14]),
    oval(21, 15.5, 5.4, 3.7),
  ],
  tracks: [
    {
      carts: true,
      points: [
        [-28, 7],
        [-20, 6.4],
        [-11, 4],
        [-3, 1],
        [5, -2],
        [13, -4.4],
        [21, -5.4],
        [28, -5.9],
      ],
    },
  ],
  kegs: [
    [-3.4, 5.6],
    [13.4, -0.2],
    [-13.6, 14.4],
  ],
  props: [
    { kind: 'signpost', x: 4.7, z: -11, turn: 4 },
    { kind: 'signpost', x: -15.4, z: -0.8, turn: -10 },
    { kind: 'signpost', x: 16.2, z: 8.2, turn: 12 },
    { kind: 'cot', x: -20.6, z: -16, turn: 24 },
    { kind: 'table', x: -14.4, z: -17, turn: 6 },
    { kind: 'stool', x: -15.7, z: -16.5, turn: 60 },
    { kind: 'stool', x: -18.9, z: -12.7, turn: 10 },
    { kind: 'bones', x: -4.6, z: 2.9, turn: 60 },
    { kind: 'bones', x: 8.6, z: -1.8, turn: 170 },
  ],
  camps: [{ id: 'camp-crossing', x: -17, z: -14.2 }],
  packs: [
    {
      id: 'crossing-north',
      x: 5,
      z: -4.6,
      radius: 4,
      budget: 9,
      kinds: ['rat', 'miner', 'bat', 'powder', 'fuseRat'],
    },
    { id: 'crossing-west', x: -11, z: 0, radius: 3.5, budget: 8, kinds: ['miner', 'crawler', 'dowser'] },
    {
      id: 'crossing-south',
      x: 8,
      z: 8.6,
      radius: 3.6,
      budget: 6,
      kinds: ['miner', 'powder', 'fuseRat'],
      champion: 'brakeman',
    },
    { id: 'crossing-cave', x: -17, z: 14.4, radius: 3, budget: 6, kinds: ['rat', 'bat', 'crawler'] },
  ],
  traders: [{ id: 'trader-crossing', x: 25.9, z: 3.2, turn: 0 }],
  chests: [
    { id: 'chest-crossing-east', x: 23.6, z: 15.2, turn: -70, rich: true },
    { id: 'chest-crossing-west', x: -21, z: 14, turn: 60 },
  ],
  keepsakes: [{ id: 'keep-doll', x: 18.8, z: 16.4 }],
  cracks: [{ id: 'crack-crossing', x: 16.2, z: 12.2, turn: across(4, 4) }],
};

/** The ceiling never settled after the collapse. The second seal lies under it. */
const fallenPlace: PlacePlan = {
  id: 'fallen-hall',
  depth: 6,
  x: 30,
  z: 66,
  mood: { sky: 0x707a90, ground: 0x43372e, light: 0.93, mist: 1.25 },
  water: 0.3,
  stone: 0xeaeae4,
  veins: 0.05,
  style: { lamps: 9.5, crystals: 12, goods: 13, rocks: 2.3, traces: 7 },
  stamps: [{ room: fallenHall, x: 4, z: -6 }],
  carve: [
    way(2.7, [34, -4], [15, -5]),
    // Up to the entrance
    way(1.95, [-14, -26], [-14, -14]),
    oval(-15, -11, 5.6, 4),
    way(2.2, [-13, -9], [-7, -6]),
    // Round cave of the seal
    way(1.9, [-4, -1], [-9, 3], [-12, 7]),
    oval(-15.5, 11.5, 9.5, 6.6),
    way(1.9, [-9, 14.2], [0, 14.6]),
    // The way south
    way(5.4, [6, -1], [8, 9]),
    oval(9, 12, 12, 6.6),
    pillar(10.5, 13.6, 1.7, 1.3),
    way(2.7, [5, 16], [4, 24]),
  ],
  rockfall: [
    [9, 12.6, 5.5],
    [-15.5, 11.5, 5.5],
  ],
  props: [
    { kind: 'signpost', x: 14.4, z: -8.2, turn: 6 },
    { kind: 'signpost', x: 3.8, z: 11, turn: -12 },
    { kind: 'crystals', x: -15.5, z: 6.2, turn: 30, scale: 1.3 },
    { kind: 'crystals', x: -23.4, z: 10.4, turn: 90, scale: 1.1 },
  ],
  lights: [
    { kind: 'crystal', x: -15.5, y: 1.3, z: 6.7, strength: 1.2, shadow: true },
    { kind: 'crystal', x: -22.9, y: 1.2, z: 10.6, strength: 1 },
  ],
  packs: [
    {
      id: 'fallen-floor',
      x: 4,
      z: -5,
      radius: 5,
      budget: 10,
      kinds: ['rat', 'miner', 'bat', 'guard', 'driller', 'dowser'],
    },
    { id: 'fallen-north', x: -15, z: -10.4, radius: 2.6, budget: 7, kinds: ['miner', 'powder', 'crawler'] },
    {
      id: 'fallen-south',
      x: 8,
      z: 11.4,
      radius: 4,
      budget: 7,
      kinds: ['miner', 'rat', 'lantern', 'crawler'],
      champion: 'hollowAnna',
    },
  ],
  traders: [{ id: 'trader-fallen', x: 29.5, z: -5.2, turn: 0 }],
  chests: [
    { id: 'chest-fallen-seal', x: -15.5, z: 7.9, rich: true, ambush: 'seal-fallen' },
    { id: 'chest-fallen-south', x: 18.8, z: 12.6, turn: -75 },
  ],
  keepsakes: [{ id: 'keep-ring', x: -18.8, z: -10.6 }],
  gates: [{ id: 'gate-adit', x: -14, z: -21, turn: 0, lever: [-10.9, -12.6, -35] }],
  ambushes: [
    {
      id: 'seal-fallen',
      x: -15.5,
      z: 11.5,
      radius: 4.6,
      bars: [
        [-7.6, 1.9, across(-5, 4)],
        [-4.6, 14.4, across(9, 0.4)],
      ],
      spawns: [
        [-20.4, 9.2],
        [-10.6, 9.4],
        [-20, 14.4],
        [-11, 14.2],
        [-15.5, 15.6],
      ],
      waves: [8, 9, 13],
      kinds: ['rat', 'miner', 'bat', 'guard', 'driller', 'crawler'],
      elite: true,
      seal: true,
    },
  ],
};

export const MIDDLE: readonly PlacePlan[] = [spikePlace, crossingPlace, fallenPlace];
