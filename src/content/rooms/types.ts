/**
 * Handmade rooms. One character is one square metre: '#' is rock, '.' is floor.
 * The outline is softened and roughened when the room is built, so walls never look like blocks.
 */
export type PropKind =
  | 'crate'
  | 'workBlock'
  | 'workLampMine'
  | 'workLampFire'
  | 'workLampSoul'
  | 'workLampBud'
  | 'workLampIce'
  | 'barrel'
  | 'mineCart'
  | 'rockA'
  | 'rockB'
  | 'rockC'
  | 'crystals'
  | 'bucket'
  | 'sack'
  | 'shovel'
  | 'pickaxeProp'
  | 'ropeCoil'
  | 'bones'
  | 'post'
  | 'beam'
  | 'brace'
  | 'lantern'
  | 'gate'
  | 'bars'
  | 'oreVein'
  | 'signpost'
  | 'rubble'
  | 'stones'
  | 'cot'
  | 'table'
  | 'stool'
  | 'bench'
  // Fixed parts of things the player can use
  | 'campfire'
  | 'chest'
  | 'strongbox'
  | 'leverBase'
  | 'cairn'
  | 'sealStone'
  | 'deepShaft'
  | 'doorFrame'
  // The village above the mine
  | 'house'
  | 'barn'
  | 'fir'
  | 'firSmall'
  | 'stump'
  | 'grass'
  | 'grassTall'
  | 'well'
  | 'fence'
  | 'woodpile'
  | 'graveMark'
  | 'minePortal'
  // The Frost Caverns
  | 'frostCrystals'
  | 'frostSpiresA'
  | 'frostSpiresB'
  | 'frostFringe'
  | 'mineGrave'
  | 'mineGraveOpen'
  | 'frostTombA'
  | 'frostTombB'
  | 'frostPane'
  | 'frostSled'
  | 'frostTent'
  | 'frostFlag'
  | 'frostDrift'
  | 'frostRockA'
  | 'frostRockB'
  | 'frostCocoon'
  | 'frostNet'
  | 'frostStove'
  // The Lava Chambers
  | 'lavaColumnsA'
  | 'lavaColumnsB'
  | 'lavaColumnsC'
  | 'lavaRockA'
  | 'lavaRockB'
  | 'lavaEmber'
  | 'lavaAsh'
  | 'lavaBrazier'
  | 'forgeHearth'
  | 'forgeAnvil'
  | 'forgeRack'
  // Things that answer when somebody touches them
  | 'shrine'
  | 'wishWell'
  | 'gongFrame'
  | 'workCanary'
  | 'lavaBasin'
  | 'tombMirror'
  | 'lavaOven'
  | 'lavaIngots'
  | 'lavaMould'
  | 'lavaAnvil'
  | 'lavaCrucible'
  | 'lavaStatue'
  | 'lavaKneeler'
  | 'lavaAltar'
  | 'lavaRibs'
  // The Enchanted Jungle
  | 'jungleFernA'
  | 'jungleFernB'
  | 'jungleLeaf'
  | 'jungleGrass'
  | 'jungleMoss'
  | 'junglePads'
  | 'jungleVines'
  | 'jungleCapA'
  | 'jungleCapB'
  | 'jungleCapSmall'
  | 'jungleBloom'
  | 'jungleLantern'
  | 'jungleRootA'
  | 'jungleRootB'
  | 'jungleRockA'
  | 'jungleRockB'
  | 'jungleStump'
  | 'jungleTrunk'
  | 'jungleStatue'
  | 'jungleHeld'
  | 'jungleHollow'
  // The Origin of the Curse
  | 'tombBrazier'
  | 'tombShardsA'
  | 'tombShardsB'
  | 'tombCoffinA'
  | 'tombCoffinB'
  | 'tombSarcophagus'
  | 'tombNiche'
  | 'tombUrnA'
  | 'tombUrnB'
  | 'tombRubbleA'
  | 'tombRubbleB'
  | 'tombStump'
  | 'tombMourner'
  | 'tombGuard'
  | 'tombSlab'
  | 'tombCloth'
  | 'tombTablet'
  | 'tombGrave'
  | 'tombGraveOpen'
  | 'tombFloatA'
  | 'tombFloatB'
  | 'tombDoor'
  | 'tombGrand'
  // Cracked pillars that a heavy blow brings down, one for each layer
  | 'minePillar'
  | 'frostPillar'
  | 'lavaPillar'
  | 'junglePillar'
  | 'tombPillar';

