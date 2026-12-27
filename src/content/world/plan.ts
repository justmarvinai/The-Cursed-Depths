import type {
  AmbushSpot,
  BossSpot,
  CampSpot,
  Carve,
  ChestSpot,
  CrackSpot,
  GateSpot,
  KeepsakeSpot,
  Mood,
  PackSpot,
  Spot,
  Track,
  TraderSpot,
} from '../map.ts';
import type { GloomPath, PropPlacement, RoomLight, RoomTemplate, ShadowHall } from '../rooms/types.ts';
import type { WorksBit } from '../works/move.ts';

/** How the space between the handmade spots is furnished. */
export interface Style {
  /** Metres between two lamps. */
  lamps: number;
  /** Metres between two groups of crystals. */
  crystals: number;
  /** Metres between two stacks of goods. */
  goods: number;
  /** Metres between two rocks. */
  rocks: number;
  /** Metres between two signs of the missing workers. */
  traces: number;
  /** Metres between two people in the ice, between two webs, and whether icicles stand instead of rocks. */
  tombs?: number;
  webs?: number;
  spires?: boolean;
  /** Metres between two people of ash, and between two ovens or moulds of the old smelters. */
  kneelers?: number;
  works?: number;
  /** Metres between two giant mushrooms, between two ferns, and between two people held by roots. */
  caps?: number;
  ferns?: number;
  held?: number;
  /** Metres between two groups of coffins, between two skulls in the walls, and between two people of stone. */
  coffins?: number;
  skulls?: number;
  mourners?: number;
}

/** One handmade place. All positions count from its centre. */
export interface PlacePlan {
  id: string;
  /** The level it belongs to, 1 to 10. */
  depth: number;
  mood: Mood;
  water: number;
  stone: number;
  veins: number;
  style: Style;
  carve: readonly Carve[];
  /** Handmade rooms that are part of this place. */
  stamps?: readonly { room: RoomTemplate; x: number; z: number; open?: boolean }[];
  props?: readonly PropPlacement[];
  lights?: readonly RoomLight[];
  tracks?: readonly Track[];
  spikes?: readonly Spot[];
  kegs?: readonly Spot[];
  rockfall?: readonly (readonly [number, number, number])[];
  /** Slippery ground. */
  ice?: readonly Carve[];
  /** Cracks that breathe ice, and spears in the walls: x, z and direction in degrees. */
  vents?: readonly (readonly [number, number, number])[];
  spears?: readonly (readonly [number, number, number])[];
  /** Melted rock. Pillars are islands and bridges in it. */
  lava?: readonly Carve[];
  /** Flames out of walls (x, z, direction, turn on the common clock), holes that spit lava, and floating basalt. */
  jets?: readonly (readonly [number, number, number, number])[];
  geysers?: readonly Spot[];
  slabs?: readonly Spot[];
  /** Poison water and clear water. Pillars are islands and bridges in it. */
  bog?: readonly Carve[];
  ponds?: readonly Carve[];
  /** Vines that wait for a foot, plants with teeth, mushrooms full of spores, and flowers full of clear water. */
  vines?: readonly Spot[];
  snappers?: readonly Spot[];
  puffs?: readonly Spot[];
  dewcups?: readonly Spot[];
  /** Ground that is not there. Pillars are islands and bridges in it. */
  chasm?: readonly Carve[];
  /** Cracks that tear open (x, z and direction), places that pull, candles to light, and clouds of darkness. */
  rifts?: readonly (readonly [number, number, number])[];
  wells?: readonly Spot[];
  candles?: readonly Spot[];
  glooms?: readonly GloomPath[];
  /** Halls that belong to the shadow. */
  shadows?: readonly ShadowHall[];
  camps?: readonly CampSpot[];
  packs?: readonly PackSpot[];
  chests?: readonly ChestSpot[];
  keepsakes?: readonly KeepsakeSpot[];
  traders?: readonly TraderSpot[];
  gates?: readonly GateSpot[];
  cracks?: readonly CrackSpot[];
  ambushes?: readonly AmbushSpot[];
  bosses?: readonly BossSpot[];
  /** Levers, bridges, traps, deep water and everything else that moves. */
  works?: WorksBit;
}

/** One cell of a level: a handmade place, or a cave that was dug for this game. */
export interface CellPlan extends PlacePlan {
  /** Its middle in the level. */
  x: number;
  z: number;
  /** Decides how it is furnished. */
  seed: number;
  /** Half of its width and depth, if it is smaller than the caves of an ordinary level. */
  half?: { w: number; d: number };
}

export const PLACE_HALF = { w: 30, d: 22 } as const;

/** How far around its middle a cell is furnished. */
export const halfOf = (p: CellPlan): { w: number; d: number } => p.half ?? PLACE_HALF;

/** Turn of a door that closes a way running in this direction. */
export const across = (dx: number, dz: number): number => Math.round((Math.atan2(dx, dz) * 180) / Math.PI);

export const oval = (x: number, z: number, w: number, d: number, turn = 0): Carve => ({
  kind: 'oval',
  x,
  z,
  w,
  d,
  turn,
});
export const pillar = (x: number, z: number, w: number, d: number, turn = 0): Carve => ({
  kind: 'pillar',
  x,
  z,
  w,
  d,
  turn,
});
export const box = (x: number, z: number, w: number, d: number, turn = 0): Carve => ({
  kind: 'box',
  x,
  z,
  w,
  d,
  turn,
});
export const way = (half: number, ...points: readonly Spot[]): Carve => ({ kind: 'path', half, points });

/** A narrow way through the void, over lava or through the bog. */
export const bridge = (half: number, ...points: readonly Spot[]): Carve => ({ kind: 'bridge', half, points });

/** Timber around a real gate that faces the camera. */
export const gateFrame = (x: number, z: number): PropPlacement[] => [
  { kind: 'post', x: x - 2.05, z },
  { kind: 'post', x: x + 2.05, z },
  { kind: 'beam', x, y: 3.12, z, stretch: [1.32, 1.1, 1.1] },
  // Each one leans from its post up to the beam. The model falls from left to right.
  { kind: 'brace', x: x - 1.45, y: 2.45, z: z + 0.1, turn: 180 },
  { kind: 'brace', x: x + 1.45, y: 2.45, z: z + 0.1 },
];
