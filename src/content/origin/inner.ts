import { across, box, bridge, oval, type PlacePlan, way } from '../world/plan.ts';
import { columns } from './outer.ts';

/** They ran out of coffins long before they ran out of dead. */
const ossuary: PlacePlan = {
  id: 'ossuary',
  depth: 6,
  x: 90,
  z: 22,
  mood: { sky: 0xb0a490, ground: 0x3c3436, light: 0.58, mist: 0.9 },
  water: 0.05,
  stone: 0xd0c8b8,
  veins: 0.4,
  style: {
    lamps: 12,
    crystals: 14,
    goods: 40,
    rocks: 4,
    traces: 3.4,
    coffins: 13,
    skulls: 3.2,
    mourners: 24,
  },
  carve: [
    box(-27, 2, 8, 2.7),
    way(1.95, [-20, 2], [-12, 2]),
    box(0, 0, 13, 9),
    // Down to the names, through a gate
    box(4, 23, 2.7, 6),
    way(1.95, [4, 18], [4, 8]),
    box(7.8, 12.2, 2.8, 1.5),
    way(1.95, [12, -4], [22, -4]),
    box(27, -4, 8, 2.7),
    way(1.95, [-6, -8], [-6, -13]),
    box(-8, -16, 9, 3.8),
    way(2.1, [-22, 4], [-21, 9]),
    box(-20, 12.6, 7, 4.2),
    // Behind loose stones
    way(1.7, [24, -6], [24.6, -11]),
    oval(24.6, -14.6, 4.6, 4),
    ...columns([-7, 7], [-3.8, 4.4], 1.05),
  ],
  candles: [
    [-11.8, -7.8],
    [11.8, 7.8],
    [-25.6, 15.4],
    [-15.6, -18.4],
  ],
  rifts: [
    [0, -5.6, 90],
    [-24, 2, 90],
    [9.8, 0.4, 0],
  ],
  wells: [
    [0, 5],
    [-19.4, 12.6],
  ],
  glooms: [
    {
      points: [
        [-13, -16],
        [-3, -16],
      ],
      radius: 4,
    },
  ],
  props: [
    { kind: 'signpost', x: -10.8, z: 5.4, turn: -8 },
    { kind: 'tombSarcophagus', x: -17.6, z: 15.4, turn: 90 },
    { kind: 'tombMourner', x: 2.8, z: -8.2, turn: 0 },
    { kind: 'tombMourner', x: -10, z: -8.2, turn: 10 },
  ],
  packs: [
    {
      id: 'bones-west',
      x: -20.6,
      z: 12.2,
      radius: 2.6,
      budget: 8,
      kinds: ['graveHand', 'graveSinger', 'delver'],
    },
    {
      id: 'bones-hall',
      x: 3,
      z: -0.6,
      radius: 3.2,
      budget: 9,
      kinds: ['tombGuardian', 'graveSinger', 'graveHand'],
      elite: true,
    },
    {
      id: 'bones-nook',
      x: -10,
      z: -16,
      radius: 2.6,
      budget: 6,
      kinds: ['graveHand'],
      champion: 'doorkeeper',
    },
  ],
  chests: [
    { id: 'chest-bones-seal', x: -0.4, z: -7.8, turn: 0, rich: true, ambush: 'seal-bones' },
    { id: 'chest-bones-nook', x: -0.6, z: -18, turn: -45 },
    { id: 'chest-bones-secret', x: 26.6, z: -16.4, turn: -40, rich: true },
  ],
  keepsakes: [{ id: 'keep-tally', x: -25.4, z: 10 }],
  gates: [{ id: 'gate-bones', x: 4, z: 15.8, turn: 0, lever: [9.6, 11.9, -70] }],
  cracks: [{ id: 'crack-bones', x: 24.3, z: -8.6, turn: across(0.6, -5) }],
  ambushes: [
    {
      id: 'seal-bones',
      x: 0,
      z: 0.6,
      radius: 4.2,
      bars: [
        [-15.4, 2, 90],
        [4, 10.1, 0],
        [15.4, -4, 90],
        [-6, -10.6, 0],
      ],
      spawns: [
        [-10, -4.6],
        [10.4, -5.4],
        [-10, 6],
        [10, 5.4],
        [0, -4],
      ],
      waves: [11, 12, 15],
      kinds: ['graveHand', 'tombGuardian', 'graveSinger', 'delver', 'shardCaster'],
      elite: true,
      seal: true,
    },
  ],
};

