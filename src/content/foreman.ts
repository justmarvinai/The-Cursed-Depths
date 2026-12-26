import type { EnemyAttack, EnemyDef } from './enemyTypes.ts';

const DEG = Math.PI / 180;

/** Numbers of the first boss. What they are meant to teach: docs/CONTENT.md. Reasons: docs/BALANCE.md */

const attack = (a: Partial<EnemyAttack> & Pick<EnemyAttack, 'id' | 'kind' | 'windup'>): EnemyAttack => ({
  active: 0.14,
  recovery: 0.6,
  damage: 0,
  reach: 0,
  arc: 0,
  lunge: 0,
  trackUntil: 0.7,
  heavy: false,
  range: 3,
  ...a,
});

const swingRight = attack({
  id: 'hammerRight',
  kind: 'swing',
  windup: 0.64,
  damage: 0.7,
  reach: 3.2,
  arc: 190 * DEG,
  lunge: 1.6,
  trackUntil: 0.6,
  range: 3.2,
});
const swingLeft = attack({
  id: 'hammerLeft',
  kind: 'swing',
  windup: 0.48,
  damage: 0.7,
  reach: 3.2,
  arc: 190 * DEG,
  lunge: 1.2,
  trackUntil: 0.6,
});
/** Whoever dodges by rhythm runs into this one, because it comes late. */
const slam = attack({
  id: 'hammerSlam',
  kind: 'swing',
  windup: 1.15,
  active: 0.12,
  recovery: 1.25,
  damage: 1.8,
  reach: 3.5,
  arc: 74 * DEG,
  lunge: 1.6,
  trackUntil: 0.8,
  heavy: true,
});
/** Pushes away whoever stands too close for too long. */
const shove = attack({
  id: 'haftShove',
  kind: 'swing',
  windup: 0.42,
  active: 0.12,
  recovery: 0.42,
  damage: 0.5,
  reach: 2.4,
  arc: 110 * DEG,
  lunge: 0.7,
  range: 2.3,
});
/** From one end of the hall to the other. Nobody drinks in peace. */
const leap = attack({
  id: 'bossLeap',
  kind: 'pounce',
  windup: 0.78,
  active: 0.62,
  recovery: 0.7,
  damage: 1.5,
  reach: 2.45,
  arc: 360 * DEG,
  lunge: 10.5,
  trackUntil: 0.8,
  heavy: true,
  range: 13,
});
/** Follows the player while he turns. Afterwards he is dizzy. */
const whirl = attack({
  id: 'whirl',
  kind: 'spin',
  windup: 0.85,
  active: 2.4,
  recovery: 1.6,
  damage: 0.52,
  reach: 3,
  arc: 360 * DEG,
  trackUntil: 1,
  range: 4.8,
});
/** Dynamite, straight from his belt. The bundles can be knocked back at him. */
const hurl = attack({
  id: 'hurl',
  kind: 'hurl',
  windup: 0.7,
  active: 0.85,
  recovery: 0.45,
  trackUntil: 1,
  range: 16,
});
/** Out of reach, and straight into something else. */
const hop = attack({
  id: 'hop',
  kind: 'hop',
  windup: 0.36,
  active: 0.42,
  recovery: 0.16,
  lunge: 6,
  trackUntil: 1,
  range: 5,
});
/** The ground breaks open in a line. */
const shock = attack({
  id: 'groundLine',
  kind: 'line',
  windup: 0.95,
  active: 0.12,
  recovery: 1,
  damage: 1.3,
  trackUntil: 0.76,
  heavy: true,
  range: 15,
});
/** Straight after the first one, from above. */
const shockAgain = attack({
  id: 'groundSlam',
  kind: 'line',
  windup: 0.72,
  active: 0.12,
  recovery: 1.15,
  damage: 1.3,
  trackUntil: 0.7,
  heavy: true,
  range: 15,
});
const stomp = attack({
  id: 'stomp',
  kind: 'swing',
  windup: 0.6,
  active: 0.12,
  recovery: 0.6,
  damage: 0.7,
  reach: 2.8,
  arc: 360 * DEG,
  range: 2.4,
});
const bell = attack({
  id: 'bell',
  kind: 'call',
  windup: 0.8,
  active: 0.5,
  recovery: 0.4,
  trackUntil: 0,
  range: 99,
});
const charge = attack({
  id: 'charge',
  kind: 'charge',
  windup: 1.35,
  active: 3,
  recovery: 0.8,
  damage: 1.9,
  trackUntil: 0.84,
  heavy: true,
  range: 26,
});
/** He turns at the wall and comes back. */
const chargeAgain = attack({ ...charge, id: 'chargeAgain', windup: 0.8, trackUntil: 0.8 });
const roar = attack({
  id: 'roar',
  kind: 'roar',
  windup: 0.8,
  active: 1.1,
  recovery: 0.3,
  trackUntil: 1,
  range: 99,
});

export const MOVES = {
  swingRight,
  swingLeft,
  slam,
  shove,
  leap,
  whirl,
  hurl,
  hop,
  shock,
  shockAgain,
  stomp,
  bell,
  charge,
  chargeAgain,
  roar,
} as const;

