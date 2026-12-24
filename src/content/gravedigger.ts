import type { EnemyAttack, EnemyDef } from './enemyTypes.ts';
import type { ShockShape } from './frost.ts';

const DEG = Math.PI / 180;

/** Numbers of the boss of the tombs. What he is meant to teach: docs/CONTENT.md. Reasons: docs/BALANCE.md */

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

// ---- The spade

const mow = attack({
  id: 'spadeRight',
  kind: 'swing',
  windup: 0.6,
  recovery: 0.55,
  damage: 0.75,
  reach: 3.4,
  arc: 190 * DEG,
  lunge: 1.6,
  trackUntil: 0.62,
  range: 3.4,
});
const mowBack = attack({ ...mow, id: 'spadeLeft', windup: 0.44, lunge: 1.4 });
/** Edge down. Then the spade is stuck in the floor, and he with it. */
const chop = attack({
  id: 'spadeChop',
  kind: 'swing',
  windup: 1.05,
  active: 0.13,
  recovery: 1.35,
  damage: 1.8,
  reach: 3.7,
  arc: 60 * DEG,
  lunge: 2.2,
  trackUntil: 0.8,
  heavy: true,
  range: 4.6,
});
/** The flat of the spade, for whoever stands too close. It likes to push people into graves. */
const pat = attack({
  id: 'spadePat',
  kind: 'swing',
  windup: 0.42,
  recovery: 0.4,
  damage: 0.5,
  reach: 2.5,
  arc: 150 * DEG,
  lunge: 0.6,
  range: 2.6,
});
/** Round and round. The lantern flies with him. */
const reap = attack({
  id: 'spadeReap',
  kind: 'spin',
  windup: 0.8,
  active: 1.9,
  recovery: 1.25,
  damage: 0.6,
  reach: 3.1,
  arc: 360 * DEG,
  trackUntil: 1,
  range: 5.2,
});

// ---- His whole weight. In the end he always lands in what he has dug himself.

/** He jumps with the edge first. If there is a grave where he comes down, it is his. */
const leap = attack({
  id: 'graveLeap',
  kind: 'pounce',
  windup: 0.8,
  active: 0.55,
  recovery: 0.75,
  damage: 1.5,
  reach: 2.3,
  arc: 360 * DEG,
  lunge: 11,
  trackUntil: 0.86,
  heavy: true,
  range: 13,
});
const leapAgain = attack({ ...leap, id: 'graveLeapAgain', windup: 0.7, active: 0.46, lunge: 9 });
/** The spade in front of him like a plough, right through the hall. A grave stops him. */
const plough = attack({
  id: 'gravePlough',
  kind: 'charge',
  windup: 0.95,
  active: 1.5,
  recovery: 0.95,
  damage: 1.55,
  trackUntil: 0.82,
  heavy: true,
  range: 16,
});
const ploughAgain = attack({ ...plough, id: 'gravePloughAgain', windup: 0.72 });
const step = attack({
  id: 'graveStep',
  kind: 'hop',
  windup: 0.32,
  active: 0.42,
  recovery: 0.12,
  lunge: 5,
  trackUntil: 1,
  range: 6,
});

// ---- His work

/** The floor gives way below the player. What opens there stays open. */
const dig = attack({
  id: 'graveDig',
  kind: 'dig',
  windup: 0.62,
  active: 1.1,
  recovery: 0.6,
  damage: 1,
  trackUntil: 1,
  range: 18,
});
/** Stones grow out of the floor in rows, from him to the wall. */
const rows = attack({
  id: 'graveRows',
  kind: 'line',
  windup: 0.85,
  active: 0.25,
  recovery: 0.7,
  damage: 0.95,
  lunge: 0,
  trackUntil: 0.8,
  range: 12,
});
/** He knocks three times. Whoever lies in an open grave gets up. */
const knock = attack({
  id: 'graveKnock',
  kind: 'call',
  windup: 1,
  active: 0.9,
  recovery: 0.5,
  trackUntil: 1,
  range: 99,
});
/** He covers his lantern. For a moment there is no light at all, and then he comes. */
const hush = attack({
  id: 'graveHush',
  kind: 'dim',
  windup: 0.6,
  active: 0.9,
  recovery: 0.05,
  trackUntil: 1,
  range: 99,
});
const amen = attack({
  id: 'graveAmen',
  kind: 'roar',
  windup: 0.9,
  active: 1.2,
  recovery: 0.3,
  trackUntil: 1,
  range: 99,
});

