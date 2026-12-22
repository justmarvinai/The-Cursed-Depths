/**
 * Skeletons. Every bone is a joint position in the rest pose. Sculpting and animation share these
 * numbers, so a model always fits its movement. The character looks along +z, its right is -x.
 */
export type V3 = readonly [number, number, number];
export interface Rig {
  name: string;
  bones: readonly { name: string; at: V3 }[];
}

export type HumanBone =
  | 'hips'
  | 'spine'
  | 'chest'
  | 'head'
  | 'armR'
  | 'elbowR'
  | 'handR'
  | 'armL'
  | 'elbowL'
  | 'handL'
  | 'legR'
  | 'kneeR'
  | 'footR'
  | 'legL'
  | 'kneeL'
  | 'footL';

export interface HumanProportions {
  hips: V3;
  spine: V3;
  chest: V3;
  head: V3;
  /** Left side. The right side is mirrored. */
  arm: V3;
  elbow: V3;
  hand: V3;
  leg: V3;
  knee: V3;
  foot: V3;
}

const flip = (v: V3): V3 => [-v[0], v[1], v[2]];

export function humanRig(name: string, p: HumanProportions): Rig {
  return {
    name,
    bones: [
      { name: 'hips', at: p.hips },
      { name: 'spine', at: p.spine },
      { name: 'chest', at: p.chest },
      { name: 'head', at: p.head },
      { name: 'armR', at: flip(p.arm) },
      { name: 'elbowR', at: flip(p.elbow) },
      { name: 'handR', at: flip(p.hand) },
      { name: 'armL', at: p.arm },
      { name: 'elbowL', at: p.elbow },
      { name: 'handL', at: p.hand },
      { name: 'legR', at: flip(p.leg) },
      { name: 'kneeR', at: flip(p.knee) },
      { name: 'footR', at: flip(p.foot) },
      { name: 'legL', at: p.leg },
      { name: 'kneeL', at: p.knee },
      { name: 'footL', at: p.foot },
    ],
  };
}

export const HERO: HumanProportions = {
  hips: [0, 0.98, 0],
  spine: [0, 1.1, 0],
  chest: [0, 1.28, 0],
  head: [0, 1.58, 0.02],
  arm: [0.23, 1.46, -0.005],
  elbow: [0.405, 1.215, -0.02],
  hand: [0.53, 0.985, 0.055],
  leg: [0.115, 0.95, 0],
  knee: [0.14, 0.53, 0.02],
  foot: [0.15, 0.1, -0.02],
};

export const MINER: HumanProportions = {
  hips: [0, 0.9, 0],
  spine: [0, 1.02, 0.01],
  chest: [0, 1.2, 0.02],
  head: [0, 1.46, 0.09],
  arm: [0.25, 1.37, 0.02],
  elbow: [0.43, 1.12, 0],
  hand: [0.56, 0.87, 0.075],
  leg: [0.13, 0.87, 0],
  knee: [0.155, 0.48, 0.025],
  foot: [0.165, 0.1, -0.02],
};

export const RIGS = {
  hero: humanRig('hero', HERO),
  miner: humanRig('miner', MINER),
  rat: {
    name: 'rat',
    bones: [
      { name: 'hips', at: [0, 0.17, -0.12] },
      { name: 'chest', at: [0, 0.165, 0.06] },
      { name: 'head', at: [0, 0.18, 0.19] },
      { name: 'jaw', at: [0, 0.15, 0.24] },
      { name: 'tail1', at: [0, 0.16, -0.26] },
      { name: 'tail2', at: [0, 0.12, -0.38] },
      { name: 'tail3', at: [0, 0.085, -0.5] },
      { name: 'tail4', at: [0, 0.06, -0.62] },
      { name: 'legFR', at: [-0.075, 0.13, 0.1] },
      { name: 'legFL', at: [0.075, 0.13, 0.1] },
      { name: 'legBR', at: [-0.09, 0.14, -0.14] },
      { name: 'legBL', at: [0.09, 0.14, -0.14] },
    ],
  } satisfies Rig,
} as const;
