import type { ChampionId } from './champions.ts';
import type { BossKind, EnemyKind } from './enemies.ts';
import type { GrowthKind } from './growth.ts';
import type { Rarity, Slot } from './items/types.ts';
import type { BudKind, MarvelKind } from './marvels.ts';
import type { QuestSpot } from './quests/types.ts';
import type { PropKind, PropPlacement, RoomLight, RoomTemplate, RoomTraps } from './rooms/types.ts';
import type { BlessingId } from './wonders.ts';
import type { Basin, WorksPlan } from './works/types.ts';
import { barred } from './world/dens.ts';

export type Spot = readonly [number, number];

/** Shapes that are dug out of the rock, one after the other. All sizes in metres. */
export type Carve =
  /** A cave. `w` and `d` are half of its width and depth. */
  | { kind: 'oval'; x: number; z: number; w: number; d: number; turn?: number }
  | { kind: 'box'; x: number; z: number; w: number; d: number; turn?: number }
  /** A tunnel. `half` is half of its width. */
  | { kind: 'path'; points: readonly Spot[]; half: number }
  /** Rock that stays inside a cave. */
  | { kind: 'pillar'; x: number; z: number; w: number; d: number; turn?: number }
  /** Firm ground that leads through a danger. `half` is half of its width. */
  | { kind: 'bridge'; points: readonly Spot[]; half: number }
  /** A handmade room. Openings at its edges go on for `reach` metres. */
  | { kind: 'room'; x: number; z: number; map: readonly string[]; reach: number };

export interface Track {
  points: readonly Spot[];
  /** Runaway carts use this track. `called`: only when somebody rings for them. */
  carts?: boolean | 'called';
  /** Somebody rides on it, from one hall to the next. */
  ride?: true;
  /** The dark chambers in which it begins and ends. */
  dens?: readonly [Den | null, Den | null];
}

/** A dark chamber in the rock, where carts come from and disappear. The point is the middle of its bars. */
export interface Den {
  x: number;
  z: number;
  /** Direction of the rails, in degrees. */
  turn: number;
  /** Last point of the rails. */
  end: Spot;
}

/** Colour of the air in one place. All values are multiplied with or added to the normal look of the mine. */
export interface Mood {
  sky: number;
  ground: number;
  /** Brightness of the sky light, 1 is normal. */
  light: number;
  mist: number;
}

export interface Place {
  id: string;
  /** 1 to 10. Enemies get stronger with it. */
  depth: number;
  /** Left, top, right and bottom edge. */
  area: readonly [number, number, number, number];
  mood: Mood;
  /** How much water stands on the ground, or snow lies on it, 0 to 1. */
  water: number;
  /** Colour of the rock here. Mid grey (0xcccccc) leaves it as it is. */
  stone: number;
  /** How far the curse has grown into the floor, 0 to 1. */
  veins: number;
}

/** What several kinds of marked spots have in common. The id is written into saved games: never change it. */
export interface Marked {
  id: string;
  x: number;
  z: number;
}

export type CampSpot = Marked;

/** A group of enemies that lives somewhere. */
export interface PackSpot extends Marked {
  radius: number;
  budget: number;
  kinds: readonly EnemyKind[];
  elite?: boolean;
  /** Lives here until it is beaten once. */
  champion?: ChampionId;
  /** A strong one leads them. The door stays shut until it is beaten, and it never comes back. */
  guard?: boolean;
  /** That one has to be one of these, because of what it carries. */
  bearer?: EnemyKind;
  /** A handful that only fills a corner. Beaten once, it stays beaten until the hero leaves the level. */
  small?: true;
  /** A strong one stands in the same cave with a group of its own. Nobody heavy lives here, and nobody comes back. */
  beside?: true;
}

/** A vein of gems. It needs a pickaxe. */
export interface OreSpot extends Marked {
  turn: number;
  /** The first one of a game, beside the one who shows how it is done. */
  first?: true;
}

