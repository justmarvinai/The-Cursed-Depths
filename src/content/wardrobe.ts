import type { HeroClass } from './classes.ts';
import { ARMOUR, type ArmourPiece } from './gear.ts';

/** Which models a class wears. The names are those of the files in `art/models`. */
export const FAMILY: Readonly<Record<HeroClass, string>> = {
  knight: 'plate',
  assassin: 'leather',
  barbarian: 'fur',
  viking: 'scale',
  lancer: 'chain',
  templar: 'vow',
};
export const armourModel = (hero: HeroClass, piece: ArmourPiece): string => `${FAMILY[hero]}-${piece}`;

/** The weapon of each class for every stage, from the one they brought along to the last. */
export const ARMS: Readonly<Record<HeroClass, readonly [string, string, string, string, string]>> = {
  knight: ['longsword', 'jungleLongsword', 'blade-of-the-gale', 'lavaLongsword', 'tombLongsword'],
  assassin: ['daggers', 'jungleDaggers', 'frostDaggers', 'ember-twins', 'tombDaggers'],
  barbarian: ['greatsword', 'jungleGreatsword', 'halvars-avalanche', 'furnace-blade', 'last-word'],
  viking: ['twinhammers', 'thunderhorn', 'frostTwinhammers', 'lavaTwinhammers', 'tombTwinhammers'],
  lancer: ['spear', 'jungleSpear', 'wardens-vigil', 'lavaSpear', 'tombSpear'],
  templar: ['hammer', 'jungleHammer', 'frostHammer', 'lavaHammer', 'gravediggers-pick'],
};

/** What Runa adds to every piece of a deeper stage: leaves, ice, embers, bone. The files are named like the look. */
const TRIMS: readonly (string | null)[] = [null, 'jungleTrim', 'frostTrim', 'lavaTrim', 'tombTrim'];
export const trimModel = (tier: number, piece: ArmourPiece): string | null => {
  const kind = TRIMS[tier - 1];
  return kind ? `${kind}-${piece}` : null;
};
export const ALL_TRIMS: readonly string[] = TRIMS.flatMap((kind) =>
  kind ? ARMOUR.map((p) => `${kind}-${p}`) : [],
);

/** Better work shows: the metal of a piece gets brighter with every step. */
const DULL = [0.8, 0.76, 0.72] as const;
const BRIGHT = [1.2, 1.15, 1.06] as const;
export const tintOf = (share: number): readonly [number, number, number] => [
  DULL[0] + (BRIGHT[0] - DULL[0]) * share,
  DULL[1] + (BRIGHT[1] - DULL[1]) * share,
  DULL[2] + (BRIGHT[2] - DULL[2]) * share,
];

/** The light of each stage: mine, jungle, frost, lava, tombs. Used where something is made for it. */
export const TIER_COLOR = [0xffc070, 0x7dff6a, 0x86d4ff, 0xff7a34, 0xb48cff] as const;
