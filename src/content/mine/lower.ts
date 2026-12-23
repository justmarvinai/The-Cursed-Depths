import { deepShaft } from '../rooms/deepShaft.ts';
import { across, box, gateFrame, oval, type PlacePlan, pillar, way } from '../world/plan.ts';
import { foremanHall } from './foremanHall.ts';

/** The pumps stopped long ago. Here the miners slept, ate and waited for the end of the shift. */
const sumpPlace: PlacePlan = {
  id: 'drowned-quarters',
  depth: 7,
  x: 30,
  z: 110,
  mood: { sky: 0x5c86a0, ground: 0x2e4044, light: 1, mist: 1.7 },
  water: 1,
  stone: 0xa2cab4,
  veins: 0.05,
  style: { lamps: 10, crystals: 12, goods: 11, rocks: 2.8, traces: 7 },
  carve: [
    way(2.7, [4, -24], [4, -13], [2, -6]),
    // A dry ledge with a fire
    way(2, [5, -13], [12, -13]),
    oval(16, -13, 6.4, 4.2),
    // The flooded cave
    oval(-3, -1, 16, 8),
    oval(-10, 7, 10.5, 7.5),
    pillar(-6, 1.5, 2.6, 1.8, 25),
    pillar(-14, 5, 1.6, 1.3),
    pillar(5, -1.6, 1.7, 1.3),
    // Quarters: cut square and straight
    way(1.9, [4, 5], [9, 9]),
    box(14, 11, 6.5, 4.2, 0),
    box(23, 11.6, 3.6, 3.2, 0),
    way(1.7, [19, 11.4], [21, 11.4]),
    // Behind loose stones
    way(1.7, [-18, 0], [-22, -5]),
    oval(-23, -8.5, 4.2, 3.6),
    way(2.7, [12, 0], [22, 1], [34, 0]),
  ],
  props: [
    { kind: 'signpost', x: 6.9, z: -9.8, turn: 8 },
    { kind: 'signpost', x: 14.6, z: -2.4, turn: -6 },
    { kind: 'cot', x: 9.2, z: 8.2, turn: 90 },
    { kind: 'cot', x: 11.2, z: 8.2, turn: 90 },
    { kind: 'cot', x: 13.2, z: 8.2, turn: 90 },
    { kind: 'cot', x: 18.6, z: 8.2, turn: 90 },
    { kind: 'table', x: 13.6, z: 12, turn: 4 },
    { kind: 'stool', x: 12.2, z: 12.2, turn: 0 },
    { kind: 'stool', x: 13.9, z: 13.2, turn: 0 },
    { kind: 'stool', x: 15.2, z: 11.7, turn: 30 },
    { kind: 'crate', x: 24.8, z: 9.2, turn: 3 },
    { kind: 'barrel', x: 23.6, z: 9.1, turn: 40 },
    { kind: 'barrel', x: 25.7, z: 10.4, turn: 90, scale: 0.9 },
    { kind: 'sack', x: 22.3, z: 9.2, turn: 20 },
    { kind: 'table', x: 18.6, z: -15.6, turn: -14 },
    { kind: 'stool', x: 17.4, z: -14.8, turn: 0 },
  ],
  lights: [
    { kind: 'lantern', x: 15.6, y: 2.2, z: 7.6, strength: 1, shadow: true },
    { kind: 'lantern', x: 23.2, y: 2.2, z: 9, strength: 0.9, shadow: true },
  ],
  camps: [{ id: 'camp-sump', x: 16, z: -12.8 }],
  packs: [
    {
      id: 'sump-north',
      x: 0,
      z: -4,
      radius: 4,
      budget: 10,
      kinds: ['rat', 'miner', 'lantern', 'dowser', 'crawler'],
    },
    {
      id: 'sump-west',
      x: -11,
      z: 8.6,
      radius: 4,
      budget: 7,
      kinds: ['miner', 'bat', 'rat', 'powder'],
      champion: 'wardenKrail',
    },
    { id: 'sump-quarters', x: 15.4, z: 10.6, radius: 2.6, budget: 9, kinds: ['miner', 'guard', 'driller'] },
    { id: 'sump-east', x: 13, z: 0.5, radius: 2, budget: 6, kinds: ['bat', 'fuseRat', 'miner', 'crawler'] },
  ],
  chests: [
    { id: 'chest-sump-west', x: -18, z: 9.4, turn: 55 },
    { id: 'chest-sump-quarters', x: 25.2, z: 13, turn: -90 },
    { id: 'chest-sump-secret', x: -24.4, z: -9.6, turn: 35, rich: true },
  ],
  keepsakes: [{ id: 'keep-letter', x: 17.4, z: 13.6 }],
  cracks: [{ id: 'crack-sump', x: -20.4, z: -3, turn: across(-4, -5) }],
};

