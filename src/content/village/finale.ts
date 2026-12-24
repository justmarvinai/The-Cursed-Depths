import type { Spot } from '../map.ts';
import type { Shot } from './opening.ts';

/** The end of the story. Three places, one after the other: where the curse began, the mine above it, the village. */
export const PARTS = ['tomb', 'mine', 'village'] as const;
export type PartId = (typeof PARTS)[number];

/** The nine who never came home, in the order in which they walk. */
export type Soul = 'father' | 'foreman' | 'mats' | 'bertil' | 'miner';
export const NINE: readonly { who: Soul; scale: number; carries: 'lamp' | 'pickaxe' | 'bucket' | null }[] = [
  { who: 'father', scale: 1, carries: 'lamp' },
  { who: 'mats', scale: 0.7, carries: 'bucket' },
  { who: 'bertil', scale: 1, carries: 'pickaxe' },
  { who: 'miner', scale: 1.05, carries: null },
  { who: 'miner', scale: 0.96, carries: null },
  { who: 'miner', scale: 1.03, carries: 'pickaxe' },
  { who: 'miner', scale: 0.98, carries: null },
  { who: 'miner', scale: 1.01, carries: null },
  // He goes last, and counts them.
  { who: 'foreman', scale: 1.24, carries: null },
];

/** One way that one of them walks. Times are seconds since the part began. */
export interface Walk {
  /** Number in `NINE`. */
  who: number;
  from: number;
  to: number;
  /** Metres per second. */
  pace: number;
  path: readonly Spot[];
  /** Seconds they stand before they walk. */
  waits?: number;
  /** Where they look when they have arrived, in degrees. */
  turn?: number;
  /** Gets up from the ground first. */
  rises?: boolean;
  /** The sun takes them: they do not walk out of the picture. */
  sun?: boolean;
}

/** Something that happens at one moment, for eyes and ears. */
export interface Cue {
  at: number;
  what: 'dark' | 'souls' | 'home' | 'sunrise' | 'knock' | 'stones';
  x: number;
  z: number;
}

export interface FinalPart {
  shots: readonly Shot[];
  /** The purple light goes out from here, at this moment, this many metres per second. */
  calm: { at: number; x: number; z: number; speed: number };
  walks: readonly Walk[];
  cues: readonly Cue[];
}

/** Middle of the burial chamber, counted from the middle of its place. */
const TOMB = { x: -5, z: -1 } as const;
/** Seconds between getting up and the first step. */
const RISE = 3.1;

const around = (turn: number, far: number): Spot => [
  TOMB.x + Math.sin((turn * Math.PI) / 180) * far,
  TOMB.z + Math.cos((turn * Math.PI) / 180) * far,
];

/** They get up where they fell, all around the tomb, and go out through the door in the south. */
const leave = (who: number, turn: number, far: number, waits: number): Walk => {
  const [x, z] = around(turn, far);
  const side = ((who % 3) - 1) * 0.7;
  return {
    who,
    from: 3 + who * 0.22,
    to: 19,
    pace: 1.55,
    waits: RISE + waits,
    rises: true,
    path: [
      [x, z],
      // Around the tomb, not through it
      ...(z < TOMB.z ? [[TOMB.x + (x < TOMB.x ? -4.6 : 4.6), TOMB.z + 1.4] as const] : []),
      [TOMB.x + (x - TOMB.x) * 0.5, TOMB.z + 8.2],
      [TOMB.x + side, TOMB.z + 12.4],
      [TOMB.x + side, TOMB.z + 19],
    ],
  };
};

