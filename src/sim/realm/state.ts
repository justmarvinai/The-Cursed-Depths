import { type Appearance, PLAIN_LOOK } from '../../content/appearance.ts';
import type { ChampionId } from '../../content/champions.ts';
import type { HeroClass } from '../../content/classes.ts';
import { type CosmeticId, noWears, type Wears } from '../../content/cosmetics.ts';
import { firstGear, type Gear } from '../../content/gear.ts';
import type { GameMap, Realm } from '../../content/map.ts';
import type { QuestRecord } from '../../content/quests/types.ts';
import { type Attributes, noAttributes } from '../items/stats.ts';
import type { BossRecord } from './bossFight.ts';
import type { TraderState } from './trader.ts';

/**
 * Everything about one game that has to be remembered. Plain data, so it can be saved as it is.
 * Marked spots of the map are known by their id.
 */
export interface RunState {
  seed: number;
  /** One life. */
  hard: boolean;
  /** 1 is the Old Mine. */
  layer: number;
  /** 1 to 10. The last one belongs to the boss. */
  level: number;
  /** Where the player stands, and the last camp where they have rested. */
  x: number;
  z: number;
  camp: string;
  health: number;
  potions: number;
  /** The flame of the Lanternbearer's Grace has not been used since the last fire. */
  grace: boolean;
  gold: number;
  time: number;
  kills: number;
  deaths: number;
  /** Counts up with every rest. New enemies come with it. */
  night: number;
  camps: string[];
  chests: string[];
  gates: string[];
  cracks: string[];
  /** Hidden rooms that were found. */
  hollows: string[];
  keepsakes: string[];
  ambushes: string[];
  /** Named enemies that were beaten. */
  champions: ChampionId[];
  /** Groups whose strong one was beaten. */
  guards: string[];
  /** Those who came out of graves and statues and were beaten. */
  risen: string[];
  /** Halls that the shadow has left. */
  freed: string[];
  places: string[];
  /** What happened with each boss, by its id. */
  bosses: Record<string, BossRecord>;
  /** Has walked into the mine. Before that, the story begins outside. */
  entered: boolean;
  /** Has seen the end of what there is so far. */
  finished: boolean;
  /** Enemies that are gone until the next rest: who of each pack still lives. Small groups stay beaten. */
  packs: Record<string, number[]>;
  /** Explored squares of each level, packed. */
  fogs: Record<string, string>;
  /** What is broken in each level, packed like the fog. */
  smashed: Record<string, string>;
  charLevel: number;
  xp: number;
  points: number;
  attributes: Attributes;
  /** Who goes down there. A game that is older than the classes has not chosen yet. */
  hero: HeroClass;
  look: Appearance;
  chosen: boolean;
  gear: Gear;
  scraps: number;
  cores: number;
  /** The deepest stage for which the smith has a pattern. */
  pattern: number;
  /** Groups that the Gravedigger's Pick has counted. */
  graves: number;
  /** Things without any use, and which of them are worn. */
  owned: CosmeticId[];
  wears: Wears;
  trader: TraderState | null;
  /** What happened in each errand, by the id of its tale. */
  quests: Record<string, QuestRecord>;
  /** Owns a pickaxe, gems in the pouch, and veins that are empty. */
  pick: boolean;
  shards: number;
  ores: string[];
  /** Shrines whose blessing was used, and other things that work only once. */
  shrines: string[];
  /** Mine carts that were pushed or searched. */
  carts: string[];
  /** Machines that stay as somebody has left them: bridges that are down, valves that are shut, traps that are dead. */
  works: string[];
}

/** Where a new hero stands: the beginning of a level. */
export interface Threshold {
  layer: number;
  level: number;
  map: Pick<GameMap, 'start'>;
  realm: Pick<Realm, 'camps'>;
}

export const newRun = (
  seed: number,
  hard: boolean,
  { layer, level, map, realm }: Threshold,
  camp = realm.camps[0]?.id ?? '',
): RunState => ({
  seed,
  hard,
  layer,
  level,
  x: map.start[0],
  z: map.start[1],
  camp,
  health: 0,
  potions: 0,
  grace: true,
  gold: 0,
  time: 0,
  kills: 0,
  deaths: 0,
  night: 0,
  camps: [camp],
  chests: [],
  gates: [],
  cracks: [],
  hollows: [],
  keepsakes: [],
  ambushes: [],
  champions: [],
  guards: [],
  risen: [],
  freed: [],
  places: [],
  bosses: {},
  entered: false,
  finished: false,
  packs: {},
  fogs: {},
  smashed: {},
  charLevel: 1,
  xp: 0,
  points: 0,
  attributes: noAttributes(),
  hero: 'knight',
  look: PLAIN_LOOK,
  chosen: true,
  gear: firstGear(),
  scraps: 0,
  cores: 0,
  pattern: 1,
  graves: 0,
  owned: [],
  wears: noWears(),
  trader: null,
  quests: {},
  pick: false,
  shards: 0,
  ores: [],
  shrines: [],
  carts: [],
  works: [],
});
