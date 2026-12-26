import type { EnemyAttack, EnemyDef } from './enemyTypes.ts';
import type { ShockShape, ShotShape } from './frost.ts';

const DEG = Math.PI / 180;

/** Numbers of the second boss. What she is meant to teach: docs/CONTENT.md. Reasons: docs/BALANCE.md */

const attack = (a: Partial<EnemyAttack> & Pick<EnemyAttack, 'id' | 'kind' | 'windup'>): EnemyAttack => ({
  active: 0.14,
  recovery: 0.5,
  damage: 0,
  reach: 0,
  arc: 0,
  lunge: 0,
  trackUntil: 0.7,
  heavy: false,
  range: 3,
  ...a,
});

/** Out from behind the shield and back again. */
const thrust = attack({
  id: 'wardenThrust',
  kind: 'swing',
  windup: 0.52,
  active: 0.13,
  recovery: 0.55,
  damage: 0.65,
  reach: 3.5,
  arc: 34 * DEG,
  lunge: 1.9,
  trackUntil: 0.74,
  range: 4.6,
  element: 'frost',
  chill: 0.12,
});
/** Straight after the first one. Whoever stepped aside only once stands in its way. */
const thrustAgain = attack({
  ...thrust,
  id: 'wardenThrustAgain',
  windup: 0.42,
  lunge: 1.4,
  trackUntil: 0.82,
});
const sweep = attack({
  id: 'wardenSweep',
  kind: 'swing',
  windup: 0.58,
  active: 0.16,
  recovery: 0.6,
  damage: 0.75,
  reach: 3.4,
  arc: 220 * DEG,
  lunge: 0.8,
  trackUntil: 0.6,
  range: 3.4,
});
/** Everything she has. Then the spear sticks in the ice, and the shield is far away. */
const lunge = attack({
  id: 'wardenLunge',
  kind: 'swing',
  windup: 0.98,
  active: 0.16,
  recovery: 1.45,
  damage: 1.75,
  reach: 3.4,
  arc: 42 * DEG,
  lunge: 4.6,
  trackUntil: 0.82,
  heavy: true,
  range: 5.4,
  element: 'frost',
  chill: 0.3,
});
/** Whoever hammers against the shield gets it back. On ice that is a long way. */
const bash = attack({
  id: 'wardenBash',
  kind: 'swing',
  windup: 0.4,
  active: 0.14,
  recovery: 0.4,
  damage: 0.5,
  reach: 2.1,
  arc: 120 * DEG,
  lunge: 1.6,
  range: 2.5,
});
/** Spear forward, feet still: from one shore to the other. A pillar stops her, and that hurts. */
const lance = attack({
  id: 'wardenLance',
  kind: 'charge',
  windup: 0.95,
  active: 0.95,
  recovery: 0.7,
  damage: 1.6,
  trackUntil: 0.8,
  heavy: true,
  range: 16,
  element: 'frost',
  chill: 0.25,
});
/** She turns on the ice and comes back. */
const lanceAgain = attack({ ...lance, id: 'wardenLanceAgain', windup: 0.7, trackUntil: 0.82 });
/** Ice grows out of the ground where the player stands, again and again. */
const spikes = attack({
  id: 'wardenSpikes',
  kind: 'line',
  windup: 0.7,
  active: 1.5,
  recovery: 0.5,
  damage: 0.9,
  trackUntil: 1,
  range: 18,
  element: 'frost',
  chill: 0.25,
});
/** A sweep that throws splinters. The blade can stop them, and so can a pillar. */
const hail = attack({
  id: 'wardenHail',
  kind: 'hurl',
  windup: 0.62,
  active: 0.5,
  recovery: 0.45,
  damage: 0.55,
  trackUntil: 0.9,
  range: 18,
  element: 'frost',
  chill: 0.2,
});
/** Cold in one line that sweeps over the lake. Hide behind a pillar, dash through it, or run with it close to her. */
const beam = attack({
  id: 'wardenBeam',
  kind: 'beam',
  windup: 1.35,
  active: 3,
  recovery: 1.2,
  damage: 0.8,
  trackUntil: 0.55,
  heavy: true,
  range: 99,
  element: 'frost',
  chill: 0.5,
});
/** The storm carries everybody with it. Behind a pillar it is quiet. */
const gale = attack({
  id: 'wardenGale',
  kind: 'call',
  windup: 0.75,
  active: 0.5,
  recovery: 0.25,
  trackUntil: 1,
  range: 99,
});
/** One long step on the ice, out of reach or around the player. */
const skate = attack({
  id: 'wardenSkate',
  kind: 'hop',
  windup: 0.35,
  active: 0.4,
  recovery: 0.1,
  lunge: 5.4,
  trackUntil: 1,
  range: 6,
});
const leap = attack({
  id: 'wardenLeap',
  kind: 'pounce',
  windup: 0.72,
  active: 0.5,
  recovery: 0.55,
  damage: 1.45,
  reach: 2.1,
  arc: 360 * DEG,
  lunge: 11,
  trackUntil: 0.85,
  heavy: true,
  range: 14,
  element: 'frost',
  chill: 0.2,
});
/** She does not even touch the ground for long. */
const leapAgain = attack({ ...leap, id: 'wardenLeapAgain', windup: 0.7, active: 0.42, lunge: 9 });
/** Both hands on the spear, round and round over the ice. */
const dance = attack({
  id: 'wardenDance',
  kind: 'spin',
  windup: 0.72,
  active: 1.9,
  recovery: 1.1,
  damage: 0.6,
  reach: 3,
  arc: 360 * DEG,
  trackUntil: 1,
  range: 5.4,
});
const vow = attack({
  id: 'wardenVow',
  kind: 'roar',
  windup: 0.8,
  active: 1.1,
  recovery: 0.3,
  trackUntil: 1,
  range: 99,
});

