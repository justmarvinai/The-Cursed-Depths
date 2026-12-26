import type { EnemyAttack, EnemyDef } from './enemyTypes.ts';
import { FIREBALL } from './fire.ts';

/** Numbers of the third boss. What it is meant to teach: docs/CONTENT.md. Reasons: docs/BALANCE.md */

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

/** One hand comes down where the hero stands, and stays in the rock for a while. */
const slam = attack({
  id: 'colossusSlam',
  kind: 'handSlam',
  windup: 1,
  active: 0.18,
  recovery: 0.5,
  damage: 1.5,
  reach: 1.95,
  trackUntil: 0.68,
  heavy: true,
});
/** The other hand follows before the first one is free. */
const slamAgain = attack({ ...slam, id: 'colossusSlamAgain', windup: 0.74, recovery: 0.3, trackUntil: 0.62 });
/** One hand wipes over the whole platform. */
const swipe = attack({
  id: 'colossusSwipe',
  kind: 'handSwipe',
  windup: 1,
  active: 0.85,
  recovery: 0.4,
  damage: 1.35,
  reach: 1.4,
  trackUntil: 0.68,
  heavy: true,
});
const swipeBack = attack({ ...swipe, id: 'colossusSwipeBack', windup: 0.74 });
/** Both hands from the left and from the right. A wave of fire runs away from where they meet. */
const clap = attack({
  id: 'colossusClap',
  kind: 'handClap',
  windup: 1.15,
  active: 0.3,
  recovery: 0.6,
  damage: 1.75,
  reach: 1.5,
  trackUntil: 0.72,
  heavy: true,
});
/** Lava out of the lake falls onto the platform. */
const rain = attack({
  id: 'colossusRain',
  kind: 'rain',
  windup: 0.7,
  active: 1.7,
  recovery: 0.3,
  damage: 0.95,
  trackUntil: 1,
  burn: true,
});
/** It breathes in, then it spits fire over the whole width. A blade can stop single balls. */
const spit = attack({
  id: 'colossusSpit',
  kind: 'spit',
  windup: 0.8,
  active: 0.9,
  recovery: 0.4,
  damage: 0.7,
  trackUntil: 0.9,
  burn: true,
});
/** A wall of flames from one end of the platform to the other, with holes in it. */
const wall = attack({
  id: 'colossusWall',
  kind: 'wall',
  windup: 1.05,
  active: 1.3,
  recovery: 0.7,
  damage: 1.1,
  trackUntil: 1,
  heavy: true,
  burn: true,
});
/** The lake rises and covers parts of the platform. */
const tide = attack({
  id: 'colossusTide',
  kind: 'tide',
  windup: 0.8,
  active: 0.4,
  recovery: 0.5,
  trackUntil: 1,
});
/** All of its heat at once. Afterwards it is empty for a moment, and its cores lie open. */
const nova = attack({
  id: 'colossusNova',
  kind: 'nova',
  windup: 1.9,
  active: 0.5,
  recovery: 0.2,
  damage: 1.9,
  reach: 6.6,
  arc: 360,
  trackUntil: 0,
  heavy: true,
  burn: true,
});
const cry = attack({
  id: 'colossusCry',
  kind: 'roar',
  windup: 0.9,
  active: 1.3,
  recovery: 0.3,
  trackUntil: 1,
});

export const COLOSSUS_MOVES = {
  slam,
  slamAgain,
  swipe,
  swipeBack,
  clap,
  rain,
  spit,
  wall,
  tide,
  nova,
  cry,
} as const;

const BODY: Omit<EnemyDef, 'kind' | 'health' | 'damage' | 'radius' | 'attacks'> = {
  role: 'boss',
  cost: 80,
  packSize: 1,
  most: 1,
  fromWave: Number.POSITIVE_INFINITY,
  weight: 0,
  gold: 0,
  hot: true,
  wades: true,
  mass: 900,
  speed: 0,
  turnRate: 0,
  // Blows never throw it off balance. Its hands do, once they have had enough.
  poise: 1e6,
  commitAt: 1,
  staggerTime: 1,
  spawnTime: 0,
  waitDistance: 2,
  cooldown: [0.25, 0.6],
};

export const FLAME_COLOSSUS: EnemyDef = {
  ...BODY,
  kind: 'flameColossus',
  health: 3000,
  damage: 7.4,
  radius: 2.1,
  attacks: Object.values(COLOSSUS_MOVES),
};
/** One of its hands. It has no life of its own: whoever hurts it hurts the Colossus. */
export const COLOSSUS_HAND: EnemyDef = {
  ...BODY,
  kind: 'colossusHand',
  health: 1000,
  damage: 0,
  radius: 1.05,
  attacks: [],
};

/** Blows that follow each other without a pause. */
export const COLOSSUS_STRINGS: readonly (readonly (readonly EnemyAttack[])[])[] = [
  [[slam], [slam, slamAgain], [slam, slamAgain], [swipe, slam]],
  [
    [slam, slamAgain],
    [slam, slamAgain, swipe],
    [swipe, swipeBack],
    [slam, swipe, slamAgain],
  ],
  [
    [slam, slamAgain, slamAgain],
    [swipe, swipeBack, slam],
    [slam, slamAgain, swipe, slamAgain],
    [slam, slamAgain],
  ],
];