export interface PropPlacement {
  kind: PropKind;
  x: number;
  z: number;
  y?: number;
  /** Turn around the vertical axis, in degrees. */
  turn?: number;
  /** Full rotation in degrees for leaning or lying objects. Overrides turn. */
  tilt?: readonly [number, number, number];
  scale?: number;
  stretch?: readonly [number, number, number];
}

export interface RoomLight {
  kind: 'lantern' | 'crystal' | 'fire' | 'ice' | 'lava' | 'glow' | 'bloom' | 'soul';
  x: number;
  y: number;
  z: number;
  strength: number;
  /** Only three lights per room may cast shadows. */
  shadow?: boolean;
  /** Dark as long as this hidden room has not been found. */
  hollow?: string;
}

/** Traps are part of the room. Positions in metres. */
export interface RoomTraps {
  /** Plates: x, z and optionally half width and half depth. */
  spikes?: readonly (readonly [number, number, number?, number?])[];
  kegs?: readonly (readonly [number, number])[];
  /** Carts run along the room's rails. */
  carts?: boolean;
  /** Loose ceiling: x, z and radius. */
  rockfall?: readonly (readonly [number, number, number])[];
  /** Cracks that breathe ice: x, z and direction in degrees. */
  vents?: readonly (readonly [number, number, number])[];
  /** Spears of ice in a wall: x, z of the wall, and the direction they come out of it. */
  spears?: readonly (readonly [number, number, number])[];
  /** Flames out of a wall: x, z, direction in degrees, and when it is their turn, from 0 to 1. */
  jets?: readonly (readonly [number, number, number, number])[];
  /** Holes that spit lava. */
  geysers?: readonly (readonly [number, number])[];
  /** Basalt that floats on the lava and does not carry for long. */
  slabs?: readonly (readonly [number, number])[];
  /** Vines that wait for a foot, plants with teeth, mushrooms full of spores, and flowers full of clear water. */
  vines?: readonly (readonly [number, number])[];
  snappers?: readonly (readonly [number, number])[];
  puffs?: readonly (readonly [number, number])[];
  dewcups?: readonly (readonly [number, number])[];
  /** Cracks that tear open: x, z and the direction of their length in degrees. */
  rifts?: readonly (readonly [number, number, number])[];
  /** Places that pull everybody in. */
  wells?: readonly (readonly [number, number])[];
  /** Candles that a blow can light. */
  candles?: readonly (readonly [number, number])[];
  /** Clouds of darkness and the way they walk to and fro. */
  glooms?: readonly GloomPath[];
  /** Halls that belong to the shadow, until enough candles in them burn. */
  shadows?: readonly ShadowHall[];
}

export interface ShadowHall {
  id: string;
  /** Left, top, right and bottom edge. */
  area: readonly [number, number, number, number];
  /** Candles that have to burn at the same time. */
  needs: number;
}

export interface GloomPath {
  points: readonly (readonly [number, number])[];
  radius: number;
}

export interface RoomTemplate {
  id: string;
  map: readonly string[];
  props: readonly PropPlacement[];
  lights: readonly RoomLight[];
  /** Points of the rail track, from one wall to the other. */
  rails?: readonly (readonly [number, number])[];
  traps?: RoomTraps;
  start: readonly [number, number];
  spawns: readonly (readonly [number, number])[];
}