/** It remembers where it has been. Four rooms, four times the same dream. */
const echoes: PlacePlan = {
  id: 'house-of-echoes',
  depth: 7,
  x: 150,
  z: 22,
  mood: { sky: 0xa88cc4, ground: 0x3a2848, light: 0.6, mist: 1 },
  water: 0.2,
  stone: 0xbcb4c4,
  veins: 0.8,
  style: { lamps: 14, crystals: 6.4, goods: 40, rocks: 5, traces: 8, coffins: 30, skulls: 18 },
  carve: [
    box(-21.5, -4, 13.5, 2.7),
    box(0, 0, 9.5, 7.6),
    box(21.5, 2, 13.5, 2.7),
    // The mine
    way(2.1, [-15, -6], [-15, -11]),
    box(-16.8, -14.2, 8, 4.8),
    // A fire
    way(2.1, [0.6, -7], [0.6, -11]),
    box(0.6, -15, 6, 4.2),
    // The ice
    way(2.1, [16, 0], [16, -9]),
    box(18, -13.6, 7.8, 5),
    // The fire below
    way(2.1, [17, 4], [17, 10]),
    box(18.4, 13.6, 7.4, 4.8),
    // The garden
    way(2.1, [-8, 5], [-12, 9]),
    box(-15.6, 12.4, 8.8, 5.6),
    way(2.1, [2, 7], [2, 11]),
    box(2.4, 14.6, 5.6, 4),
  ],
  ice: [oval(19, -14, 5.6, 3.4)],
  candles: [
    [-8.4, -6.4],
    [8.4, 6.4],
    [-23.4, -10.8],
    [24.6, -10],
    [-23, 16.4],
  ],
  wells: [
    [0, 0.6],
    [21, 14.4],
  ],
  rifts: [
    [-21, -4, 0],
    [24, 2, 0],
  ],
  glooms: [
    {
      points: [
        [-6, 1],
        [6, 1],
      ],
      radius: 4.4,
    },
  ],
  props: [
    // Timber, a cart and good coal. None of it has ever seen the mine.
    { kind: 'post', x: -20.6, z: -18.4 },
    { kind: 'post', x: -13, z: -18.4 },
    { kind: 'mineCart', x: -20.6, z: -13, turn: 24 },
    { kind: 'crate', x: -10.4, z: -17.6, turn: 12 },
    { kind: 'barrel', x: -9.8, z: -16.2 },
    { kind: 'frostSpiresA', x: 11.8, z: -17.4, turn: 20 },
    { kind: 'frostTombA', x: 17.4, z: -17.6, turn: 0 },
    { kind: 'frostSpiresB', x: 20.8, z: -17.7, turn: 80 },
    { kind: 'lavaColumnsA', x: 24.8, z: 17, turn: 40 },
    { kind: 'lavaBrazier', x: 12.4, z: 10, turn: 0 },
    { kind: 'lavaStatue', x: 22.6, z: 9.8, turn: -10 },
    { kind: 'jungleStatue', x: -18.6, z: 7.9, turn: 6 },
    { kind: 'jungleCapA', x: -23.2, z: 8, turn: 40 },
    { kind: 'jungleBloom', x: -8.2, z: 16.8, turn: -30 },
    { kind: 'jungleFernA', x: -22, z: 17, turn: 20 },
    { kind: 'jungleFernB', x: -19.4, z: 17.2, turn: 200 },
    { kind: 'jungleFernA', x: -10, z: 17.4, turn: 90 },
    { kind: 'jungleFernB', x: -24, z: 12.4, turn: 90 },
    { kind: 'signpost', x: -6.8, z: -6.4, turn: 6 },
  ],
  lights: [
    { kind: 'fire', x: 12.4, y: 1.5, z: 10, strength: 0.9 },
    { kind: 'bloom', x: -8.2, y: 1, z: 16.6, strength: 0.8 },
    { kind: 'ice', x: 19, y: 0.9, z: -16.6, strength: 0.9 },
  ],
  camps: [{ id: 'camp-echoes', x: 3.6, z: -15.2 }],
  packs: [
    {
      id: 'echoes-mine',
      x: -16.4,
      z: -14,
      radius: 2.8,
      budget: 9,
      kinds: ['miner', 'guard', 'lantern'],
    },
    { id: 'echoes-frost', x: 18, z: -13.4, radius: 2.8, budget: 9, kinds: ['frozenMiner', 'iceHunter'] },
    { id: 'echoes-fire', x: 18.4, z: 13.8, radius: 2.8, budget: 9, kinds: ['ashHound', 'fireDemon'] },
    { id: 'echoes-green', x: -16, z: 12.6, radius: 2.8, budget: 9, kinds: ['rootwalker', 'bladeMantis'] },
    {
      id: 'echoes-nook',
      x: 2.4,
      z: 14.8,
      radius: 2.2,
      budget: 6,
      kinds: ['graveHand', 'delver'],
      champion: 'firstVoice',
    },
  ],
  traders: [{ id: 'trader-echoes', x: -2.6, z: -14.4, turn: 8 }],
  chests: [
    { id: 'chest-echoes-mine', x: -23.2, z: -17.4, turn: 45 },
    { id: 'chest-echoes-green', x: -12.4, z: 16.6, turn: 180 },
  ],
  keepsakes: [{ id: 'keep-tune', x: 24.2, z: -17 }],
};