export const DIGGER_MOVES = {
  mow,
  mowBack,
  chop,
  pat,
  reap,
  leap,
  leapAgain,
  plough,
  ploughAgain,
  step,
  dig,
  rows,
  knock,
  hush,
  amen,
} as const;

export const GRAVEDIGGER: EnemyDef = {
  kind: 'gravedigger',
  role: 'boss',
  health: 11200,
  damage: 12.4,
  cost: 60,
  packSize: 1,
  most: 1,
  fromWave: Number.POSITIVE_INFINITY,
  weight: 0,
  gold: 0,
  radius: 0.72,
  mass: 14,
  speed: 3.6,
  turnRate: 4.2,
  poise: 270,
  commitAt: 0.3,
  staggerTime: 1.5,
  spawnTime: 0,
  waitDistance: 2,
  cooldown: [0.2, 0.5],
  attacks: Object.values(DIGGER_MOVES),
};

/** Blows that follow each other without a pause, for each phase. */
export const DIGGER_STRINGS: readonly (readonly (readonly EnemyAttack[])[])[] = [
  [
    [mow, mowBack, chop],
    [mow, chop],
    [mow, mowBack, mow],
    [mow, dig],
  ],
  [
    [mow, mowBack, chop],
    [mow, mowBack, leap],
    [mow, dig],
    [mow, mowBack, rows],
  ],
  [
    [mow, mowBack, mow, chop],
    [mow, mowBack, reap],
    [mow, leap],
    [mow, mowBack, leap],
    [mow, chop],
  ],
];

type Range = readonly [number, number];
const NEVER: Range = [99, 99];

/** Gravestones that come up one after the other. */
const ROW: ShockShape = { half: 0.62, length: 13, speed: 12 };

export const DIGGER = {
  phases: [0.67, 0.35],
  speed: [1, 1.08, 1.32],
  pace: [1, 1.06, 1.15],
  sprint: { from: 5.4, speed: 1.6 },
  intro: 3.4,
  outro: 3,
  spoils: 2.6,
  patience: 0.9,
  greedy: 0.6,
  crowded: { time: 0.7, reach: 2.6 },
  sore: { limit: 0.045, forgets: 0.011 },
  open: 1.35,
  spin: { speed: 4.4, turn: 0.45, steer: 2.8 },
  poise: { back: 9, rest: 12 },
  push: { reach: 10, speed: 15 },
  chill: 0.25,
  gold: 420,
  prize: 'last-word',
  /** Seconds between two uses of the same special move, for each phase. */
  again: {
    leap: [
      [5, 8],
      [5, 8],
      [4, 6.5],
    ],
    plough: [
      [9, 13],
      [9, 12],
      [8, 11],
    ],
    step: [
      [6, 9],
      [6, 9],
      [5, 8],
    ],
    dig: [
      [6, 9],
      [7, 10],
      [8, 11],
    ],
    rows: [NEVER, [7, 10], [8, 12]],
    knock: [NEVER, [16, 21], [22, 28]],
    reap: [NEVER, [11, 15], [9, 13]],
    hush: [NEVER, NEVER, [9, 13]],
  } satisfies Record<string, readonly [Range, Range, Range]>,
  /** How many graves one spade opens, how long each of them warns, and how many stay open. */
  dig: { count: [1, 2, 2], gap: 0.5, warn: 0.95, ahead: 0.3, most: [3, 4, 4] },
  grave: {
    /** Half of its size on the ground. */
    w: 0.82,
    d: 1.42,
    /** Whoever steps in climbs out again, and it costs: share of his damage, and seconds until it can happen again. */
    bite: 0.55,
    again: 1.3,
    /** It closes by itself after this many seconds. */
    lasts: 34,
    /** Seconds in which it fills up again. */
    fills: 0.8,
  },
  /** Metres from a grave at which he falls into it: when he lands, and when he runs. */
  trips: { leap: 1.55, plough: 0.55 },
  /** In his own grave: seconds, and the share of his health it costs. */
  buried: { dazed: 3.4, costs: 0.03 },
  run: { speed: 12.5, reach: 1.15 },
  runs: [1, 2, 2],
  rows: { off: [[], [-0.42, 0, 0.42], [-0.66, -0.22, 0.22, 0.66]], shape: ROW },
  /** Who gets up when he knocks: how many graves he opens for it, and how many walk around at the same time. */
  knock: { graves: 2, most: 4, kinds: ['graveHand', 'delver', 'graveHand'], times: [0.05, 0.35, 0.65] },
  /** The only light of the last phase hangs from his belt. */
  lamp: { radius: 5.2, dark: 2.6 },
} as const;