export interface ChestSpot extends Marked {
  turn?: number;
  rich?: boolean;
  /** Stays locked until this ambush is won. */
  ambush?: string;
  /** Always holds this, so everybody understands early what chests are for. */
  gift?: { slot: Slot; rarity: Rarity };
  /** Stands in this hidden room. */
  hollow?: string;
}

/** Where the trader may stand with his cart. */
export interface TraderSpot extends Marked {
  turn: number;
}

/** Something to remember one of the miners by. */
export type KeepsakeSpot = Marked;

export interface GateSpot extends Marked {
  turn: number;
  /** Position and direction of the lever that opens it for good. */
  lever?: readonly [number, number, number];
  /** Opens for whoever carries the grave seal of this boss. */
  boss?: string;
}

/** Loose stones in front of a secret. A heavy attack or an explosion breaks them. */
export interface CrackSpot extends Marked {
  turn: number;
}

export type HollowKind = 'hoard' | 'lair' | 'forge';

/** A room behind whole rock. The point is the middle of its false wall. */
export interface HollowSpot extends Marked {
  kind: HollowKind;
  /** From the wall out into the cave, in degrees. */
  turn: number;
  room: { x: number; z: number; r: number };
}

/** Something that answers when somebody touches it. */
export interface WonderSpot extends Marked {
  kind: 'shrine' | 'well' | 'gong';
  turn: number;
  /** What the altar gives. */
  gift?: BlessingId;
}

/** Something that only one stage has. It is never saved: whoever comes back finds it as it was. */
export interface MarvelSpot extends Marked {
  kind: MarvelKind;
  r: number;
  turn: number;
  /** What a bud becomes. */
  bud?: BudKind;
  /** Where the bird hangs that sings as long as the air is good. */
  bird?: Spot;
}

/** An anvil behind the hall of a boss. */
export interface ForgeSpot extends Marked {
  /** The hidden room in which it stands. */
  hollow: string;
  /** Where somebody works, if somebody has come. */
  smith: Spot;
}

/** A grave, a statue or a block of ice with somebody in it. */
export interface SleeperSpot extends Marked {
  turn: number;
  scale: number;
  model: PropKind;
  kind: EnemyKind;
}

/** A fight that locks its exits until it is won. */
export interface AmbushSpot extends Marked {
  /** The trap snaps shut when the player comes this close. */
  radius: number;
  /** Bars that rise: x, z and direction. */
  bars: readonly (readonly [number, number, number])[];
  spawns: readonly Spot[];
  waves: readonly number[];
  kinds: readonly EnemyKind[];
  elite?: boolean;
  /** A crystal of the curse hangs in the middle. It breaks when the fight is won. */
  heart?: boolean;
}

/** The hall of a boss. The fight begins as soon as the player stands in it. */
export interface BossSpot extends Marked {
  kind: BossKind;
  /** Where he looks while he waits. */
  turn: number;
  /** Left, top, right and bottom edge. */
  hall: readonly [number, number, number, number];
  bars: readonly (readonly [number, number, number])[];
  /** Pillars that carry the ceiling, and half of their width. */
  pillars: readonly Spot[];
  girth: number;
  /** Snow lies on the ice until the storm blows it away: middle and half size. */
  snow?: readonly [number, number, number, number];
  /** Lava that turns to stone when it is over: left, top, right and bottom edge. */
  lake?: readonly [number, number, number, number];
  /** Empty places around a tomb, one for every seal. */
  seats?: readonly Spot[];
  /** Where the treasure falls, if not where the body lies. */
  trophy?: Spot;
}