/** A church for something that did not want to be prayed to. Half of the floor has left. */
const nave: PlacePlan = {
  id: 'bottomless-nave',
  depth: 8,
  x: 210,
  z: 22,
  mood: { sky: 0x8c84c8, ground: 0x281e44, light: 0.58, mist: 0.8 },
  water: 0.05,
  stone: 0xbeb8c6,
  veins: 0.6,
  style: { lamps: 11, crystals: 10, goods: 40, rocks: 5, traces: 9, coffins: 16, skulls: 9, mourners: 14 },
  carve: [
    box(-26, 2, 9, 2.7),
    box(0, -1, 18, 13),
    box(0, 19, 2.7, 9),
    // Where the altar stood
    box(0, -15.4, 6.4, 3.6),
    way(2.1, [-14, 11], [-14, 15]),
    box(-15, 17.4, 6.6, 3.2),
    way(2.1, [17, 2], [22, 2]),
    box(24.4, 0, 3.4, 8),
    // Behind loose stones
    way(1.7, [2, 17], [8, 17.6]),
    oval(12, 17.6, 4.6, 3.2),
  ],
  chasm: [
    box(-8.2, -5.2, 6.2, 5.2),
    box(8.2, -5.2, 6.2, 5.2),
    box(-8.2, 6.3, 6.2, 2.2),
    box(8.2, 6.3, 6.2, 2.2),
    // What is left of the floor on the left side
    { kind: 'pillar', x: -7.4, z: -5.4, w: 2.4, d: 2.1 },
    bridge(1, [-7.4, -5.4], [-4.6, -4.4], [0, -4.6]),
    bridge(0.95, [-7.4, -5.4], [-10.2, -7.6], [-11.4, -12]),
  ],
  candles: [
    [-16.6, -12.6],
    [16.6, -12.6],
    [-5, -17.4],
    [16.6, 10.6],
    [26, -6.6],
  ],
  wells: [
    [0, 2],
    [-16.2, -4],
  ],
  rifts: [
    [0, -7.4, 0],
    [16.2, 7, 0],
    [-9, 10.4, 90],
  ],
  glooms: [
    {
      points: [
        [-15, -12],
        [15, -12],
        [16, 9],
      ],
      radius: 4.6,
    },
  ],
  props: [
    { kind: 'signpost', x: 3, z: 10.9, turn: 8 },
    { kind: 'tombFloatA', x: 9, y: 1.2, z: -4.6, turn: 60 },
    { kind: 'tombFloatA', x: 5.4, y: 2.2, z: -8.4, turn: 160, scale: 0.8 },
    { kind: 'tombFloatB', x: 11.8, y: 1.8, z: -7.6, turn: 20 },
    { kind: 'tombFloatA', x: -11.4, y: 1.7, z: -7.8, turn: 250, scale: 0.7 },
    { kind: 'tombFloatA', x: 9.4, y: 1.4, z: 6.4, turn: 330, scale: 0.75 },
    { kind: 'tombMourner', x: -4.8, z: -13.4, turn: 24 },
    { kind: 'tombMourner', x: 4.8, z: -13.4, turn: -24 },
  ],
  camps: [{ id: 'camp-nave', x: -16.4, z: 17.6 }],
  packs: [
    {
      id: 'nave-north',
      x: 0,
      z: -12.6,
      radius: 2.6,
      budget: 10,
      kinds: ['tombGuardian', 'shade', 'shardCaster', 'graveSinger'],
    },
    {
      id: 'nave-east',
      x: 15.8,
      z: -1,
      radius: 1.6,
      budget: 9,
      kinds: ['shade', 'delver', 'fireDemon', 'bladeMantis'],
      elite: true,
    },
    {
      id: 'nave-south',
      x: 5.6,
      z: 10.3,
      radius: 1.6,
      budget: 9,
      kinds: ['delver', 'graveHand', 'iceHunter'],
    },
    { id: 'nave-nook', x: 24.4, z: 1, radius: 2.2, budget: 6, kinds: ['shade'], champion: 'nobody' },
  ],
  chests: [
    { id: 'chest-nave-apse', x: 0, z: -17.6, turn: 0, rich: true },
    { id: 'chest-nave-island', x: -7.6, z: -5.9, turn: 0 },
    { id: 'chest-nave-secret', x: 14.6, z: 18.4, turn: -70, rich: true },
  ],
  keepsakes: [{ id: 'keep-plumb', x: 26, z: 6.4 }],
  cracks: [{ id: 'crack-nave', x: 5.2, z: 17.3, turn: across(6, 0.6) }],
};