export const WARDEN_MOVES = {
  thrust,
  thrustAgain,
  sweep,
  lunge,
  bash,
  lance,
  lanceAgain,
  spikes,
  hail,
  beam,
  gale,
  skate,
  leap,
  leapAgain,
  dance,
  vow,
} as const;

export const FROST_WARDEN: EnemyDef = {
  kind: 'frostWarden',
  role: 'boss',
  health: 3900,
  damage: 11.4,
  cost: 60,
  packSize: 1,
  most: 1,
  fromWave: Number.POSITIVE_INFINITY,
  weight: 0,
  gold: 0,
  cold: true,
  radius: 0.62,
  mass: 12,
  speed: 3.9,
  // Slower than a quick step around her.
  turnRate: 4.4,
  poise: 240,
  commitAt: 0.3,
  staggerTime: 1.5,
  spawnTime: 0,
  waitDistance: 2,
  cooldown: [0.2, 0.55],
  guard: { arc: 170 * DEG, broken: 2 },
  attacks: Object.values(WARDEN_MOVES),
};

/** Blows that follow each other without a pause. Those of the first phase always end with the long one. */
export const WARDEN_STRINGS: readonly (readonly (readonly EnemyAttack[])[])[] = [
  [
    [thrust, thrustAgain, lunge],
    [thrust, sweep, lunge],
    [sweep, thrust, lunge],
    [thrust, lunge],
  ],
  [
    [thrust, thrustAgain, sweep, lunge],
    [sweep, bash, lunge],
    [thrust, sweep, lance],
    [thrust, thrustAgain, lunge],
  ],
  [
    [thrust, thrustAgain, sweep],
    [sweep, thrust, leap],
    [thrust, thrustAgain, dance],
    [sweep, lunge],
    [thrust, sweep, leap],
  ],
];

type Range = readonly [number, number];
const NEVER: Range = [99, 99];

const ICICLE: ShotShape = { speed: 11.5, range: 20, half: 0.24 };
const LINE: ShockShape = { half: 0.5, length: 6, speed: 9.5 };

export const WARDEN = {
  phases: [0.68, 0.34],
  speed: [1, 1.1, 1.3],
  pace: [1, 1.06, 1.16],
  sprint: { from: 5, speed: 1.5 },
  intro: 3,
  outro: 2.4,
  spoils: 2.25,
  patience: 0.8,
  greedy: 0.6,
  crowded: { time: 0.7, reach: 2.6 },
  sore: { limit: 0.045, forgets: 0.011 },
  open: 1.35,
  spin: { speed: 4.6, turn: 0.42, steer: 3 },
  poise: { back: 9, rest: 12 },
  push: { reach: 10, speed: 15 },
  chill: 0.25,
  gold: 260,
  prize: 'wardens-vigil',
  /** Seconds between two uses of the same special move, for each phase. */
  again: {
    lance: [
      [6, 9],
      [8, 11],
      [5, 8],
    ],
    spikes: [
      [8, 12],
      [9, 13],
      [9, 13],
    ],
    hail: [
      [9, 13],
      [8, 12],
      [8, 12],
    ],
    beam: [NEVER, [13, 17], NEVER],
    gale: [NEVER, [14, 19], [16, 22]],
    skate: [
      [6, 9],
      [5, 8],
      [4, 7],
    ],
    leap: [NEVER, NEVER, [3.5, 6]],
    dance: [NEVER, NEVER, [8, 12]],
  } satisfies Record<string, readonly [Range, Range, Range]>,
  /** Her shield. Heavy blows open it for good or, when she has just been open, for a moment. */
  shield: {
    /** Seconds, for a blow with this much weight. A hammer keeps it open longer. */
    aside: 1.1,
    weight: 40,
    longest: 2.4,
    /** Blows it catches before it hits back, and seconds until they are forgotten. */
    patience: 3,
    forgets: 3,
    /** How hard it pushes. */
    push: 12,
    /** Extra damage once it is gone. */
    bare: 1.2,
  },
  run: { speed: 14, reach: 1.05 },
  runs: [1, 2, 3],
  /** Dazed after running into a pillar, and the share of her health it costs. */
  pillar: { dazed: 2.6, costs: 0.03 },
  /** Places where ice bursts out of the ground: how many, how often, and how. */
  spikes: { count: [4, 5, 6], gap: 0.36, wait: 0.78, radius: 1.3, ahead: 0.35 },
  /** Splinters in one fan, how far apart, and how many fans. */
  hail: { count: [5, 5, 7], apart: 0.24, volleys: [1, 2, 2], gap: 0.3, shape: ICICLE },
  beam: {
    /** How far she turns in total, how thick it is and how far it reaches. */
    sweep: 230 * DEG,
    half: 0.42,
    length: 22,
    /** Seconds between two hits, and until a pillar in the beam is worn out. */
    every: 0.75,
    wears: 0.04,
  },
  /** Metres a second the storm pushes on ice, and for how long. */
  gale: { speed: 2.7, lasts: 4.2 },
  /** Cracks that run away from where she lands, and splinters of the breaking shield. */
  landing: { lines: 5, damage: 0.7, shape: LINE },
  shards: { count: 14, damage: 0.45 },
} as const;