const tomb: FinalPart = {
  shots: [
    {
      time: 7.6,
      from: [TOMB.x, TOMB.z + 0.6],
      to: [TOMB.x, TOMB.z + 1.4],
      zoom: [1.12, 0.92],
      tilt: [52, 58],
    },
    { time: 7.2, from: [TOMB.x, TOMB.z + 6.6], to: [TOMB.x, TOMB.z + 9], zoom: [1.5, 1.34], tilt: [43, 47] },
  ],
  calm: { at: 1.6, x: TOMB.x, z: TOMB.z, speed: 3.4 },
  walks: [
    leave(0, 24, 5.6, 0.6),
    leave(1, -28, 5.2, 1.3),
    leave(2, 64, 6.4, 1),
    leave(3, -70, 6.6, 1.2),
    leave(4, 112, 6.8, 1.4),
    leave(5, -116, 6.6, 1.7),
    leave(6, 150, 7.4, 1.9),
    leave(7, -152, 7.2, 2.2),
    leave(8, 178, 5.8, 3),
  ],
  cues: [
    { at: 1.6, what: 'dark', x: TOMB.x, z: TOMB.z },
    { at: 3, what: 'souls', x: TOMB.x, z: TOMB.z + 3 },
  ],
};

/** The way up out of the deep, in the north-east of the Crystal Vein, from its mouth backwards. */
const SHAFT: readonly Spot[] = [
  [-3, -5.4],
  [3, -6],
  [5.2, -9.6],
  [6.6, -12.8],
];

/** Whoever stands this many metres down the shaft when the picture begins. */
function waiting(far: number): readonly Spot[] {
  const way: Spot[] = [SHAFT[0]];
  let left = far;
  for (let i = 1; i < SHAFT.length && left > 0; i++) {
    const [ax, az] = SHAFT[i - 1];
    const [bx, bz] = SHAFT[i];
    const part = Math.min(1, left / Math.hypot(bx - ax, bz - az));
    way.unshift([ax + (bx - ax) * part, az + (bz - az) * part]);
    left -= Math.hypot(bx - ax, bz - az);
  }
  return way;
}

/** Up through the Crystal Vein, one behind the other, with a lamp in front. */
const climb = (who: number): Walk => ({
  who,
  from: 0.1,
  to: 14,
  pace: 1.7,
  path: [
    ...waiting(who * 1.05),
    [-9.4, -3.6 + (who % 2) * 0.6],
    [-14.6, 2 + (who % 3) * 0.35],
    [-17.4, 4.9],
    [-22, 5],
    [-31, 4.5],
  ],
});

const mine: FinalPart = {
  shots: [{ time: 9.4, from: [-9.6, -1.4], to: [-16, 2.8], zoom: [1.12, 1.02], tilt: [50, 54] }],
  calm: { at: 1.3, x: 0, z: -9, speed: 2.7 },
  walks: NINE.map((_, i) => climb(i)),
  cues: [{ at: 1.3, what: 'dark', x: -4, z: -6 }],
};

/** The mouth of the mine in the village. */
const DOOR = { x: 0, z: -8.3 } as const;
/** The sun comes with the ninth bar of the music, when the melody of the lamplighter changes from minor to major. */
export const MORNING = { at: 27.4, takes: 11 } as const;

/** Seven of the nine graves in Ashfold, for those whom nobody is waiting for tonight. */
const GRAVES: readonly Spot[] = [
  [8, -3.2],
  [8.32, -4.7],
  [9.42, -3.2],
  [9.74, -4.7],
  [10.84, -3.2],
  [11.16, -4.7],
  [12.26, -3.2],
];

/** Out through the stones, which cannot stop them any more. */
const emerge = (who: number, from: number): Walk => ({
  who,
  from,
  to: 18.6,
  pace: 1.75,
  path: [
    [DOOR.x + ((who % 3) - 1.2) * 0.55, -10.6],
    [DOOR.x - 0.3 + ((who % 3) - 1.2) * 0.5, -5.8],
    // Between Lene and the old cart
    [1.7, -4.4 + (who % 3) * 0.25],
    [4.7, -4.2 + (who % 3) * 0.15],
    [6.2, -2.4],
    [9, -1.6],
  ],
});

