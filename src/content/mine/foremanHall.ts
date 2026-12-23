import { PILLAR } from '../foreman.ts';
import type { PropPlacement, RoomLight } from '../rooms/types.ts';
import { across, box, gateFrame, oval, type PlacePlan, way } from '../world/plan.ts';

/** Middle of the hall, its half size, and the three tracks that cross it. */
const HALL = { x: -3, z: -6, w: 13, d: 8.6 } as const;
const LANES = [-11.4, -6, -0.6] as const;
const LANE_ENDS = [-20.5, 14.5] as const;

/** Where a track leaves the hall: a timber frame. `side` is -1 for the left wall. */
const mouth = (side: 1 | -1, z: number): PropPlacement[] => {
  const x = HALL.x + side * (HALL.w - 0.35);
  return [
    { kind: 'post', x, z: z - 1.72 },
    { kind: 'post', x, z: z + 1.72 },
    { kind: 'beam', x, y: 3.02, z, turn: 90, stretch: [1.06, 1, 1] },
  ];
};
const lamp = (x: number, z: number, strength = 1, shadow = false): RoomLight => ({
  kind: 'lantern',
  x,
  y: 2.3,
  z,
  strength,
  ...(shadow && { shadow }),
});

/** He still counts the shifts. Nobody told him that everyone is dead. */
export const foremanHall: PlacePlan = {
  id: 'foreman-hall',
  depth: 10,
  x: 210,
  z: 110,
  mood: { sky: 0x6a5a86, ground: 0x4c2a26, light: 1, mist: 1.05 },
  water: 0,
  stone: 0xb4a6bc,
  veins: 0.42,
  style: { lamps: 9, crystals: 7.5, goods: 9, rocks: 2.8, traces: 5 },
  carve: [
    // Down from the last gate to a last fire
    way(1.95, [-37, -13], [-31.5, -10], [-30, -1], [-26, 7]),
    oval(-21, 9, 5.4, 3.7),
    way(1.95, [-17, 9.8], [-9, 10.6], [-3, 9], [-3, 2]),
    box(HALL.x, HALL.z, HALL.w, HALL.d),
    oval(HALL.x - 9, HALL.z, 5.4, 8.9),
    oval(HALL.x + 9, HALL.z, 5.4, 8.9),
    ...LANES.map((z) => way(1.5, [LANE_ENDS[0], z], [LANE_ENDS[1], z])),
    // What he keeps locked
    way(1.95, [-3, -13], [-3, -19]),
    oval(-3, -21, 5.6, 4.4),
  ],
  props: [
    ...LANES.flatMap((z) => [...mouth(-1, z), ...mouth(1, z)]),
    ...gateFrame(HALL.x, -15.05),
    { kind: 'signpost', x: -5.4, z: 7.2, turn: 6 },
    // Where he works, day and night
    { kind: 'crystals', x: -8.2, z: -14.55, turn: 20, scale: 1.5 },
    { kind: 'crystals', x: -9.7, z: -14.35, turn: 140, scale: 1.05 },
    { kind: 'crystals', x: 7.9, z: -14.2, turn: 260, scale: 1.2 },
    { kind: 'crystals', x: 8.7, z: 1.9, turn: 80, scale: 0.95 },
    { kind: 'crystals', x: -14.6, z: 1.9, turn: 200, scale: 1.05 },
    { kind: 'oreVein', x: 3.4, y: 1.25, z: -14.5, turn: 0 },
    // The last shift
    { kind: 'bones', x: 5.4, z: -13.4, turn: 40 },
    { kind: 'pickaxeProp', x: 6.3, y: 0.05, z: -13, tilt: [0, 70, 0] },
    { kind: 'bones', x: -13.4, z: -8.7, turn: 210 },
    { kind: 'bones', x: 7.4, z: -3.2, turn: 110 },
    { kind: 'shovel', x: 6.6, y: 0.03, z: -3.7, tilt: [-14, 60, 8] },
    { kind: 'bucket', x: -14, y: 0.16, z: -8.1, tilt: [0, 30, 84] },
    { kind: 'bones', x: 1.2, z: 1.3, turn: 300 },
    // Beside the shaft
    { kind: 'crystals', x: -7.4, z: -22, turn: 40, scale: 1.1 },
    { kind: 'crystals', x: 1.4, z: -22, turn: 310, scale: 1.2 },
    { kind: 'ropeCoil', x: -5.9, z: -19.2, turn: 45 },
  ],
  lights: [
    lamp(HALL.x - 2.05, -14.55, 1, true),
    lamp(HALL.x + 2.05, -14.55, 1),
    lamp(-15.2, -9.3, 0.95, true),
    lamp(-15.2, -2.3, 0.95),
    lamp(9.2, -9.3, 0.95, true),
    lamp(9.2, -2.3, 0.95),
    { kind: 'crystal', x: -8.3, y: 1.4, z: -13.9, strength: 1.3 },
    { kind: 'crystal', x: 7.6, y: 1.2, z: -13.6, strength: 1 },
    { kind: 'crystal', x: 8.2, y: 1, z: 1.4, strength: 0.7 },
    { kind: 'crystal', x: -14.1, y: 1, z: 1.4, strength: 0.7 },
    { kind: 'crystal', x: -6.8, y: 1.2, z: -21.2, strength: 1.1 },
    { kind: 'crystal', x: 0.8, y: 1.2, z: -21.2, strength: 1.2 },
  ],
  tracks: LANES.map((z) => ({
    points: [
      [LANE_ENDS[0], z],
      [HALL.x, z],
      [LANE_ENDS[1], z],
    ],
    carts: 'called',
  })),
  camps: [{ id: 'camp-foreman', x: -21, z: 9 }],
  gates: [{ id: 'gate-grave', x: HALL.x, z: -15.3, turn: 0, boss: 'foreman' }],
  bosses: [
    {
      id: 'foreman',
      kind: 'foreman',
      x: -8,
      z: -13.05,
      turn: across(-0.1, -1),
      hall: [HALL.x - HALL.w + 0.5, HALL.z - HALL.d, HALL.x + HALL.w - 0.5, 1.7],
      bars: [[HALL.x, 3.9, 0]],
      girth: PILLAR,
      pillars: [
        [HALL.x - 6, -8.7],
        [HALL.x + 6, -8.7],
        [HALL.x - 6, -3.3],
        [HALL.x + 6, -3.3],
      ],
    },
  ],
};

export const EXIT = { x: 207, z: 88.6 } as const;
