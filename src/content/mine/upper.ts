import { powderStore } from '../rooms/powderStore.ts';
import { railHub } from '../rooms/railHub.ts';
import { across, gateFrame, oval, type PlacePlan, pillar, way } from '../world/plan.ts';

/** Where the village walks in. Easy ground: room to learn, a fire to come back to. */
const oldAdit: PlacePlan = {
  id: 'old-adit',
  depth: 1,
  x: 30,
  z: 22,
  mood: { sky: 0x6f86b0, ground: 0x4a3a2c, light: 1.12, mist: 0.8 },
  water: 0.35,
  stone: 0xd0ccc4,
  veins: 0,
  style: { lamps: 8.5, crystals: 22, goods: 10, rocks: 3.2, traces: 9 },
  carve: [
    oval(-19, -8, 8, 6),
    way(2.5, [-14, -6], [-6, -5], [0, -2]),
    oval(4, -1, 14, 9),
    oval(12.5, 5, 10, 7.5),
    pillar(6.5, 0.5, 2.8, 1.7, 20),
    pillar(14, 7.5, 1.7, 1.3),
    // South-west cave, reached from two sides
    way(3.4, [-1, 4], [-6, 8], [-10, 10]),
    // East, along the rails
    way(2.7, [16, 3], [26, 2.4], [32, 1]),
    oval(-14, 11, 9, 5.5),
    way(1.9, [-21, -4], [-21, 3], [-18, 9]),
    // Behind loose stones
    way(1.7, [11, -6], [15, -10]),
    oval(18.5, -12.5, 5.2, 3.6),
    // The old collapse the player came through
    way(2, [-19, -12], [-20, -16]),
  ],
  props: [
    { kind: 'rockB', x: -19.8, z: -14.4, turn: 30, scale: 1.5 },
    { kind: 'rockA', x: -18.6, z: -13.7, turn: 190, scale: 1.35 },
    { kind: 'rockC', x: -20.9, z: -13.6, turn: 80, scale: 1.3 },
    { kind: 'beam', x: -19.5, y: 1.2, z: -13.4, tilt: [6, 14, 24], stretch: [1, 1, 1] },
    { kind: 'post', x: -21.7, z: -12.6 },
    { kind: 'post', x: -17.2, z: -12.7 },
    { kind: 'signpost', x: -13.6, z: -8.2, turn: -10 },
    { kind: 'signpost', x: 19.6, z: -0.2, turn: 8 },
    { kind: 'crate', x: -23.4, z: -10.6, turn: 14 },
    { kind: 'barrel', x: -22.4, z: -11.5, turn: 50, scale: 0.94 },
    { kind: 'sack', x: -24.3, z: -9.4, turn: 95 },
    { kind: 'cot', x: -15.2, z: -11.3, turn: -22 },
    ...gateFrame(-14, 16.4),
  ],
  lights: [
    { kind: 'lantern', x: -17.2, y: 2.3, z: -12.3, strength: 0.9, shadow: true },
    { kind: 'lantern', x: -16.05, y: 2.35, z: 16.75, strength: 0.8, shadow: true },
  ],
  camps: [{ id: 'camp-adit', x: -19.4, z: -8.2 }],
  packs: [
    { id: 'adit-rats', x: 2.5, z: -3, radius: 3, budget: 3, kinds: ['rat'] },
    { id: 'adit-miners', x: 14, z: 3, radius: 3.5, budget: 4, kinds: ['miner'] },
    { id: 'adit-south', x: -13, z: 11.5, radius: 3.5, budget: 5, kinds: ['rat', 'miner'] },
  ],
  chests: [
    {
      id: 'chest-adit-south',
      x: -20.6,
      z: 11.6,
      turn: 70,
      gift: { slot: 'weapon', rarity: 'uncommon' },
    },
    { id: 'chest-adit-secret', x: 20.6, z: -13.3, turn: -25, rich: true },
  ],
  keepsakes: [{ id: 'keep-lamp', x: 17.8, z: 9 }],
  cracks: [{ id: 'crack-adit', x: 13, z: -8, turn: across(4, -4) }],
};

/** The old heart of the transport. Everything met here before it went up or down. */
const railHubPlace: PlacePlan = {
  id: 'rail-hub',
  depth: 2,
  x: 90,
  z: 22,
  mood: { sky: 0x6b7a9c, ground: 0x4c3826, light: 1, mist: 1 },
  water: 0.4,
  stone: 0xcab292,
  veins: 0,
  style: { lamps: 8.5, crystals: 17, goods: 8.5, rocks: 3.2, traces: 10 },
  stamps: [{ room: railHub, x: -5, z: -6, open: true }],
  carve: [
    way(2.7, [-34, 1], [-24, -1], [-17, -5.5]),
    way(2.8, [7, -5.5], [14, -4]),
    // Loading yard
    oval(19, -3, 8.5, 7.5),
    pillar(20.5, -3.5, 1.6, 1.3),
    // Lower cave
    way(5.4, [-6, -2], [-6, 8]),
    oval(-3, 11.5, 17.5, 7.4),
    pillar(-9, 12, 2.2, 1.6, -15),
    pillar(4, 13.5, 1.9, 1.4),
    way(3, [19, 3], [16, 8], [10, 12]),
  ],
  props: [
    { kind: 'signpost', x: 9.4, z: -7.2, turn: 6 },
    { kind: 'signpost', x: -0.8, z: 16.2, turn: -14 },
    { kind: 'mineCart', x: 17.3, z: -0.7, turn: -62 },
  ],
  // The old line runs from the entrance to the loading yard.
  tracks: [
    {
      points: [
        [-46.5, 5.6],
        [-40, 2.6],
        [-34, 1],
        [-24, -1],
        [-20, -4.4],
        [-16, -5.7],
        [-11.5, -6.6],
        [-7, -8.3],
        [-2.5, -8.7],
        [1.5, -7.4],
        [5, -5.8],
        [10, -5.4],
        [15, -3.6],
        [17.8, 0.3],
      ],
    },
  ],
  packs: [
    { id: 'hub-floor', x: -5, z: -5, radius: 4.5, budget: 6, kinds: ['rat', 'miner', 'fuseRat'] },
    { id: 'hub-yard', x: 19, z: -1, radius: 4, budget: 6, kinds: ['miner', 'bat', 'crawler'] },
    {
      id: 'hub-south',
      x: -4,
      z: 13,
      radius: 4.5,
      budget: 5,
      kinds: ['rat', 'fuseRat'],
      champion: 'grettle',
    },
  ],
  traders: [{ id: 'trader-hub', x: 13.8, z: 7.4, turn: -8 }],
  chests: [
    { id: 'chest-hub-yard', x: 24.6, z: -7.4, turn: -40 },
    { id: 'chest-hub-south', x: -16.6, z: 12.4, turn: 65 },
  ],
  keepsakes: [{ id: 'keep-whistle', x: 9.6, z: 15 }],
};