/** Everything the player can explore. Practice rooms leave this out. */
export interface Realm {
  places: readonly Place[];
  camps: readonly CampSpot[];
  packs: readonly PackSpot[];
  chests: readonly ChestSpot[];
  keepsakes: readonly KeepsakeSpot[];
  traders: readonly TraderSpot[];
  gates: readonly GateSpot[];
  cracks: readonly CrackSpot[];
  hollows: readonly HollowSpot[];
  /** Sidequests, and gems in the rock. */
  quests: readonly QuestSpot[];
  ores: readonly OreSpot[];
  forges: readonly ForgeSpot[];
  wonders: readonly WonderSpot[];
  marvels: readonly MarvelSpot[];
  /** Holes in the rock in which small animals live. */
  critters: readonly Spot[];
  sleepers: readonly SleeperSpot[];
  ambushes: readonly AmbushSpot[];
  bosses: readonly BossSpot[];
  /** Levers, bridges, traps and everything else that moves. */
  works?: WorksPlan;
  /** The shaft behind a boss. */
  exit: Spot | null;
  /** The door to the next level, and the one the hero came through. */
  door: DoorSpot | null;
  back: DoorSpot | null;
}

/** A door in a wall in the north. It looks south, so the hero always sees it. */
export type DoorSpot = Marked;

export type VillagerId = 'odo' | 'karin' | 'lene';

export interface VillagerSpot extends Marked {
  id: VillagerId;
  /** Where they look while nobody talks to them, in degrees. */
  turn: number;
}

/**
 * Open land under the night sky, where the story begins. Rock is only the cliff behind it,
 * woods close the clearing.
 */
export interface Village {
  mood: Mood;
  /** Where people can walk. Everything around it is forest. */
  clearing: readonly Carve[];
  /** Trodden earth between the houses. */
  roads: readonly { points: readonly Spot[]; half: number }[];
  villagers: readonly VillagerSpot[];
  /** The boards in front of the mine: middle, direction, half width and half depth. */
  boards: { x: number; z: number; turn: number; w: number; d: number };
  /** Whoever goes further north than this has stepped into the mine. */
  threshold: number;
  fire: Spot;
}

/** It gets thicker (or thinner) from one point to the other. 0: nothing, 1: everything is covered. */
export interface Growth {
  kind: GrowthKind;
  from: Spot;
  to: Spot;
  low: number;
  high: number;
  /** It comes from the neighbouring stage, and brings its light along. */
  visits?: true;
}

/** One connected world without loading screens: a practice room, the village or a level. */
export interface GameMap {
  id: string;
  /** Practice rooms and the village belong to the first. */
  layer?: number;
  /** The layer whose stone, light and people it shares. */
  look?: number;
  level?: number;
  /** Left, top, right and bottom edge. */
  bounds: readonly [number, number, number, number];
  carve: readonly Carve[];
  /** Slippery ground, in the same shapes. */
  ice?: readonly Carve[];
  /** Melted rock, in the same shapes. Pillars are islands in it. */
  lava?: readonly Carve[];
  /** Poison water, and clear water that washes it off. */
  bog?: readonly Carve[];
  ponds?: readonly Carve[];
  /** Ground that is not there. Pillars are islands and bridges in it. */
  chasm?: readonly Carve[];
  /** Melted rock glows below it, instead of nothing at all. */
  molten?: true;
  /** Deep water. The ground really goes down there. */
  basins?: readonly Basin[];
  /** What has crept in from another stage. */
  growth?: Growth;
  /** The look whose rock or walls it borrows: old halls in the jungle, a shift of the mine in the ice. */
  stone?: number;
  props: readonly PropPlacement[];
  lights: readonly RoomLight[];
  tracks: readonly Track[];
  traps?: RoomTraps;
  start: Spot;
  spawns: readonly Spot[];
  realm?: Realm;
  village?: Village;
}

/** A single handmade room as a map of its own, for practice. */
export const roomMap = (t: RoomTemplate): GameMap => ({
  id: t.id,
  bounds: [-15, -10, 15, 10],
  carve: [{ kind: 'room', x: 0, z: 0, map: t.map, reach: 6 }],
  props: t.props,
  lights: t.lights,
  tracks: t.rails ? [barred({ points: t.rails, carts: t.traps?.carts ?? false }, t.props)] : [],
  traps: t.traps,
  start: t.start,
  spawns: t.spawns,
});
