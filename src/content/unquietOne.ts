import type { EnemyAttack, EnemyDef } from './enemyTypes.ts';
import type { ShotShape } from './frost.ts';

const DEG = Math.PI / 180;

/** Numbers of the last boss. What it is meant to teach: docs/CONTENT.md. Reasons: docs/BALANCE.md */

const attack = (a: Partial<EnemyAttack> & Pick<EnemyAttack, 'id' | 'kind' | 'windup'>): EnemyAttack => ({
  active: 0.14,
  recovery: 0.4,
  damage: 0,
  reach: 0,
  arc: 0,
  lunge: 0,
  trackUntil: 0.7,
  heavy: false,
  range: 99,
  element: 'shadow',
  ...a,
});

// ---- The borrowed body. It fights like somebody who has watched the hero for five layers.

const cut = attack({
  id: 'bodyCut',
  kind: 'swing',
  windup: 0.46,
  recovery: 0.5,
  damage: 0.8,
  reach: 2.7,
  arc: 130 * DEG,
  lunge: 1.5,
  range: 3.4,
});
const cutAgain = attack({
  ...cut,
  id: 'bodyCutAgain',
  windup: 0.36,
  damage: 0.8,
  lunge: 1.3,
  trackUntil: 0.8,
});
const cutLast = attack({
  ...cut,
  id: 'bodyCutLast',
  windup: 0.52,
  recovery: 0.75,
  damage: 1.15,
  reach: 2.9,
  arc: 200 * DEG,
  lunge: 1.8,
});
/** The hero's own heavy blow, with a lamp at the end of it. */
const cleave = attack({
  id: 'bodyCleave',
  kind: 'swing',
  windup: 0.92,
  active: 0.16,
  recovery: 1.15,
  damage: 1.85,
  reach: 3.1,
  arc: 70 * DEG,
  lunge: 3.4,
  trackUntil: 0.8,
  heavy: true,
  range: 5,
});
/** The hero's own dash, right through them. The floor tears open where it was. */
const pass = attack({
  id: 'bodyPass',
  kind: 'charge',
  windup: 0.72,
  active: 0.24,
  recovery: 0.3,
  damage: 1.25,
  trackUntil: 0.82,
  heavy: true,
  range: 9,
});
const passAgain = attack({ ...pass, id: 'bodyPassAgain', windup: 0.7, trackUntil: 0.85 });
/** Out of the way of something heavy. It does not hurt anybody. */
const dodge = attack({
  id: 'bodyDodge',
  kind: 'hop',
  windup: 0.05,
  active: 0.24,
  recovery: 0.04,
  trackUntil: 1,
  range: 5,
});
const splinters = attack({
  id: 'bodySplinters',
  kind: 'fan',
  windup: 0.62,
  active: 0.5,
  recovery: 0.45,
  damage: 0.7,
  trackUntil: 0.9,
  range: 14,
});

// ---- Without a body. It calls those who have already lost against the hero.

/** Somebody comes back for one more blow. */
const echo = attack({
  id: 'spiritEcho',
  kind: 'echo',
  windup: 0.7,
  active: 1.1,
  recovery: 0.25,
  damage: 1.5,
  heavy: true,
});
const echoAgain = attack({ ...echo, id: 'spiritEchoAgain', active: 0.85 });
const volley = attack({
  id: 'spiritVolley',
  kind: 'fan',
  windup: 0.7,
  active: 1.2,
  recovery: 0.4,
  damage: 0.65,
  trackUntil: 1,
});
const well = attack({
  id: 'spiritWell',
  kind: 'bend',
  windup: 0.7,
  active: 0.2,
  recovery: 0.6,
  damage: 1.2,
  heavy: true,
});

// ---- Darkness.