/** Ground shapes that block movement: circle radius, or box half-width and half-depth. */
export const PROP_COLLIDERS: Partial<Record<PropKind, { r: number } | { w: number; d: number }>> = {
  crate: { w: 0.5, d: 0.5 },
  workBlock: { w: 0.7, d: 0.7 },
  shrine: { r: 0.55 },
  wishWell: { r: 0.98 },
  gongFrame: { w: 1.0, d: 0.3 },
  workCanary: { r: 0.16 },
  lavaBasin: { r: 0.75 },
  tombMirror: { w: 0.75, d: 0.28 },
  barrel: { r: 0.46 },
  mineCart: { w: 0.82, d: 0.6 },
  rockA: { r: 0.5 },
  rockB: { r: 0.46 },
  rockC: { r: 0.42 },
  crystals: { r: 0.55 },
  post: { r: 0.24 },
  gate: { w: 2, d: 0.3 },
  bars: { w: 1.9, d: 0.2 },
  signpost: { r: 0.16 },
  cot: { w: 0.98, d: 0.44 },
  table: { w: 0.86, d: 0.48 },
  stool: { r: 0.24 },
  bench: { w: 0.66, d: 0.2 },
  campfire: { r: 0.84 },
  chest: { w: 0.52, d: 0.32 },
  strongbox: { w: 0.6, d: 0.36 },
  leverBase: { r: 0.32 },
  cairn: { r: 0.42 },
  sealStone: { r: 0.56 },
  deepShaft: { w: 1.76, d: 1.76 },
  house: { w: 2.5, d: 1.95 },
  barn: { w: 3, d: 1.75 },
  fir: { r: 0.34 },
  firSmall: { r: 0.3 },
  stump: { r: 0.36 },
  well: { r: 0.86 },
  fence: { w: 1.1, d: 0.1 },
  woodpile: { w: 0.95, d: 0.42 },
  graveMark: { r: 0.2 },
  frostCrystals: { r: 0.55 },
  frostSpiresA: { r: 0.46 },
  frostSpiresB: { r: 0.44 },
  mineGrave: { w: 0.48, d: 0.92 },
  mineGraveOpen: { w: 0.5, d: 0.94 },
  frostTombA: { r: 0.6 },
  frostTombB: { r: 0.6 },
  frostSled: { w: 1.1, d: 0.42 },
  frostTent: { w: 1.05, d: 1.05 },
  frostFlag: { r: 0.14 },
  frostRockA: { r: 0.52 },
  frostRockB: { r: 0.5 },
  frostCocoon: { r: 0.34 },
  frostStove: { r: 0.32 },
  lavaColumnsA: { r: 0.56 },
  lavaColumnsB: { r: 0.5 },
  lavaColumnsC: { r: 0.46 },
  lavaRockA: { r: 0.52 },
  lavaRockB: { r: 0.48 },
  lavaEmber: { r: 0.55 },
  lavaBrazier: { r: 0.4 },
  forgeHearth: { w: 1.2, d: 0.76 },
  forgeAnvil: { r: 0.46 },
  forgeRack: { w: 0.8, d: 0.26 },
  lavaOven: { w: 1.1, d: 0.72 },
  lavaIngots: { w: 0.55, d: 0.36 },
  lavaMould: { w: 0.82, d: 0.5 },
  lavaAnvil: { w: 0.5, d: 0.34 },
  lavaCrucible: { r: 0.52 },
  lavaStatue: { r: 0.62 },
  lavaKneeler: { r: 0.42 },
  lavaAltar: { w: 1.05, d: 0.5 },
  jungleCapA: { r: 0.34 },
  jungleBloom: { r: 0.4 },
  jungleLantern: { r: 0.26 },
  jungleRootA: { r: 0.42 },
  jungleRootB: { r: 0.4 },
  jungleRockA: { r: 0.52 },
  jungleRockB: { r: 0.48 },
  jungleStump: { r: 0.44 },
  jungleTrunk: { w: 1.7, d: 0.46 },
  jungleStatue: { r: 0.56 },
  jungleHeld: { r: 0.42 },
  jungleHollow: { r: 2.5 },
  tombBrazier: { r: 0.38 },
  tombShardsA: { r: 0.52 },
  tombShardsB: { r: 0.46 },
  tombCoffinA: { w: 0.42, d: 0.98 },
  tombCoffinB: { w: 0.48, d: 0.98 },
  tombSarcophagus: { w: 0.62, d: 1.24 },
  tombUrnA: { r: 0.28 },
  tombUrnB: { r: 0.28 },
  tombRubbleA: { r: 0.5 },
  tombRubbleB: { r: 0.42 },
  tombStump: { r: 0.5 },
  tombMourner: { r: 0.5 },
  tombGuard: { r: 0.56 },
  tombGrave: { w: 0.5, d: 0.92 },
  tombGraveOpen: { w: 0.6, d: 1.05 },
  tombDoor: { w: 0.95, d: 0.24 },
  tombGrand: { w: 1.3, d: 2 },
  minePillar: { r: 0.46 },
  frostPillar: { r: 0.46 },
  lavaPillar: { r: 0.46 },
  junglePillar: { r: 0.46 },
  tombPillar: { r: 0.46 },
};