/** Nine of them, side by side, and all of them were dug before anybody was dead. */
const graves: PlacePlan = {
  id: 'nine-graves',
  depth: 9,
  x: 210,
  z: 66,
  mood: { sky: 0x98a0b8, ground: 0x342e44, light: 0.58, mist: 1.1 },
  water: 0.15,
  stone: 0xc2bec4,
  veins: 0.6,
  style: { lamps: 12, crystals: 12, goods: 30, rocks: 4.4, traces: 9, coffins: 18, skulls: 10, mourners: 11 },
  carve: [
    box(0, -23, 2.7, 6),
    way(1.95, [0, -18], [0, -10]),
    box(0, 0, 15, 11),
    way(1.95, [-14, 8], [-24, 8]),
    box(-29, 8, 6, 2.4),
    way(1.95, [14, -3], [19.4, -3]),
    box(23, -3, 4.6, 7),
    way(1.95, [4, 10], [4, 15]),
    box(4, 17.4, 10, 3.2),
  ],
  candles: [
    [-13.6, -3],
    [13.6, 4],
    [12.6, 19.2],
    [26, 2.6],
  ],
  wells: [
    [0, -4.8],
    [8.4, 17.4],
  ],
  rifts: [
    [-7.4, 1.6, 0],
    [7.4, 1.6, 0],
    [-27.4, 8, 0],
  ],
  glooms: [
    {
      points: [
        [-8, 0],
        [8, 0],
      ],
      radius: 5,
    },
  ],
  props: [
    ...[-12, -8.2, -4.6, 4.6, 8.2, 12].map((x) => ({
      kind: 'tombGrave' as const,
      x,
      z: -9.2,
      turn: (x * 7) % 9,
    })),
    ...[-7.6, -3.6, 9].map((x) => ({ kind: 'tombGrave' as const, x, z: 9, turn: (x * 5) % 8 })),
    // The tenth one is still open.
    { kind: 'tombGraveOpen', x: 23, z: -7.4, turn: 90 },
    { kind: 'shovel', x: 24.8, y: 0.03, z: -5.8, tilt: [-14, 50, 8] },
    { kind: 'signpost', x: -12.6, z: 5, turn: 8 },
  ],
  packs: [
    {
      id: 'graves-hall',
      x: 5.4,
      z: -2,
      radius: 3.2,
      budget: 11,
      kinds: ['delver', 'graveSinger', 'tombGuardian', 'graveHand'],
    },
    {
      id: 'graves-south',
      x: 3,
      z: 17.4,
      radius: 2.2,
      budget: 9,
      kinds: ['shade', 'shardCaster', 'graveHand'],
    },
    { id: 'graves-nook', x: 23, z: -2, radius: 2.4, budget: 6, kinds: ['graveHand'], champion: 'sexton' },
  ],
  chests: [
    { id: 'chest-graves-seal', x: 13.4, z: -6.6, turn: -70, rich: true, ambush: 'seal-graves' },
    { id: 'chest-graves-nook', x: 26.2, z: -8.4, turn: -45 },
  ],
  keepsakes: [{ id: 'keep-can', x: -4.4, z: 16.2 }],
  gates: [
    {
      id: 'gate-chamber',
      x: -21,
      z: 8,
      turn: 90,
      seals: ['seal-watch', 'seal-bones', 'seal-graves'],
    },
  ],
  ambushes: [
    {
      id: 'seal-graves',
      x: 0,
      z: 0.6,
      radius: 4.2,
      bars: [
        [0, -13.2, 0],
        [-17.2, 8, 90],
        [17, -3, 90],
        [4, 12.8, 0],
      ],
      spawns: [
        [-11, -5.6],
        [10, -5.6],
        [-11.4, 5],
        [11, 6.6],
        [0, -7],
      ],
      waves: [11, 12, 16],
      kinds: ['delver', 'shade', 'tombGuardian', 'graveSinger', 'shardCaster', 'graveHand'],
      elite: true,
      seal: true,
    },
  ],
};

export const INNER: readonly PlacePlan[] = [ossuary, echoes, nave, graves];
