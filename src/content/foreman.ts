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

/** Two quick swings. Whoever dodges by rhythm runs into the third, because it comes late. */
const swingRight = attack({
  id: 'hammerRight',
  kind: 'swing',
  windup: 0.72,
  damage: 0.85,
  reach: 3.2,
  arc: 190 * DEG,
  lunge: 1.1,
  range: 2.7,
});
const swingLeft = attack({
  id: 'hammerLeft',
  kind: 'swing',
  windup: 0.52,
  damage: 0.85,
  reach: 3.2,
  arc: 190 * DEG,
  lunge: 1.1,
});
const slam = attack({
  id: 'hammerSlam',
  kind: 'swing',
  windup: 1.2,
  active: 0.12,
  recovery: 1.5,
  damage: 1.45,
  reach: 3.5,
  arc: 74 * DEG,
  lunge: 0.9,
  trackUntil: 0.78,
  heavy: true,
});
/** The ground breaks open in a line. */
const shock = attack({
  id: 'groundLine',
  kind: 'line',
  windup: 1,
  active: 0.12,
  recovery: 1.15,
  damage: 1.15,
  trackUntil: 0.72,
  heavy: true,
  range: 14,
});
const stomp = attack({
  id: 'stomp',
  kind: 'swing',
  windup: 0.62,
  active: 0.12,
  recovery: 0.75,
  damage: 0.7,
  reach: 2.7,
  arc: 360 * DEG,
  heavy: false,
  range: 2.4,
});
const bell = attack({
  id: 'bell',
  kind: 'call',
  windup: 0.9,
  active: 0.5,
  recovery: 0.5,
  trackUntil: 0,
  range: 99,
});
const charge = attack({
  id: 'charge',
  kind: 'charge',
  windup: 1.45,
  active: 3,
  recovery: 0.8,
  damage: 1.4,
  trackUntil: 0.8,
  heavy: true,
  range: 24,
});
const roar = attack({
  id: 'roar',
  kind: 'roar',
  windup: 0.8,
  active: 1.1,
  recovery: 0.4,
  trackUntil: 1,
  range: 99,
});

export const FOREMAN: EnemyDef = {
  kind: 'foreman',
  role: 'boss',
  health: 2500,
  damage: 12,
  cost: 60,
  packSize: 1,
  most: 1,
  fromWave: Number.POSITIVE_INFINITY,
  weight: 0,
  gold: 0,
  radius: 0.82,
  mass: 14,
  speed: 2.5,
  turnRate: 4.6,
  poise: 170,
  commitAt: 0.3,
  staggerTime: 1.5,
  spawnTime: 0,
  waitDistance: 2,
  cooldown: [0.55, 1.05],
  attacks: [swingRight, swingLeft, slam, shock, stomp, bell, charge, roar],
};

export const MOVES = { swingRight, swingLeft, slam, shock, stomp, bell, charge, roar } as const;

export const BOSS = {
  /** Shares of his health at which the next phase begins. */
  phases: [0.68, 0.36],
  /** Walking and attacking get faster with each phase. */
  speed: [1, 1.14, 1.26],
  pace: [1, 1.08, 1.16],
  /** Seconds to turn around and show his face before the fight begins. */
  intro: 2.7,
  /** The gate behind him opens this long after his death. */
  outro: 2.4,
  /** His treasure falls when his body hits the ground. */
  spoils: 2.25,
  /** Seconds between two uses of the same special move, at least and at most. */
  shock: [7, 10],
  bell: [12, 16],
  charge: [7, 10],
  /** Whoever stands behind him for this long gets the stomp. */
  crowded: { time: 1.5, reach: 2.6 },
  /** The roar pushes everything away. Metres it reaches, and how hard. */
  push: { reach: 9, speed: 15 },
  /** The breaking ground: half width, length, speed. Phases two and three send three lines. */
  line: { half: 0.72, length: 17, speed: 15, spread: 0.42 },
  run: { speed: 12.5, reach: 1.25 },
  /** Dazed by a cart, by a pillar, or by a bare wall. */
  dazed: { cart: 3.4, pillar: 4.2, wall: 1.1 },
  /** Shares of his health that the cart and the falling ceiling take, and extra damage while he is dazed. */
  crushed: { cart: 0.04, rock: 0.025, pillar: 0.06 },
  open: 1.3,
  /** Rocks that fall after a pillar broke, and after he ran into the wall. */
  rocks: { pillar: 7, wall: 2, every: 0.24, reach: 6.5 },
  /** Poise comes back this fast, and he cannot be thrown off balance again for this long. */
  poise: { back: 9, rest: 9 },
  /** Frost builds up this much slower than on others. */
  chill: 0.4,
  gold: 220,
  /** Everybody who beats him gets this. */
  prize: 'foremans-maul',
} as const;

/** Half size of the wooden pillars. */
export const PILLAR = 0.46;