/** The oldest shaft. The third seal waits on the other side of the track. */
const shaftPlace: PlacePlan = {
  id: 'deep-shaft',
  depth: 8,
  x: 90,
  z: 110,
  mood: { sky: 0x5f6b90, ground: 0x43302a, light: 0.92, mist: 1.15 },
  water: 0.3,
  stone: 0xacb6d0,
  veins: 0.15,
  style: { lamps: 9.5, crystals: 10, goods: 12, rocks: 2.8, traces: 6 },
  stamps: [{ room: deepShaft, x: 5, z: -5 }],
  carve: [
    // Up to the crossing
    way(1.95, [6, -24], [6, -11]),
    oval(9.2, -15.6, 3.4, 2.6),
    // West cave
    way(2.7, [-34, 0], [-26, -1]),
    oval(-21, -5, 7.8, 7.2),
    pillar(-21.5, -5.6, 1.8, 1.4, 10),
    way(2.4, [-15, -7], [-5, -7]),
    // Round cave of the seal
    way(1.9, [4, -1], [2, 8]),
    oval(-1, 13.5, 11, 5.6),
    way(1.9, [-19, 1], [-15, 6.5], [-9, 12]),
    // East cave
    way(2.6, [15, -7], [20, -10]),
    oval(22.4, -11.4, 6.6, 5.8),
    way(2.7, [25, -7], [27, 0], [34, 5]),
  ],
  props: [
    { kind: 'signpost', x: -12.6, z: -8.6, turn: 8 },
    { kind: 'signpost', x: 17.6, z: -12.4, turn: -4 },
    { kind: 'crystals', x: -1, z: 9, turn: 30, scale: 1.3 },
    { kind: 'crystals', x: -9.4, z: 14.6, turn: 90, scale: 1.05 },
    { kind: 'crystals', x: 7.6, z: 14.2, turn: 250, scale: 1.1 },
  ],
  lights: [
    { kind: 'crystal', x: -1, y: 1.3, z: 9.5, strength: 1.2, shadow: true },
    { kind: 'crystal', x: -8.9, y: 1.2, z: 14.6, strength: 0.9 },
    { kind: 'crystal', x: 7.1, y: 1.2, z: 14.2, strength: 1 },
  ],
  packs: [
    {
      id: 'shaft-floor',
      x: 5,
      z: -6,
      radius: 4.5,
      budget: 11,
      kinds: ['rat', 'miner', 'fuseRat', 'powder', 'guard', 'driller', 'dowser'],
    },
    {
      id: 'shaft-west',
      x: -21,
      z: -8.4,
      radius: 3.6,
      budget: 7.5,
      kinds: ['miner', 'bat', 'guard', 'lantern'],
      champion: 'ashwing',
    },
    {
      id: 'shaft-east',
      x: 22.6,
      z: -11,
      radius: 3.6,
      budget: 10,
      kinds: ['crawler', 'miner', 'powder', 'lantern', 'driller'],
    },
  ],
  traders: [{ id: 'trader-shaft', x: 29.4, z: 3.4, turn: 6 }],
  chests: [
    { id: 'chest-shaft-seal', x: -1, z: 10.7, rich: true, ambush: 'seal-shaft' },
    { id: 'chest-shaft-west', x: -26.6, z: -7.6, turn: 60 },
    { id: 'chest-shaft-east', x: 26.8, z: -13.6, turn: -50 },
  ],
  keepsakes: [{ id: 'keep-pick', x: -24.6, z: -0.2 }],
  gates: [{ id: 'gate-crossing', x: 6, z: -20, turn: 0, lever: [10.8, -16.6, -30] }],
  ambushes: [
    {
      id: 'seal-shaft',
      x: -1,
      z: 13.8,
      radius: 4.4,
      bars: [
        [2.6, 5.4, across(-2, 9)],
        [-14.4, 7.1, across(6, 5.5)],
      ],
      spawns: [
        [-7.6, 12],
        [5.6, 12],
        [-6, 15.8],
        [4.4, 15.8],
        [-1, 16.6],
      ],
      waves: [10, 11, 16],
      kinds: ['rat', 'miner', 'bat', 'powder', 'guard', 'lantern', 'crawler', 'driller', 'dowser'],
      elite: true,
      seal: true,
    },
  ],
};