const claw = attack({
  id: 'darkClaw',
  kind: 'swing',
  windup: 0.55,
  recovery: 0.4,
  damage: 0.9,
  reach: 2.7,
  arc: 150 * DEG,
  lunge: 2.2,
  range: 3.8,
});
const clawAgain = attack({ ...claw, id: 'darkClawAgain', windup: 0.42, trackUntil: 0.8 });
/** Everything around it. Then it stands there, and whoever has a light nearby can see it. */
const reap = attack({
  id: 'darkReap',
  kind: 'swing',
  windup: 0.95,
  active: 0.18,
  recovery: 1.35,
  damage: 1.75,
  reach: 3.7,
  arc: 360 * DEG,
  lunge: 1.2,
  trackUntil: 0.6,
  heavy: true,
  range: 4.2,
});
/** Sinks into the dark and comes up behind the hero. Light on its way hurts it. */
const sink = attack({
  id: 'darkSink',
  kind: 'stalk',
  windup: 0.5,
  active: 1.3,
  recovery: 0.1,
  trackUntil: 1,
  range: 20,
  next: 'darkRise',
});
const rise = attack({
  id: 'darkRise',
  kind: 'swing',
  windup: 0.76,
  active: 0.18,
  recovery: 1.1,
  damage: 1.6,
  reach: 2.8,
  arc: 170 * DEG,
  lunge: 1.4,
  trackUntil: 0.6,
  heavy: true,
  range: 4,
});
const wisps = attack({
  id: 'darkWisps',
  kind: 'wisps',
  windup: 0.7,
  active: 0.7,
  recovery: 0.4,
  damage: 0.75,
});
/** Jumps onto a burning candle and puts it out. */
const snuff = attack({
  id: 'darkSnuff',
  kind: 'pounce',
  windup: 0.95,
  active: 0.42,
  recovery: 0.85,
  damage: 1.35,
  reach: 2.7,
  arc: 360 * DEG,
  trackUntil: 0,
  heavy: true,
});
const tear = attack({
  id: 'darkTear',
  kind: 'tear',
  windup: 0.7,
  active: 0.6,
  recovery: 0.45,
  damage: 1.2,
  heavy: true,
});

/** Leaves the body, puts out the light, and in the end holds on to the world with everything it has. */
const cry = attack({
  id: 'spiritCry',
  kind: 'roar',
  windup: 0.9,
  active: 1.5,
  recovery: 0.3,
  trackUntil: 1,
});

export const UNQUIET_MOVES = {
  cut,
  cutAgain,
  cutLast,
  cleave,
  pass,
  passAgain,
  dodge,
  splinters,
  echo,
  echoAgain,
  volley,
  well,
  claw,
  clawAgain,
  reap,
  sink,
  rise,
  wisps,
  snuff,
  tear,
  cry,
} as const;

const BODY: Omit<EnemyDef, 'kind' | 'health' | 'damage' | 'attacks'> = {
  role: 'boss',
  cost: 100,
  packSize: 1,
  most: 1,
  fromWave: Number.POSITIVE_INFINITY,
  weight: 0,
  gold: 0,
  wades: true,
  radius: 0.5,
  mass: 9,
  speed: 4.3,
  turnRate: 6,
  poise: 210,
  commitAt: 0.3,
  staggerTime: 1.4,
  spawnTime: 0,
  waitDistance: 2,
  cooldown: [0.22, 0.6],
};

export const UNQUIET_ONE: EnemyDef = {
  ...BODY,
  kind: 'unquietOne',
  health: 4200,
  damage: 6.9,
  attacks: Object.values(UNQUIET_MOVES),
};
/** Somebody who has already lost once. Whoever hurts them hurts the one who has called them. */
export const BOSS_ECHO: EnemyDef = {
  ...BODY,
  kind: 'bossEcho',
  health: 1000,
  damage: 0,
  radius: 0.95,
  mass: 900,
  poise: 1e6,
  attacks: [],
};

export type EchoJob = 'foreman' | 'warden' | 'hand' | 'root';
export const ECHO_JOBS: readonly EchoJob[] = ['foreman', 'warden', 'hand', 'root'];

type Range = readonly [number, number];
const NEVER: Range = [99, 99];

/** Splinters of the void. */
export const SPLINTER: ShotShape = { speed: 9.4, range: 17, half: 0.24 };
const DRIFT: ShotShape = { speed: 5.6, range: 14, half: 0.24 };

