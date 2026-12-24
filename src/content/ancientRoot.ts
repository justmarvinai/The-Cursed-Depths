import type { EnemyAttack, EnemyDef } from './enemyTypes.ts';
import type { ShotShape } from './frost.ts';

/** Numbers of the fourth boss. What it is meant to teach: docs/CONTENT.md. Reasons: docs/BALANCE.md */

const attack = (a: Partial<EnemyAttack> & Pick<EnemyAttack, 'id' | 'kind' | 'windup'>): EnemyAttack => ({
  active: 0.16,
  recovery: 0.4,
  damage: 0,
  reach: 0,
  arc: 0,
  lunge: 0,
  trackUntil: 0.7,
  heavy: false,
  range: 99,
  ...a,
});

/** Spears of wood run away from the trunk, the middle one towards the hero. */
const lines = attack({
  id: 'rootLines',
  kind: 'rootLines',
  windup: 0.55,
  active: 0.9,
  recovery: 0.35,
  damage: 1.15,
});
/** Three rings around the trunk, one after the other. Whoever steps into a ring that has just struck is safe. */
const rings = attack({
  id: 'rootRings',
  kind: 'rootRings',
  windup: 0.55,
  active: 2.2,
  recovery: 0.4,
  damage: 1.3,
});
/** One long arm wipes around the whole clearing. Only a dash leads through it. */
const sweep = attack({
  id: 'rootSweep',
  kind: 'rootSweep',
  windup: 1.15,
  active: 2.7,
  recovery: 0.5,
  damage: 1.45,
  trackUntil: 0,
  heavy: true,
});
/** A root as thick as a barrel falls on the hero, and lies there for a while. */
const fall = attack({
  id: 'rootFall',
  kind: 'rootFall',
  windup: 0.95,
  active: 0.16,
  recovery: 0.5,
  damage: 1.6,
  reach: 1.75,
  // From here on it follows nobody. Enough time to walk out from under it, without a dash.
  trackUntil: 0.6,
  heavy: true,
});
const fallAgain = attack({ ...fall, id: 'rootFallAgain', windup: 0.76, recovery: 0.35, trackUntil: 0.53 });
/** Thin roots reach for the feet. Whoever is held waits for what comes next. */
const grip = attack({
  id: 'rootGrip',
  kind: 'grasp',
  windup: 0.9,
  active: 0.16,
  recovery: 0.1,
  damage: 0.4,
  reach: 1.35,
  trackUntil: 0.58,
});
/** Its heart closes. Walls of roots cut the clearing into three parts, and three nodes begin to feed it. */
const walls = attack({
  id: 'rootWalls',
  kind: 'rootWalls',
  windup: 0.7,
  active: 1.5,
  recovery: 0.3,
  damage: 1,
  heavy: true,
});
/** Clumps of poison into the part where the hero stands. */
const spit = attack({
  id: 'rootSpit',
  kind: 'glob',
  windup: 0.75,
  active: 0.9,
  recovery: 0.4,
  damage: 0.7,
  venom: 8,
});
/** Petals in a spiral. A blade stops the ones that come close. */
const petals = attack({
  id: 'petals',
  kind: 'petals',
  windup: 0.85,
  active: 2.7,
  recovery: 0.4,
  damage: 0.75,
});
/** Seeds all over the clearing. */
const seeds = attack({
  id: 'rootSeeds',
  kind: 'sow',
  windup: 0.8,
  active: 0.5,
  recovery: 0.3,
});
/** Poison rises from the edges. */
const mire = attack({
  id: 'mire',
  kind: 'mire',
  windup: 0.8,
  active: 0.3,
  recovery: 0.4,
});
const cry = attack({
  id: 'rootCry',
  kind: 'roar',
  windup: 0.9,
  active: 1.3,
  recovery: 0.3,
  trackUntil: 1,
});

export const ROOT_MOVES = {
  lines,
  rings,
  sweep,
  fall,
  fallAgain,
  grip,
  walls,
  spit,
  petals,
  seeds,
  mire,
  cry,
} as const;

const BODY: Omit<EnemyDef, 'kind' | 'health' | 'damage' | 'radius' | 'attacks'> = {
  role: 'boss',
  cost: 100,
  packSize: 1,
  most: 1,
  fromWave: Number.POSITIVE_INFINITY,
  weight: 0,
  gold: 0,
  plant: true,
  rooted: true,
  mass: 900,
  speed: 0,
  turnRate: 0,
  // Blows never throw it off balance. It opens when its nodes are gone.
  poise: 1e6,
  commitAt: 1,
  staggerTime: 1,
  spawnTime: 0,
  waitDistance: 2,
  cooldown: [0.3, 0.75],
};