/** Where the miners found it. The vein still grows. */
const crystalPlace: PlacePlan = {
  id: 'crystal-vein',
  depth: 9,
  x: 150,
  z: 110,
  mood: { sky: 0x8a5c9c, ground: 0x4a2438, light: 1.02, mist: 1.4 },
  water: 0.45,
  stone: 0xc4aae2,
  veins: 0.62,
  style: { lamps: 15, crystals: 5.2, goods: 20, rocks: 2.8, traces: 6 },
  carve: [
    way(2.7, [-34, 5], [-24, 6]),
    oval(-21, 8, 6.4, 4.8),
    way(3.2, [-16, 7], [-11, 4]),
    oval(-2, 2, 14.5, 10.5),
    oval(8, 7, 11, 8),
    pillar(-4.5, 0, 2.6, 2, 30),
    pillar(6, 4.5, 2.2, 1.7, -15),
    pillar(-1, 8.5, 1.6, 1.3),
    // From the spike gallery
    way(1.75, [8, -24], [8, -14], [4, -6]),
    // A pocket full of crystals
    way(1.8, [-6, 11], [-9, 14]),
    oval(-12.5, 15.6, 5, 3.2),
    // The last gate, and the hall in front of the Foreman's stairs
    way(2, [18, 5], [20, 0], [20, -9]),
    oval(20, -13, 6.6, 5),
  ],
  props: [
    { kind: 'signpost', x: -16.8, z: 4.8, turn: 6 },
    ...gateFrame(20, -4.4),
    { kind: 'crystals', x: 16.4, z: -1.4, turn: 90, scale: 1.2 },
    { kind: 'crystals', x: 24, z: 1, turn: 250, scale: 1.1 },
  ],
  lights: [
    { kind: 'crystal', x: 16.8, y: 1.2, z: -1.2, strength: 1.1, shadow: true },
    { kind: 'crystal', x: 23.4, y: 1.2, z: 1.2, strength: 1 },
    { kind: 'lantern', x: 17.95, y: 2.35, z: -4.05, strength: 1, shadow: true },
    { kind: 'lantern', x: 22.05, y: 2.35, z: -4.05, strength: 1 },
  ],
  camps: [{ id: 'camp-crystal', x: -21, z: 8 }],
  packs: [
    {
      id: 'crystal-west',
      x: -7,
      z: -3.4,
      radius: 3.6,
      budget: 12,
      kinds: ['rat', 'miner', 'bat', 'guard', 'crawler', 'dowser'],
    },
    {
      id: 'crystal-heart',
      x: 1,
      z: 3.6,
      radius: 3.6,
      budget: 15,
      kinds: ['miner', 'guard', 'lantern', 'driller', 'dowser'],
      elite: true,
    },
    {
      id: 'crystal-east',
      x: 12,
      z: 8,
      radius: 4,
      budget: 9,
      kinds: ['fuseRat', 'bat', 'powder', 'lantern', 'crawler'],
      champion: 'jost',
    },
  ],
  chests: [
    { id: 'chest-crystal-pocket', x: -15.2, z: 15.2, turn: 60, rich: true },
    { id: 'chest-crystal-east', x: 16.6, z: 11.4, turn: -65 },
    { id: 'chest-foreman-door', x: 16.4, z: -15.4, turn: 40 },
  ],
  keepsakes: [{ id: 'keep-hammer', x: -10.6, z: 16.4 }],
  gates: [
    { id: 'gate-foreman', x: 20, z: -4.6, turn: 0, seals: ['seal-powder', 'seal-fallen', 'seal-shaft'] },
  ],
};

export const LOWER: readonly PlacePlan[] = [sumpPlace, shaftPlace, crystalPlace, foremanHall];
