import type { RemarkId } from './text/remarks.ts';

export interface RemarkRule {
  /** How likely the hero says something when it happens. */
  chance: number;
  /** Seconds until the same thing is worth a word again. */
  again: number;
  /** Also in the middle of a fight. Everything else waits, or is forgotten. */
  fight?: boolean;
  /** Seconds that it may wait for a quiet moment. */
  waits?: number;
  /** Comes even if the hero has just said something. */
  urgent?: boolean;
  /** What is heard with it. The usual one is a hum. */
  sound?: 'heroChuckles' | 'heroShivers' | 'heroCoughs' | 'heroSighs' | 'none';
}

/** Seconds of silence between two remarks, so that nobody gets tired of them. */
export const REMARK = {
  pause: [13, 26],
  /** After a new level has begun. */
  settles: 4,
  /** Seconds without a step, a blow or an enemy until the hero gets bored. */
  bored: 26,
  /** Enemies nearby that count as a crowd, and how many have to fall in so many seconds. */
  horde: 11,
  slaughter: { kills: 14, within: 9 },
  /** Share of health at the end of a fight. */
  close: 0.22,
  cold: 0.5,
  /** How much of the ground has to be covered before the hero notices it. */
  growth: 0.2,
  edge: 1.1,
  /** Metres to melted rock, and to something that belongs into another stage. */
  hot: 1.6,
  strange: 5,
} as const;

const often = { chance: 0.8, again: 90 } as const;
const sure = { chance: 1, again: 200, waits: 12 } as const;
const place = { chance: 1, again: 900, waits: 30 } as const;

export const REMARK_RULES: Readonly<Record<RemarkId, RemarkRule>> = {
  wet: { ...often, urgent: true, sound: 'none', fight: true },
  dripping: { ...often, waits: 4 },
  surfaced: { ...often, sound: 'none', urgent: true },
  freezing: { chance: 1, again: 150, sound: 'heroShivers', fight: true },
  thawed: { ...often, fight: true, urgent: true, sound: 'heroShivers' },
  burning: { chance: 0.7, again: 100, fight: true, urgent: true, sound: 'none' },
  scorching: { chance: 1, again: 420 },
  poisoned: { chance: 0.8, again: 120, fight: true, sound: 'none' },
  cleansed: { chance: 0.7, again: 180, sound: 'heroSighs' },
  held: { ...often, fight: true },
  dark: { chance: 1, again: 300 },
  gnawed: { chance: 1, again: 140, fight: true, urgent: true },
  greens: place,
  slimy: place,
  frosts: place,
  ashes: place,
  bones: place,
  gravels: place,
  strange: { ...place, again: 1200 },
  mine: place,
  jungle: place,
  frost: place,
  lava: place,
  tombs: place,
  bottom: place,
  horde: { chance: 0.75, again: 200, fight: true },
  slaughter: { chance: 0.8, again: 180, waits: 6 },
  close: { chance: 0.9, again: 180, waits: 8, sound: 'heroSighs' },
  leader: { chance: 0.7, again: 200, waits: 8 },
  bounces: { chance: 1, again: 260, fight: true },
  giant: { chance: 1, again: 60, waits: 25, sound: 'heroSighs' },
  fallen: { chance: 1, again: 60, waits: 8, sound: 'heroSighs' },
  plates: { chance: 0.8, again: 110, urgent: true, fight: true },
  pierced: { chance: 0.7, again: 150, fight: true },
  squashed: { chance: 0.9, again: 150, fight: true },
  edge: { chance: 0.9, again: 260 },
  falls: { chance: 0.9, again: 120, urgent: true, waits: 3 },
  hop: { chance: 0.16, again: 150, sound: 'none' },
  freed: { ...often, again: 50 },
  solved: { chance: 0.8, again: 80, waits: 5, sound: 'heroChuckles' },
  boards: { ...sure, urgent: true },
  bruised: { chance: 0.9, again: 90, sound: 'none', urgent: true, fight: true },
  arrived: { ...sure, sound: 'heroSighs' },
  horn: { ...sure, fight: true, urgent: true },
  treasure: { chance: 1, again: 60, waits: 6, sound: 'heroChuckles' },
  emptied: { chance: 0.7, again: 200, fight: true },
  potion: { chance: 0.8, again: 150, waits: 5 },
  secret: { chance: 1, again: 60, waits: 5 },
  shiny: { chance: 0.5, again: 200, waits: 4 },
  letter: { chance: 1, again: 60, waits: 15 },
  resting: { chance: 0.5, again: 260, waits: 4, sound: 'heroSighs' },
  sings: { chance: 0.45, again: 200 },
  gong: { chance: 0.9, again: 160, fight: true, urgent: true },
  critter: { chance: 0.4, again: 240 },
  mole: { chance: 0.8, again: 400, waits: 6 },
  wakes: { chance: 0.8, again: 180, fight: true },
  stronger: { chance: 0.35, again: 300, waits: 5 },
  bored: { chance: 1, again: 75 },
  gas: { chance: 1, again: 160 },
  gasBlew: { chance: 0.8, again: 120, waits: 5, sound: 'heroCoughs' },
  fed: { chance: 0.8, again: 150, fight: true },
  thinIce: { chance: 1, again: 200, fight: true },
  iceBroke: { chance: 0.9, again: 140, waits: 4, sound: 'heroChuckles', fight: true },
  whiteHot: { chance: 0.9, again: 200, fight: true },
  beyond: { chance: 1, again: 150, urgent: true, fight: true },
  returns: { chance: 0.7, again: 200, waits: 3 },
};
