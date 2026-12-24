import type { EnemyKind } from './enemies.ts';
import type { PropKind } from './rooms/types.ts';

/** Graves, statues and blocks of ice that are not as dead as they look. Reasons: docs/BALANCE.md */
export const SLEEPER = {
  /** How many wait in one level. */
  count: (level: number): number => 4 + Math.floor(level / 2),
  /** Whoever comes this close wakes them, in metres. Nobody knows which ones, and nobody knows exactly when. */
  wake: [3.1, 5],
  /** Seconds in which it shakes and crumbles, before anybody stands there. */
  warns: 1.05,
  /** Neighbours this close wake up as well, one after the other. */
  chain: 7.5,
  gap: 0.5,
  /** Somebody who broke out needs a moment. */
  dazed: 0.75,
  /** A heavy blow opens the shell from outside, and whoever is in it does not expect that. */
  stunned: 1.7,
  /** Seconds between two small signs that something is in there, and how close one has to be. */
  murmur: [5, 10],
  hears: 9,
  /** Share of them that is an elite, from level 3 on. */
  elite: 0.14,
  /** Distance to the beginning, to fires and to traders. */
  calm: 13,
} as const;

/** How somebody comes out: up from the ground, or by breaking what is around them. */
export type Shell = 'earth' | 'stone' | 'ice' | 'ash' | 'roots';

interface Hiding {
  shell: Shell;
  kinds: readonly EnemyKind[];
  /** What is left behind. */
  leaves: PropKind | null;
  /** How big the rest is. */
  rest?: number;
}

export const HIDINGS: Partial<Record<PropKind, Hiding>> = {
  mineGrave: { shell: 'earth', kinds: ['miner', 'miner', 'crawler', 'guard'], leaves: 'mineGraveOpen' },
  frostTombA: { shell: 'ice', kinds: ['frozenMiner'], leaves: 'frostRockB', rest: 0.6 },
  frostTombB: { shell: 'ice', kinds: ['frozenMiner', 'iceHunter'], leaves: 'frostRockB', rest: 0.6 },
  lavaStatue: { shell: 'stone', kinds: ['fireDemon', 'lavaGolem'], leaves: 'lavaRockB', rest: 0.7 },
  lavaKneeler: { shell: 'ash', kinds: ['fireDemon', 'cinderPriest', 'salamander'], leaves: null },
  jungleHeld: { shell: 'roots', kinds: ['rootwalker'], leaves: 'jungleRootB', rest: 0.6 },
  jungleStatue: { shell: 'stone', kinds: ['hornedBeetle', 'bladeMantis'], leaves: 'jungleRockB', rest: 0.8 },
  tombGrave: { shell: 'earth', kinds: ['delver', 'delver', 'shardCaster'], leaves: 'tombGraveOpen' },
  tombCoffinA: { shell: 'earth', kinds: ['delver', 'shade'], leaves: 'tombCoffinB' },
  tombMourner: { shell: 'stone', kinds: ['graveSinger', 'shade'], leaves: 'tombRubbleB', rest: 0.8 },
  tombGuard: { shell: 'stone', kinds: ['tombGuardian'], leaves: 'tombRubbleA', rest: 0.85 },
};
