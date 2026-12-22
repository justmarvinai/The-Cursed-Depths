/**
 * Handmade rooms. One character is one square metre: '#' is rock, '.' is floor.
 * The outline is softened and roughened when the room is built, so walls never look like blocks.
 */
export type PropKind =
  | 'crate'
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
  | 'oreVein';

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
  kind: 'lantern' | 'crystal';
  x: number;
  y: number;
  z: number;
  strength: number;
  /** Only three lights per room may cast shadows. */
  shadow?: boolean;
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
  barrel: { r: 0.46 },
  mineCart: { w: 0.82, d: 0.6 },
  rockA: { r: 0.5 },
  rockB: { r: 0.46 },
  rockC: { r: 0.42 },
  crystals: { r: 0.55 },
  post: { r: 0.24 },
  gate: { w: 2, d: 0.3 },
  bars: { w: 1.9, d: 0.2 },
};

export const RAIL_HUB: RoomTemplate = {
  id: 'mine-rail-hub',
  map: [
    '##########################',
    '###########....###########',
    '#####....................#',
    '###......................#',
    '##.......................#',
    '##......................##',
    '##......................##',
    '..........................',
    '..........................',
    '..........................',
    '##.......................#',
    '##......................##',
    '##.....................###',
    '###...................####',
    '####................######',
    '##########################',
  ],
  rails: [
    [-15, 0.4],
    [-11, 0.3],
    [-6.5, -0.6],
    [-2, -2.3],
    [2.5, -2.7],
    [6.5, -1.4],
    [10, 0.2],
    [15, 0.4],
  ],
  props: [
    // Northern timber frame around the gate
    { kind: 'gate', x: 0, z: -6.75 },
    { kind: 'post', x: -2.05, z: -6.3 },
    { kind: 'post', x: 2.05, z: -6.3 },
    { kind: 'post', x: -6.6, z: -5.75 },
    { kind: 'post', x: 6.9, z: -5.8 },
    { kind: 'beam', x: 0, y: 3.12, z: -6.3, stretch: [1.32, 1.1, 1.1] },
    { kind: 'beam', x: -4.3, y: 2.92, z: -6.02, turn: 6, stretch: [1.34, 1, 1] },
    { kind: 'beam', x: 4.5, y: 2.92, z: -6.05, turn: -6, stretch: [1.38, 1, 1] },
    { kind: 'brace', x: -2.62, y: 2.5, z: -6.2 },
    { kind: 'brace', x: 2.62, y: 2.5, z: -6.2, turn: 180 },
    { kind: 'brace', x: -6.05, y: 2.4, z: -5.75, turn: 180 },
    { kind: 'brace', x: 6.35, y: 2.4, z: -5.8 },
    // Side frames where the rails enter
    { kind: 'post', x: -11.5, z: -1.7 },
    { kind: 'post', x: -11.5, z: 2.3 },
    { kind: 'beam', x: -11.5, y: 3.0, z: 0.3, turn: 90, stretch: [1.18, 1, 1] },
    { kind: 'post', x: 11.4, z: -1.5 },
    { kind: 'post', x: 11.4, z: 2.4 },
    { kind: 'beam', x: 11.4, y: 3.0, z: 0.45, turn: 90, stretch: [1.18, 1, 1] },
    { kind: 'bars', x: -12.05, z: 0.4, turn: 90 },
    { kind: 'bars', x: 12.0, z: 0.45, turn: 90 },
    // Loading corner, north-west
    { kind: 'crate', x: -9.1, z: -4.05, turn: 12 },
    { kind: 'crate', x: -7.95, z: -4.6, turn: -9 },
    { kind: 'crate', x: -8.6, y: 1.0, z: -4.4, turn: 33, scale: 0.82 },
    { kind: 'sack', x: -7.35, z: -3.65, turn: 40 },
    { kind: 'sack', x: -9.75, z: -2.95, turn: 110, scale: 0.9 },
    { kind: 'shovel', x: -6.85, y: 0.03, z: -4.95, tilt: [-14, 20, 8] },
    // Barrels, north-east
    { kind: 'barrel', x: 9.4, z: -4.15 },
    { kind: 'barrel', x: 8.55, z: -4.75, turn: 70, scale: 0.94 },
    { kind: 'barrel', x: 9.95, z: -3.05, turn: 130, scale: 0.86 },
    { kind: 'bucket', x: 8.2, z: -3.85, turn: 30 },
    { kind: 'ropeCoil', x: 7.7, z: -4.75, turn: 10 },
    // Cart on the track
    { kind: 'mineCart', x: 4.55, z: -2.12, turn: -14 },
    // Curse breaking through
    { kind: 'crystals', x: -4.7, z: -5.2, scale: 1.05 },
    { kind: 'crystals', x: 7.7, z: 4.55, turn: 140, scale: 1.2 },
    { kind: 'crystals', x: -9.9, z: 4.2, turn: 80, scale: 0.7 },
    { kind: 'oreVein', x: 4.6, y: 1.25, z: -6.55, turn: 0 },
    // Rocks along the walls
    { kind: 'rockA', x: -10.2, z: 3.1, turn: 40, scale: 1.0 },
    { kind: 'rockB', x: -8.7, z: 5.1, turn: 100, scale: 1.15 },
    { kind: 'rockC', x: -7.3, z: 5.75, turn: 200, scale: 0.9 },
    { kind: 'rockB', x: 8.9, z: 3.9, turn: 310, scale: 1.05 },
    { kind: 'rockA', x: 6.4, z: 5.5, turn: 20, scale: 0.85 },
    { kind: 'rockC', x: 3.4, z: -5.5, turn: 60, scale: 0.8 },
    { kind: 'rockA', x: 10.3, z: -2.2, turn: 260, scale: 0.7 },
    { kind: 'rockC', x: -3.2, z: 6.3, turn: 15, scale: 0.75 },
    // Traces of the missing workers
    { kind: 'pickaxeProp', x: -3.4, y: 0.05, z: 3.9, tilt: [0, 62, 0] },
    { kind: 'bones', x: 3.2, z: 5.1, turn: 25 },
    { kind: 'bucket', x: -5.9, y: 0.16, z: 4.9, tilt: [0, 130, 84] },
  ],
  lights: [
    { kind: 'lantern', x: -2.05, y: 2.35, z: -5.95, strength: 1, shadow: true },
    { kind: 'lantern', x: 2.05, y: 2.35, z: -5.95, strength: 1 },
    { kind: 'lantern', x: -6.6, y: 2.2, z: -5.4, strength: 0.75 },
    { kind: 'lantern', x: 6.9, y: 2.2, z: -5.45, strength: 0.85 },
    { kind: 'lantern', x: -11.15, y: 2.35, z: 2.3, strength: 0.9, shadow: true },
    { kind: 'lantern', x: 11.05, y: 2.35, z: 2.4, strength: 0.9, shadow: true },
    { kind: 'crystal', x: -4.7, y: 1.0, z: -4.7, strength: 0.8 },
    { kind: 'crystal', x: 7.7, y: 1.1, z: 4.2, strength: 1.1 },
    { kind: 'crystal', x: -9.6, y: 0.8, z: 4.0, strength: 0.5 },
  ],
  start: [-0.5, 2.6],
  spawns: [
    [-9.6, 0.4],
    [9.8, 0.3],
    [0, -5],
    [-7.5, -2.4],
    [7.2, 1.9],
    [-6.6, 3.2],
    [3.6, 4.3],
    [6.9, -3.6],
    [-3.4, -4],
  ],
};

export const ROOMS: Record<string, RoomTemplate> = { [RAIL_HUB.id]: RAIL_HUB };