export const UNQUIET = {
  phases: [0.64, 0.33],
  speed: [1, 1, 1.12],
  pace: [1, 1, 1.1],
  sprint: { from: 5, speed: 1.45 },
  intro: 4.4,
  outro: 3.4,
  spoils: 99,
  patience: 0.9,
  crowded: { time: 0.9, reach: 2.4 },
  sore: { limit: 0.045, forgets: 0.011 },
  open: 1.35,
  spin: { speed: 0, turn: 1, steer: 0 },
  poise: { back: 9, rest: 12 },
  push: { reach: 9, speed: 13 },
  chill: 0.25,
  gold: 0,
  prize: null,
  /** Metres from the tomb to the wall. */
  arena: 12.1,
  /** Half of the tomb, with room around it for somebody who does not touch it. */
  tomb: 2.5,
  /** Seconds between two uses of the same special move, for each phase. */
  again: {
    pass: [[5, 8], NEVER, NEVER],
    dodge: [[2.6, 4], NEVER, NEVER],
    splinters: [[7, 11], NEVER, NEVER],
    volley: [NEVER, [6, 9], NEVER],
    well: [NEVER, [9, 13], [11, 15]],
    sink: [NEVER, NEVER, [6, 9]],
    wisps: [NEVER, NEVER, [9, 13]],
    snuff: [NEVER, NEVER, [6.5, 9.5]],
    tear: [NEVER, NEVER, [8, 12]],
  } satisfies Record<string, readonly [Range, Range, Range]>,
  pass: {
    /** Metres, metres a second, and the crack that stays behind. */
    far: 7.5,
    reach: 0.95,
    crack: { half: 2.4, warn: 0.75, damage: 0.9 },
  },
  /** Metres to the side, and how often it notices what is coming. */
  dodge: { metres: 3.2, sees: 3.8, chance: 0.75 },
  splinters: { count: [5, 7, 5], apart: 0.23, volleys: [1, 3, 2], gap: 0.34 },
  echo: {
    /** Seconds before each of them strikes, and how long they stand there afterwards. */
    warn: { foreman: 1.05, warden: 1, hand: 1, root: 1.05 },
    stays: { foreman: 2.5, warden: 2.3, hand: 2.5, root: 2.5 },
    /** Seconds it takes to come down or to run through. */
    falls: 0.16,
    fades: 0.7,
    foreman: { radius: 2.9, ring: 5.4, wait: 0.62, softer: 0.6 },
    warden: { half: 0.9, back: 7 },
    hand: { radius: 2.7 },
    root: { half: 0.78, from: 2.3, lanes: 3, apart: 0.62 },
    /** Share of the whole health that each of them carries. */
    health: 0.046,
    /** After so many have been shattered it loses its hold and falls to the ground for so many seconds. */
    needed: 3,
    down: 5.6,
  },
  dark: {
    /** Damage that it takes in the dark and in the light. */
    unseen: 0.3,
    seen: 1.15,
    /** Seconds it lies there after it has run into the light. */
    burned: 2.4,
    /** Seconds until it can be seen or cannot be seen any more, and how much of it is left in the dark. */
    fades: 0.45,
    left: 0.86,
  },
  wisps: { count: 4, gap: 0.16 },
  tear: { lanes: 5, warn: 0.95, half: 2.7, from: 2.4 },
  ritual: {
    /** Metres around a place, and seconds somebody has to stand there without being hurt. */
    radius: 1.35,
    needs: 2.3,
    /** What was already done fades this fast when somebody steps out. */
    fades: 0.45,
    /** Its scream before it starts, and the quiet after each seal. */
    first: 2.2,
    quiet: 1.3,
    /** Lines from the tomb to the wall, for each seal that is already set. */
    lanes: {
      count: [3, 4, 4, 5],
      every: [1.5, 1.35, 1.2, 1.1],
      warn: 0.95,
      half: 0.72,
      turn: 0.47,
      damage: 1.3,
    },
    /** Splinters in a slow spiral. */
    drift: { arms: 2, every: 0.3, turn: 0.31, damage: 0.6, from: 1, shape: DRIFT },
    /** Something falls onto the hero. */
    slam: { every: 4.4, from: 2, damage: 1.4 },
    /** Candles that burn again after each seal, by themselves. */
    candles: 2,
    /** Seconds until it is quiet, after the last one. */
    ends: 1.2,
  },
} as const;

/** Blows that follow each other without a pause. */
export const UNQUIET_STRINGS: readonly (readonly (readonly EnemyAttack[])[])[] = [
  [
    [cut, cutAgain, cutLast],
    [cut, cutAgain, cleave],
    [cut, cleave],
    [cut, cutAgain, dodge, pass],
  ],
  [[echo], [echo, echoAgain], [echo, volley]],
  [
    [claw, clawAgain],
    [claw, clawAgain, reap],
    [claw, reap],
  ],
];