/** Black powder in every corner. The first of the three seals is kept here. */
const powderPlace: PlacePlan = {
  id: 'powder-store',
  depth: 3,
  x: 150,
  z: 22,
  mood: { sky: 0x6f7690, ground: 0x563c24, light: 0.98, mist: 1 },
  water: 0.15,
  stone: 0xd2ab74,
  veins: 0,
  style: { lamps: 8.5, crystals: 16, goods: 7, rocks: 3.4, traces: 10 },
  stamps: [{ room: powderStore, x: 1, z: -7 }],
  carve: [
    way(2.7, [-34, -4], [-20, -5], [-10, -6]),
    // Quiet cave with a fire
    way(2.6, [-7, -3], [-12, 4], [-14, 8]),
    oval(-15, 10, 9, 6),
    // The way south
    way(2.7, [-8, 12], [-1, 13], [4, 17], [4, 24]),
    way(3.4, [1, -3], [0, 12]),
    // Round cave of the seal
    way(1.9, [8, -3], [13, 1], [16, 5]),
    oval(17.5, 11.5, 9.5, 6.8),
    way(1.9, [2, 14], [9, 13.4]),
    // A forgotten corner
    way(1.7, [11, -8], [16, -10.5]),
    oval(20.5, -11.5, 5, 3.6),
  ],
  props: [
    { kind: 'signpost', x: -10.8, z: -8.7, turn: 10 },
    { kind: 'signpost', x: -5.8, z: 9.8, turn: -6 },
    { kind: 'stool', x: -16.8, z: 10.9, turn: 20 },
    { kind: 'stool', x: -12.6, z: 11.6, turn: 120 },
    { kind: 'cot', x: -19.4, z: 7.6, turn: 28 },
    { kind: 'crystals', x: 17.5, z: 6, turn: 30, scale: 1.25 },
    { kind: 'crystals', x: 25, z: 10.4, turn: 250, scale: 1.1 },
  ],
  lights: [
    { kind: 'crystal', x: 17.5, y: 1.3, z: 6.5, strength: 1.2, shadow: true },
    { kind: 'crystal', x: 24.5, y: 1.2, z: 10.6, strength: 1 },
  ],
  kegs: [
    [12.6, 14.6],
    [22.4, 14],
    [19.4, 15.8],
    [-9, 11.6],
  ],
  camps: [{ id: 'camp-powder', x: -14.8, z: 9.4 }],
  packs: [
    {
      id: 'powder-floor',
      x: 0.5,
      z: -5.5,
      radius: 4.5,
      budget: 8,
      kinds: ['miner', 'powder', 'crawler', 'fuseRat'],
    },
    {
      id: 'powder-south',
      x: 0.6,
      z: 13.2,
      radius: 2.4,
      budget: 4.5,
      kinds: ['miner', 'fuseRat', 'rat'],
      champion: 'oldFuse',
    },
  ],
  traders: [{ id: 'trader-powder', x: -18.2, z: -6.5, turn: 4 }],
  chests: [
    { id: 'chest-powder-seal', x: 17.5, z: 7.6, rich: true, ambush: 'seal-powder' },
    { id: 'chest-powder-corner', x: 22.8, z: -12.4, turn: -30 },
  ],
  keepsakes: [{ id: 'keep-pipe', x: 18.6, z: -10 }],
  cracks: [{ id: 'crack-powder', x: 14.2, z: -9.6, turn: across(5, -2.5) }],
  ambushes: [
    {
      id: 'seal-powder',
      x: 17.5,
      z: 11.5,
      radius: 4.6,
      bars: [
        [12, 0.3, across(5, 4)],
        [6.4, 13.6, across(7, -0.6)],
      ],
      spawns: [
        [12.4, 9.4],
        [22.6, 9.2],
        [13, 14.4],
        [22, 14.6],
        [17.5, 15.6],
      ],
      waves: [6, 7, 10],
      kinds: ['rat', 'miner', 'bat', 'powder', 'crawler'],
      elite: true,
      seal: true,
    },
  ],
};

export const UPPER: readonly PlacePlan[] = [oldAdit, railHubPlace, powderPlace];