/** Everybody stands at a grave with their own name on it, until it gets light. */
const stand = (who: number): Walk => {
  const [x, z] = GRAVES[who - 2];
  return {
    who,
    from: 18.6 + who * 0.16,
    to: MORNING.at + 8.8 + (who % 5) * 0.65,
    pace: 1.1,
    path: [
      [Math.max(6.2, x - 2.6 - (who % 2) * 0.7), Math.min(-1.1, z + 2.8)],
      // Those in the second row pass between two of the first.
      ...(z < -4 ? [[x + 0.42, -2.3] as const] : []),
      [x + 0.1, z + 0.95],
    ],
    turn: who % 2 ? 14 : -12,
    sun: true,
  };
};

const village: FinalPart = {
  shots: [
    { time: 9.6, from: [0.3, -6.9], to: [0.8, -6], zoom: [1.36, 1.5], tilt: [36, 40] },
    { time: 9, from: [1.9, -5.7], to: [1.8, -5.5], zoom: [2.15, 2.4], tilt: [36, 34] },
    { time: 10, from: [10.2, -2.4], to: [8.9, -2.3], zoom: [1.62, 1.8], tilt: [42, 38] },
    { time: 10.6, from: [6.6, -0.6], to: [4.4, 1], zoom: [1.1, 0.84], tilt: [44, 52] },
    { time: 11.4, from: [0.2, -5.4], to: [0.3, -4.6], zoom: [1.3, 1.42], tilt: [38, 42] },
    { time: 9.4, from: [0.6, -3.4], to: [1, 2.2], zoom: [1.24, 0.86], tilt: [44, 55] },
  ],
  calm: { at: 1.4, x: DOOR.x, z: -5.4, speed: 2.6 },
  walks: [
    // He stops where somebody has been waiting for him with his own lamp.
    {
      who: 0,
      from: 3.4,
      to: MORNING.at + 10.6,
      pace: 1.25,
      path: [
        [0, -11],
        [0.1, -7.6],
        [1.34, -5.62],
      ],
      turn: 104,
      sun: true,
    },
    ...[1, 2, 3, 4, 5, 6, 7, 8].map((who) => emerge(who, 4.2 + who * 0.56)),
    // The boy goes to his mother.
    {
      who: 1,
      from: 18.8,
      to: MORNING.at + 11.2,
      pace: 1.05,
      path: [
        [5.5, 0.2],
        [6.6, -1.08],
      ],
      turn: 118,
      sun: true,
    },
    ...[2, 3, 4, 5, 6, 7, 8].map(stand),
  ],
  cues: [
    { at: 1.4, what: 'dark', x: DOOR.x, z: -8 },
    { at: 3.8, what: 'souls', x: DOOR.x, z: -8 },
    { at: 20.4, what: 'home', x: 7, z: -1.6 },
    { at: MORNING.at, what: 'sunrise', x: 6, z: 0 },
    { at: 40.6, what: 'knock', x: DOOR.x, z: DOOR.z },
    { at: 41.6, what: 'knock', x: DOOR.x, z: DOOR.z },
    { at: 42.6, what: 'knock', x: DOOR.x, z: DOOR.z },
    { at: 45.2, what: 'stones', x: DOOR.x, z: DOOR.z },
  ],
};

/** Positions are counted from the middle of the place in which a part is shown. */
export const FINALE: Readonly<Record<PartId, FinalPart>> = { tomb, mine, village };

/** A part of the end where its place really is. */
export function partAt(id: PartId, [dx, dz]: Spot): FinalPart {
  const part = FINALE[id];
  const move = ([x, z]: Spot): Spot => [x + dx, z + dz];
  return {
    shots: part.shots.map((s) => ({ ...s, from: move(s.from), to: move(s.to) })),
    calm: { ...part.calm, x: part.calm.x + dx, z: part.calm.z + dz },
    walks: part.walks.map((w) => ({ ...w, path: w.path.map(move) })),
    cues: part.cues.map((c) => ({ ...c, x: c.x + dx, z: c.z + dz })),
  };
}

/** How the hero comes out: seconds of the last part, a share of running, and where they stop. */
export const RETURN = { at: 46.4, pace: 0.4, from: -11.4, to: -1.2 } as const;
