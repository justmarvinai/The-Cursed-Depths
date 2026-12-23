import { clamp } from '../../shared/math.ts';
import { Rng } from '../../shared/rng.ts';
import type { RoomField } from '../../sim/room/field.ts';
import type { GameMap, Spot, Village } from '../map.ts';
import type { PropKind, PropPlacement } from '../rooms/types.ts';
import { box, oval, pillar, way } from '../world/plan.ts';

/** Where the story begins: the village of the lost miners, at night, in front of the boarded mine. */

const PORTAL_Z = -8.3;

const village: Village = {
  mood: { sky: 0x86a6ea, ground: 0x27323e, light: 2.3, mist: 0.75 },
  clearing: [
    // The road in from the south
    way(1.9, [0.6, 24], [1.4, 18], [0.4, 12], [0, 8]),
    oval(0.4, 5.4, 9, 5.8),
    // Up to the mine
    way(3.3, [0, 5], [0, -4]),
    oval(0, -4.4, 6.2, 3.6),
    way(1.75, [0, -5], [0, -13]),
    // To the houses and to the nine graves
    way(1.7, [-5, 4.4], [-12.4, 4]),
    way(1.7, [5, 5.4], [12.6, 6.6]),
    way(1.5, [4.5, 1.5], [8.6, -1.6]),
    oval(9.6, -2.8, 4.6, 2.7),
  ],
  roads: [
    {
      half: 1.35,
      points: [
        [0.6, 26],
        [1.4, 18],
        [0.4, 12],
        [0, 8],
        [-0.4, 3],
        [0, -3],
        [0, -14],
      ],
    },
    {
      half: 0.85,
      points: [
        [0, 6.2],
        [-5, 4.6],
        [-12.6, 3.8],
      ],
    },
    {
      half: 0.85,
      points: [
        [0, 6.4],
        [6, 5.8],
        [13, 6.8],
      ],
    },
    {
      half: 0.6,
      points: [
        [1, 2.4],
        [5, 1],
        [9.2, -1.9],
      ],
    },
  ],
  villagers: [
    { id: 'odo', x: 3.62, z: 4.2, turn: -84 },
    { id: 'karin', x: 7.4, z: -1.7, turn: 128 },
    { id: 'lene', x: 2.55, z: -6.1, turn: -132 },
  ],
  boards: { x: 0, z: PORTAL_Z, turn: 0, w: 1.9, d: 0.3 },
  threshold: PORTAL_Z - 1.5,
  fire: [2, 4.1],
};

/** The nine who never came home. */
const GRAVES: readonly (readonly [number, number, number])[] = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
  const back = i < 5;
  const x = back ? 6.9 + i * 1.42 : 8.0 + (i - 5) * 1.42;
  return [x, back ? -4.7 : -3.2, ((i * 37) % 11) - 5] as const;
});

const HOUSES: readonly { kind: PropKind; x: number; z: number; turn: number }[] = [
  { kind: 'house', x: -11.6, z: 0.4, turn: 9 },
  { kind: 'barn', x: 14.2, z: 2.6, turn: -7 },
  { kind: 'house', x: -9.4, z: 10.6, turn: 24 },
  { kind: 'house', x: 10.6, z: 11.6, turn: -158 },
  { kind: 'barn', x: -18.4, z: 6.4, turn: 82 },
  { kind: 'house', x: 20.4, z: 9.6, turn: -62 },
];