export const ANCIENT_ROOT: EnemyDef = {
  ...BODY,
  kind: 'ancientRoot',
  health: 2900,
  damage: 8.4,
  radius: 2.35,
  attacks: Object.values(ROOT_MOVES),
};
/** A node that feeds the heart, or the end of a root that has fallen on the ground. Whoever hurts it hurts the Root. */
export const ROOT_NODE: EnemyDef = {
  ...BODY,
  kind: 'rootNode',
  health: 1000,
  damage: 0,
  radius: 0.85,
  attacks: [],
};

type Range = readonly [number, number];
const NEVER: Range = [99, 99];

/** Petals of its blossom. */
export const PETAL: ShotShape = { speed: 6.2, range: 13, half: 0.22 };

export const ANCIENT = {
  phases: [0.68, 0.34],
  speed: [1, 1, 1],
  pace: [1, 1.08, 1.18],
  sprint: { from: 99, speed: 1 },
  intro: 4,
  outro: 4.6,
  spoils: 3.2,
  patience: 99,
  crowded: { time: 99, reach: 0 },
  sore: { limit: 1, forgets: 0.01 },
  open: 1.35,
  spin: { speed: 0, turn: 1, steer: 0 },
  poise: { back: 0, rest: 0 },
  push: { reach: 7, speed: 9 },
  chill: 0.2,
  gold: 420,
  prize: 'heart-and-root',
  /** Metres from the middle to the edge of the clearing. */
  arena: 11.6,
  /** Seconds between two uses of the same special move, for each phase. */
  again: {
    rings: [
      [7, 10],
      [10, 14],
      [8, 11],
    ],
    sweep: [[9, 13], NEVER, [9, 12]],
    grip: [
      [8, 12],
      [8, 12],
      [10, 14],
    ],
    spit: [NEVER, [5, 8], NEVER],
    petals: [NEVER, NEVER, [9, 12]],
    seeds: [NEVER, NEVER, [9, 13]],
    mire: [NEVER, NEVER, [17, 22]],
  } satisfies Record<string, readonly [Range, Range, Range]>,
  /** Damage to its bark, compared to its open heart. */
  bark: [0.62, 1, 0.9],
  lines: {
    count: [3, 3, 5],
    /** Radians between two spears. */
    spread: [0.5, 0.42, 0.46],
    volleys: [1, 1, 2],
    gap: 0.55,
    warn: 0.72,
    half: 0.62,
    /** Metres from the middle where they begin. */
    from: 2.2,
  },
  rings: {
    /** Metres from the middle: the edges of the three rings. */
    edges: [2.2, 5, 8.1, 11.7],
    warn: 0.85,
    gap: 0.6,
  },
  sweep: {
    /** How far around it goes, and how far away from the hero it begins. */
    turn: [5.6, 0, 6],
    before: 2,
    half: 0.62,
    from: 2,
    reach: 11.4,
    /** In the last phase it comes back. */
    back: 0.42,
  },
  fall: {
    /** Seconds it lies there: at the end of a string, and in the middle of one. */
    lies: [2.7, 2.2, 2],
    passing: 1.1,
    lifts: 0.5,
    /** Damage to it, compared to its bark. */
    soft: 1.5,
  },
  grip: { holds: 2 },
  walls: {
    /** Directions from the middle, in degrees. Each wall has an inner and an outer half. */
    turns: [30, 150, 270],
    warn: 1.15,
    edges: [2.5, 6.9, 11.5],
    half: 0.42,
    /** Light blows that a half takes. A heavy one counts three times. */
    tough: 3,
  },
  node: {
    /** Metres from the middle, and its share of the whole health. */
    at: 7.6,
    health: 0.042,
    /** Seconds its heart lies open after the last one. */
    open: 5.4,
  },
  /** While the heart is closed, poison comes to whoever waits. */
  spit: { count: 4, gap: 0.2, spread: 3 },
  petals: { arms: 3, every: 0.13, turn: 0.21 },
  seeds: { count: 5, most: 7 },
  mire: { rises: 2.6, stays: 6.5, ebbs: 1.6, dry: 6.4 },
} as const;

/** Blows that follow each other without a pause. */
export const ROOT_STRINGS: readonly (readonly (readonly EnemyAttack[])[])[] = [
  [[fall], [fall, fallAgain], [lines, fall], [lines]],
  [[fall], [fall, fallAgain], [lines, fall], [lines, fallAgain]],
  [
    [fall, fallAgain, fallAgain],
    [lines, fall, fallAgain],
    [fall, lines],
    [lines, fallAgain],
  ],
];
