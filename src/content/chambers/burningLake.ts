import { gateFrame, oval, type PlacePlan, pillar, way } from '../world/plan.ts';

/** Middle of the platform and half of its size. */
const ROCK = { x: -4, z: 1.6, w: 12.2, d: 5.9 } as const;
/** Where the Colossus stands in its lake. */
const HEART = { x: -4, z: -8.6 } as const;

/** They poured it out of everything that was left. It keeps the lake hot, and the lake keeps something else asleep. */
export const burningLake: PlacePlan = {
  id: 'burning-lake',
  depth: 10,
  x: 150,
  z: 110,
  mood: { sky: 0xd86c40, ground: 0xe05010, light: 0.5, mist: 1.2 },
  water: 0.3,
  stone: 0xa89890,
  veins: 1,
  style: { lamps: 30, crystals: 7, goods: 30, rocks: 2.8, traces: 6 },
  carve: [
    way(2.4, [34, -12], [28, -11]),
    way(1.95, [28, -11], [24, -8]),
    // The last fire
    oval(21.6, -2, 5.6, 6.6),
    way(1.95, [22, 3], [21, 12], [14, 15.4], [ROCK.x, 15.4], [ROCK.x, 8]),
    oval(ROCK.x, -2.6, 17.4, 13.2),
    // Behind the lake
    way(1.95, [HEART.x, -14], [HEART.x, -18.6]),
    oval(HEART.x, -19.2, 5.6, 2.5),
  ],
  lava: [
    oval(ROCK.x, -2.8, 18.4, 13),
    // The platform, and what is left of the bridge
    pillar(ROCK.x - 5.2, ROCK.z, 7.1, ROCK.d + 0.2),
    pillar(ROCK.x + 5.2, ROCK.z, 7.1, ROCK.d + 0.2),
    pillar(ROCK.x, ROCK.z, 8.6, ROCK.d + 0.3),
    pillar(ROCK.x, 10.6, 2.7, 5.2),
  ],
  props: [
    ...gateFrame(HEART.x, -16.3),
    // The smelters stand around the lake and wait for the next casting
    { kind: 'lavaStatue', x: ROCK.x - 15.6, z: 2.4, turn: 82, scale: 1.25 },
    { kind: 'lavaStatue', x: ROCK.x + 15.4, z: 2.2, turn: -82, scale: 1.25 },
    { kind: 'lavaStatue', x: ROCK.x - 3.4, z: 12.1, turn: 20 },
    { kind: 'lavaStatue', x: ROCK.x + 3.4, z: 12.1, turn: -20 },
    { kind: 'signpost', x: 19.4, z: 3.6, turn: -8 },
    { kind: 'bones', x: 24.6, z: 1.6, turn: 70 },
    { kind: 'bones', x: ROCK.x + 2.6, z: 14.2, turn: 200 },
  ],
  bosses: [
    {
      id: 'flameColossus',
      kind: 'flameColossus',
      x: HEART.x,
      z: HEART.z,
      turn: 0,
      hall: [ROCK.x - ROCK.w, ROCK.z - ROCK.d, ROCK.x + ROCK.w, ROCK.z + ROCK.d],
      bars: [[ROCK.x, 12.2, 0]],
      pillars: [],
      girth: 0.6,
      lake: [ROCK.x - 19, -16.4, ROCK.x + 19, 11.4],
      trophy: [ROCK.x, ROCK.z - 2.4],
    },
  ],
  camps: [{ id: 'camp-hearth', x: 21.4, z: -2 }],
  gates: [{ id: 'gate-grave-3', x: HEART.x, z: -16.6, turn: 0, boss: 'flameColossus' }],
};

export const COLOSSUS_EXIT = { x: 150 + HEART.x, z: 110 - 19.4 } as const;