const STREET: readonly PropPlacement[] = [
  { kind: 'minePortal', x: 0, z: PORTAL_Z + 0.15 },
  { kind: 'crystals', x: -1.2, z: -12.4, turn: 40, scale: 0.8 },
  { kind: 'mineCart', x: 4.1, z: -2.3, turn: -64 },
  { kind: 'crate', x: -4.6, z: -5.6, turn: 16 },
  { kind: 'crate', x: -5.5, z: -4.7, turn: -22, scale: 0.8 },
  { kind: 'barrel', x: -3.7, z: -6.3, turn: 40 },
  { kind: 'shovel', x: -3.1, y: 0.62, z: -6.7, tilt: [-14, 20, 6] },
  { kind: 'signpost', x: 2.7, z: 9.9, turn: -14 },
  { kind: 'well', x: -4.6, z: 7.6, turn: 28 },
  { kind: 'bucket', x: -3.4, z: 8.3, turn: 10 },
  { kind: 'campfire', x: village.fire[0], z: village.fire[1] },
  { kind: 'bench', x: 2.2, z: 2.3, turn: 6 },
  { kind: 'stump', x: 3.72, z: 4.2 },
  { kind: 'woodpile', x: -8.2, z: 1.9, turn: 12 },
  { kind: 'woodpile', x: 10.4, z: 3.5, turn: -80 },
  { kind: 'sack', x: -9.4, z: 3, turn: 40 },
  { kind: 'barrel', x: 11.2, z: 4.9, turn: 80 },
  { kind: 'stump', x: -7.4, z: 5.9, scale: 0.9 },
  ...[0, 1, 2, 3]
    .map(
      (i): PropPlacement => ({
        kind: 'fence',
        x: 5.7 + i * 2.2,
        z: -0.1 - i * 0.12 + (i > 1 ? 0.1 : 0),
        turn: i * 3 - 4,
      }),
    )
    .slice(1),
  { kind: 'fence', x: 13.7, z: -1.7, turn: 88 },
  { kind: 'fence', x: 13.6, z: -3.9, turn: 94 },
  { kind: 'fence', x: 4.6, z: 14.4, turn: 82 },
  { kind: 'fence', x: 4.1, z: 16.7, turn: 76 },
  { kind: 'fence', x: -2.4, z: 14.7, turn: -84 },
  { kind: 'fence', x: -2, z: 17, turn: -78 },
  ...HOUSES,
  ...GRAVES.map(([x, z, turn]): PropPlacement => ({ kind: 'graveMark', x, z, turn })),
];

const base: GameMap = {
  id: 'ashfold',
  bounds: [-34, -16, 34, 30],
  carve: [
    // Everything south of the cliff lies open
    box(0, 22, 60, 29.6),
    oval(-13, -8, 8, 3),
    oval(12.5, -7.6, 9, 3.4),
    way(1.75, [0, -6], [0, -13.4]),
    pillar(-5.6, -8.4, 2.6, 1.9),
    pillar(5.2, -8.6, 2.5, 1.9),
  ],
  props: STREET,
  lights: [
    { kind: 'lantern', x: -2.35, y: 2.45, z: PORTAL_Z + 0.75, strength: 1, shadow: true },
    { kind: 'lantern', x: 2.35, y: 2.45, z: PORTAL_Z + 0.75, strength: 0.9 },
    { kind: 'crystal', x: -0.3, y: 1.1, z: -11.2, strength: 1.5 },
    { kind: 'fire', x: village.fire[0], y: 1.35, z: village.fire[1], strength: 1, shadow: true },
    // Light behind the windows
    { kind: 'lantern', x: -11.2, y: 1.5, z: 3.3, strength: 0.62 },
    { kind: 'lantern', x: 13.6, y: 1.4, z: 5.2, strength: 0.5 },
    { kind: 'lantern', x: -10.2, y: 1.5, z: 13.2, strength: 0.5 },
    { kind: 'lantern', x: 10.2, y: 1.5, z: 8.7, strength: 0.6 },
    // Lene has brought her father’s lamp
    { kind: 'lantern', x: 3.15, y: 0.5, z: -5.75, strength: 0.5 },
    // The candles on the graves
    { kind: 'lantern', x: 8.2, y: 0.85, z: -3.3, strength: 0.5 },
    { kind: 'lantern', x: 11.4, y: 0.7, z: -3.9, strength: 0.36 },
  ],
  tracks: [
    {
      points: [
        [0, -14],
        [0, -9],
        [0.1, -6.4],
        [1, -4],
        [2.7, -2.8],
        [5.4, -1.8],
      ],
    },
  ],
  start: [1.1, 17.5],
  spawns: [],
  village,
};