type Range = readonly [number, number];
const NEVER: Range = [99, 99];

/** Which parts of the platform drown: five wide, two deep, the first five lie next to the Colossus. */
const TIDES: readonly (readonly (readonly number[])[])[] = [
  [],
  [
    // Both ends, one half, stripes, the south, the middle
    [0, 4, 5, 9],
    [0, 1, 5, 6],
    [3, 4, 8, 9],
    [1, 3, 6, 8],
    [5, 6, 7, 8, 9],
    [1, 2, 3, 7],
  ],
  [
    [0, 1, 4, 5, 6, 9],
    [0, 3, 4, 5, 8, 9],
    [0, 2, 4, 5, 7, 9],
    [0, 4, 5, 6, 7, 8, 9],
    [1, 3, 5, 7, 9],
  ],
];

export const COLOSSUS = {
  phases: [0.7, 0.36],
  speed: [1, 1, 1],
  pace: [1, 1.1, 1.22],
  sprint: { from: 99, speed: 1 },
  intro: 4.2,
  outro: 4.5,
  spoils: 3.4,
  patience: 99,
  crowded: { time: 99, reach: 0 },
  sore: { limit: 1, forgets: 0.01 },
  open: 1.3,
  spin: { speed: 0, turn: 1, steer: 0 },
  poise: { back: 0, rest: 0 },
  push: { reach: 9, speed: 9 },
  chill: 0.2,
  gold: 320,
  prize: 'colossus-fists',
  /** Seconds between two uses of the same special move, for each phase. */
  again: {
    rain: [
      [8, 12],
      [9, 13],
      [6, 9],
    ],
    spit: [
      [7, 11],
      [9, 13],
      [9, 13],
    ],
    clap: [NEVER, [9, 13], [9, 12]],
    wall: [NEVER, [11, 15], [13, 18]],
    tide: [NEVER, [15, 19], [14, 18]],
    nova: [NEVER, NEVER, [13, 16]],
  } satisfies Record<string, readonly [Range, Range, Range]>,
  /** How far it moves to either side after the hero, how fast, and how fast it falls or gets up. */
  sway: { reach: 6.5, speed: 2.1, lean: 3.4 },
  /** Metres from its place in the lake to where it lies after a fall, and to where it climbs in the end. */
  falls: 4.3,
  climbs: 3,
  hand: {
    /** Seconds a hand stays in the rock: at the end of a string, in the middle of one, after a clap. */
    stuck: [2.7, 2.4, 2.1],
    passing: 1.25,
    clapped: [0, 2.8, 2.4],
    /** Until it is out of reach again. */
    lifts: 0.5,
    /** Share of the whole health that both hands take together before it falls. It forgets this much a second. */
    bears: [0.085, 0.095, 0.11],
    forgets: 0.0035,
    /** Lava in the print of a hand. */
    print: { radius: 1.2, lasts: 1.1 },
    /** Metres beyond the edge of the platform where a hand waits. */
    beyond: 1.6,
    /** Metres between the hero and each hand before a clap. */
    apart: 4.4,
    /** Burning ground behind a hand that wipes over the platform. */
    trail: { gap: 2.1, radius: 0.7, lasts: 1.2 },
  },
  /**
   * No hand and no wave reaches the bridge at the entrance. Whoever stays there for longer than `patience` gets
   * lava thrown at them out of the lake, one piece after the other, from both sides. `ahead` is how far it aims
   * in front of somebody who runs, in seconds.
   */
  bridge: { patience: 1, every: 0.7, damage: 0.65, ahead: 0.4, aside: 5.2 },
  /** Seconds on the ground after its hands gave way. */
  fallen: [4.2, 3.8, 3.4],
  /** Seconds in which it cannot reach anything after a nova. */
  spent: 3.8,
  rain: { count: [5, 7, 10], gap: 0.16, spread: 5.2 },
  spit: {
    count: [9, 11, 13],
    /** Full width of the fan, fans in one breath and seconds between them. */
    arc: 2.3,
    volleys: [2, 2, 3],
    gap: 0.36,
    shape: { ...FIREBALL, speed: 9, range: 23 },
  },
  wall: {
    speed: 5.6,
    /** Half of the thickness of the flames, and of every hole. */
    half: 0.45,
    hole: 1.75,
    holes: 2,
    /** Walls behind each other, and seconds between them. */
    count: [1, 2, 2],
    gap: 1.15,
  },
  tide: { warn: 2.2, stays: 5.2, ebbs: 0.7, patterns: TIDES },
  /** Three cores in its chest. A heavy blow puts one out when it lies on the platform. */
  core: { count: 3, costs: 0.07, apart: 1.8 },
  /** Damage to its chest while it clings to the platform, compared to a hand. */
  shell: 0.4,
} as const;