export const FOREMAN: EnemyDef = {
  kind: 'foreman',
  role: 'boss',
  health: 4500,
  damage: 9.1,
  cost: 60,
  packSize: 1,
  most: 1,
  fromWave: Number.POSITIVE_INFINITY,
  weight: 0,
  gold: 0,
  radius: 0.82,
  mass: 14,
  speed: 3.5,
  turnRate: 6.2,
  poise: 230,
  commitAt: 0.3,
  staggerTime: 1.5,
  spawnTime: 0,
  waitDistance: 2,
  cooldown: [0.22, 0.6],
  attacks: Object.values(MOVES),
};

/** Blows that follow each other without a pause. Each phase has its own, so the rhythm has to be learned anew. */
export const STRINGS: readonly (readonly (readonly EnemyAttack[])[])[] = [
  [
    [swingRight, swingLeft, slam],
    [swingRight, swingLeft, slam],
    [swingRight, slam],
    [swingRight, shove, slam],
  ],
  [
    [swingRight, swingLeft, slam],
    [swingRight, slam, leap],
    [swingRight, swingLeft, whirl],
    [shove, swingRight, slam],
  ],
  [
    [swingRight, swingLeft, swingRight, slam],
    [swingRight, swingLeft, leap],
    [swingRight, slam, leap],
    [shove, swingRight, whirl],
    [slam, swingRight, swingLeft, slam],
  ],
];

type Range = readonly [number, number];

export const BOSS = {
  /** Shares of his health at which the next phase begins. */
  phases: [0.7, 0.38],
  /** Walking and attacking get faster with each phase. */
  speed: [1, 1.12, 1.25],
  pace: [1, 1.08, 1.15],
  /** He runs when the player is further away than this. */
  sprint: { from: 4.6, speed: 1.4 },
  /** Seconds to turn around and show his face before the fight begins. */
  intro: 2.7,
  /** The gate behind him opens this long after his death. */
  outro: 2.4,
  /** His treasure falls when his body hits the ground. */
  spoils: 2.25,
  /** Seconds between two uses of the same special move, at least and at most, for each phase. */
  again: {
    leap: [
      [4.5, 7],
      [4, 6.5],
      [3, 5.5],
    ],
    shock: [
      [6, 9],
      [6, 9],
      [6, 9],
    ],
    hurl: [
      [10, 14],
      [9, 13],
      [8, 12],
    ],
    whirl: [
      [99, 99],
      [9, 13],
      [8, 12],
    ],
    charge: [
      [99, 99],
      [15, 20],
      [9, 13],
    ],
    bell: [
      [99, 99],
      [11, 15],
      [11, 15],
    ],
    hop: [
      [9, 13],
      [7, 11],
      [6, 9],
    ],
  } satisfies Record<string, readonly [Range, Range, Range]>,
  /** Seconds after which he thinks of something else because the player keeps away. */
  patience: 1,
  /** Share of the potions that he answers with a leap. */
  greedy: 0.6,
  /** Whoever stands behind him for this long gets the stomp. */
  crowded: { time: 0.8, reach: 2.6 },
  /** Share of his health that he loses in one go before he makes room, and how fast he forgets. */
  sore: { limit: 0.05, forgets: 0.011 },
  /** The shove and the roar push the player away. Metres it reaches, and how hard. */
  shove: 11,
  push: { reach: 9, speed: 15 },
  /** The breaking ground: half width, length, speed, and the angles of the lines for each phase. */
  line: { half: 0.72, length: 17, speed: 15 },
  fan: [[0], [-0.42, 0, 0.42], [-0.84, -0.42, 0, 0.42, 0.84]],
  /** The second blow into the ground breaks open what the first one left out. */
  gaps: [[0], [-0.21, 0.21], [-0.63, -0.21, 0.21, 0.63]],
  /** A ring that runs away from where he lands. Slow enough to run from, or to dash through. */
  ring: { from: 0.4, reach: 8.2, speed: 5.4, half: 0.3, damage: 0.75 },
  /** Bundles that he throws in each phase, and how far apart they come down. */
  bundles: { count: [2, 3, 4], gap: 0.2, apart: 2.5 },
  spin: { speed: 3.3, turn: 0.6, steer: 3.2 },
  run: { speed: 13, reach: 1.25 },
  /** How often he may turn at the wall before he is out of breath. */
  runs: [1, 1, 3],
  /** Dazed by a cart, by a pillar, or by a bare wall after the last run. */
  dazed: { cart: 2.8, pillar: 3.6, wall: 1.5 },
  /** Shares of his health that the cart and the falling ceiling take, and extra damage while he is dazed. */
  crushed: { cart: 0.035, rock: 0.02, pillar: 0.05 },
  open: 1.35,
  /** Rocks that fall after a pillar broke, after he ran into the wall, and in the last phase when he lands. */
  rocks: { pillar: 7, wall: 2, leap: 3, every: 0.24, reach: 6.5 },
  /** Every second time the bell also calls the dead of his shift. */
  shift: { most: 4, count: [0, 3, 2], kinds: ['rat', 'rat', 'miner'] },
  /** Poise comes back this fast, and he cannot be thrown off balance again for this long. */
  poise: { back: 9, rest: 12 },
  /** Frost builds up this much slower than on others. */
  chill: 0.4,
  gold: 220,
  /** Everybody who beats him gets this. */
  prize: 'foremans-maul',
} as const;

/** Half size of the wooden pillars. */
export const PILLAR = 0.46;
