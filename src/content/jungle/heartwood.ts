import { gateFrame, oval, type PlacePlan, way } from '../world/plan.ts';

/** Middle of the clearing. */
const HEART = { x: -5, z: -1 } as const;
const REACH = 12.4;

/** A spot around the trunk: degrees from the south, metres from the middle. */
const around = (turn: number, far: number): readonly [number, number] => [
  HEART.x + Math.sin((turn * Math.PI) / 180) * far,
  HEART.z + Math.cos((turn * Math.PI) / 180) * far,
];

/** All roots of the jungle come from here. The tree in the middle has never seen the sun, and it does not miss it. */
export const heartwood: PlacePlan = {
  id: 'heartwood',
  depth: 10,
  x: 150,
  z: 66,
  mood: { sky: 0x8cc49c, ground: 0x5a2c54, light: 0.6, mist: 1 },
  water: 0.5,
  stone: 0xa8ac98,
  veins: 0.6,
  style: { lamps: 16, crystals: 6, goods: 40, rocks: 3, traces: 8, ferns: 2, caps: 12, held: 9 },
  carve: [
    way(2.4, [34, 8], [28, 8]),
    way(1.95, [29, 8], [24, 5]),
    // The last fire
    oval(20.8, 0, 5.8, 7),
    way(1.95, [20.4, 5], [18.4, 12.4], [12, 17], [HEART.x, 17], [HEART.x, 10]),
    oval(HEART.x, HEART.z, REACH, REACH),
    // Behind the tree
    way(1.95, [HEART.x, -12.6], [HEART.x, -18.6]),
    oval(HEART.x, -19.2, 5.6, 2.5),
  ],
  dewcups: [around(56, 10.4), around(180, 10.2), around(304, 10.4)],
  props: [
    ...gateFrame(HEART.x, -16.3),
    { kind: 'signpost', x: 18.6, z: 4.8, turn: -8 },
    { kind: 'bones', x: 23.4, z: 3, turn: 70 },
  ],
  bosses: [
    {
      id: 'ancientRoot',
      kind: 'ancientRoot',
      x: HEART.x,
      z: HEART.z,
      turn: 0,
      hall: [HEART.x - REACH, HEART.z - REACH, HEART.x + REACH, HEART.z + REACH],
      bars: [[HEART.x, 13.2, 0]],
      pillars: [],
      girth: 0.6,
      trophy: [HEART.x, HEART.z + 5],
    },
  ],
  camps: [{ id: 'camp-heart', x: 20.8, z: -0.4 }],
  gates: [{ id: 'gate-grave-4', x: HEART.x, z: -16.6, turn: 0, boss: 'ancientRoot' }],
};

export const ROOT_EXIT = { x: 150 + HEART.x, z: 66 - 19.4 } as const;