/** Distance from a point to the nearest road, minus the width of the road. */
function toRoad(x: number, z: number): number {
  let best = 99;
  for (const { points, half } of village.roads)
    for (let i = 0; i < points.length - 1; i++) {
      const [ax, az] = points[i];
      const bx = points[i + 1][0] - ax;
      const bz = points[i + 1][1] - az;
      const t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1), 0, 1);
      best = Math.min(best, Math.hypot(x - ax - bx * t, z - az - bz * t) - half);
    }
  return best;
}

/** Woods around the clearing, and grass wherever nobody walks. Always the same. */
function grow(field: RoomField): PropPlacement[] {
  const out: PropPlacement[] = [];
  const rng = new Rng(4127, 6);
  const [x0, z0, x1, z1] = base.bounds;
  const trees: Spot[] = [];
  const near = (x: number, z: number, gap: number): boolean =>
    trees.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < gap);
  const housed = (x: number, z: number, by: number): boolean =>
    HOUSES.some((h) => Math.hypot(h.x - x, h.z - z) < by);
  for (let i = 0; i < 5200; i++) {
    const x = rng.range(x0, x1);
    const z = rng.range(z0, z1);
    const open = field.clearingDistance(x, z);
    const rock = field.wallDistance(x, z);
    const small = rng.chance(0.34);
    if (open > -0.9 || rock < 0.8 || toRoad(x, z) < 1.4) continue;
    // Nothing hides the graves or the mine from the camera.
    if (x > 4 && x < 14.5 && z > -2.5 && z < 5.4) continue;
    if (housed(x, z, small ? 3.6 : 4.3) || near(x, z, small ? 1.35 : 1.85)) continue;
    // In front of a house the wood is thinner, so its windows can be seen.
    if (HOUSES.some((h) => Math.abs(h.x - x) < 3.4 && z > h.z && z < h.z + 6.5)) continue;
    trees.push([x, z]);
    out.push({
      kind: small ? 'firSmall' : 'fir',
      x,
      z,
      turn: rng.range(0, 360),
      scale: small ? rng.range(0.8, 1.35) : rng.range(0.82, 1.3),
    });
  }
  // A few stand on the cliff.
  for (let i = 0; i < 240; i++) {
    const x = rng.range(-26, 26);
    const z = rng.range(-14, -8);
    const rock = field.wallDistance(x, z);
    if (rock > -1.15 || rock < -2.1 || Math.abs(x) < 3.4 || near(x, z, 2.1)) continue;
    trees.push([x, z]);
    out.push({
      kind: 'firSmall',
      x,
      y: 3.05,
      z,
      turn: rng.range(0, 360),
      scale: rng.range(0.7, 1.15),
    });
  }
  for (let i = 0; i < 5200; i++) {
    const x = rng.range(x0 + 6, x1 - 6);
    const z = rng.range(-9, z1 - 4);
    const free = field.distance(x, z);
    const open = field.clearingDistance(x, z);
    const road = toRoad(x, z);
    if (field.wallDistance(x, z) < 0.15 || road < 0.1 || housed(x, z, 2.5)) continue;
    if (Math.hypot(x - village.fire[0], z - village.fire[1]) < 1.9) continue;
    // Thick along the edges, thin where people walk.
    const thick = free < 0.7 ? 0.62 : open < -2.6 ? 0.12 : road < 0.6 ? 0.34 : 0.2;
    if (!rng.chance(thick)) continue;
    const tall = open < 0.4 && rng.chance(0.4);
    out.push({
      kind: tall ? 'grassTall' : 'grass',
      x,
      z,
      turn: rng.range(0, 360),
      scale: rng.range(0.75, 1.35),
    });
  }
  return out;
}

/** `build` makes the collision map. It is handed in because it lives in the simulation. */
export function buildAshfold(build: (map: GameMap) => RoomField): { map: GameMap; field: RoomField } {
  const field = build(base);
  const grown = grow(field);
  field.addProps(grown);
  return { map: { ...base, props: [...base.props, ...grown] }, field };
}
