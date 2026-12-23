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

/** Short, round and heavy. */
export const POWDER: HumanProportions = {
  hips: [0, 0.8, 0],
  spine: [0, 0.94, 0.01],
  chest: [0, 1.12, 0.01],
  head: [0, 1.38, 0.05],
  arm: [0.27, 1.27, 0.01],
  elbow: [0.44, 1.03, -0.01],
  hand: [0.55, 0.8, 0.065],
  leg: [0.13, 0.77, 0],
  knee: [0.155, 0.43, 0.025],
  foot: [0.165, 0.1, -0.02],
};

/** A wall of a man. */
export const GUARD: HumanProportions = {
  hips: [0, 0.96, 0],
  spine: [0, 1.1, 0.01],
  chest: [0, 1.32, 0.01],
  head: [0, 1.62, 0.09],
  arm: [0.35, 1.5, 0],
  elbow: [0.56, 1.2, -0.02],
  hand: [0.68, 0.9, 0.06],
  leg: [0.17, 0.92, 0],
  knee: [0.2, 0.5, 0.03],
  foot: [0.21, 0.11, -0.02],
};

/** Tall, starved, bent forward. */
export const LANTERN: HumanProportions = {
  hips: [0, 1.04, 0],
  spine: [0, 1.17, 0.01],
  chest: [0, 1.38, 0.02],
  head: [0, 1.68, 0.1],
  arm: [0.21, 1.57, 0.01],
  elbow: [0.38, 1.27, -0.01],
  hand: [0.5, 0.98, 0.06],
  leg: [0.1, 1.0, 0],
  knee: [0.115, 0.55, 0.025],
  foot: [0.125, 0.1, -0.02],
};

/** Bent under a bundle, with long arms. */
export const TRADER: HumanProportions = {
  hips: [0, 0.92, 0],
  spine: [0, 1.04, 0.01],
  chest: [0, 1.22, 0.03],
  head: [0, 1.46, 0.07],
  arm: [0.2, 1.37, 0.02],
  elbow: [0.35, 1.12, 0.01],
  hand: [0.46, 0.88, 0.08],
  leg: [0.1, 0.89, 0],
  knee: [0.11, 0.49, 0.02],
  foot: [0.12, 0.1, -0.02],
};

/** The first boss. Arms like beams, legs like pillars. Drawn half as large again. */
export const FOREMAN: HumanProportions = {
  hips: [0, 0.98, 0],
  spine: [0, 1.12, 0.02],
  chest: [0, 1.34, 0.03],
  head: [0, 1.63, 0.14],
  arm: [0.37, 1.53, 0.01],
  elbow: [0.57, 1.2, -0.01],
  hand: [0.71, 0.87, 0.08],
  leg: [0.17, 0.94, 0],
  knee: [0.2, 0.53, 0.02],
  foot: [0.215, 0.1, -0.02],
};

/** An old miner. Most of the time he sits. */
export const ODO: HumanProportions = {
  hips: [0, 0.9, 0],
  spine: [0, 1.02, 0.01],
  chest: [0, 1.19, 0.03],
  head: [0, 1.44, 0.09],
  arm: [0.22, 1.35, 0.02],
  elbow: [0.38, 1.1, 0],
  hand: [0.49, 0.86, 0.075],
  leg: [0.115, 0.87, 0],
  knee: [0.135, 0.48, 0.025],
  foot: [0.145, 0.1, -0.02],
};

/** A grown woman in a long dress. */
export const KARIN: HumanProportions = {
  hips: [0, 0.92, 0],
  spine: [0, 1.03, 0],
  chest: [0, 1.19, 0.005],
  head: [0, 1.46, 0.03],
  arm: [0.18, 1.35, 0],
  elbow: [0.32, 1.12, -0.01],
  hand: [0.43, 0.9, 0.055],
  leg: [0.1, 0.89, 0],
  knee: [0.11, 0.49, 0.02],
  foot: [0.115, 0.09, -0.02],
};

/** A child of nine. */
export const LENE: HumanProportions = {
  hips: [0, 0.6, 0],
  spine: [0, 0.68, 0],
  chest: [0, 0.8, 0.005],
  head: [0, 0.99, 0.02],
  arm: [0.125, 0.92, 0],
  elbow: [0.21, 0.765, -0.01],
  hand: [0.275, 0.62, 0.04],
  leg: [0.066, 0.58, 0],
  knee: [0.074, 0.33, 0.014],
  foot: [0.08, 0.075, -0.012],
};

export const RIGS = {
  hero: humanRig('hero', HERO),
  miner: humanRig('miner', MINER),
  powderMan: humanRig('powderMan', POWDER),
  timberGuard: humanRig('timberGuard', GUARD),
  foreman: humanRig('foreman', FOREMAN),
  lanternBearer: humanRig('lanternBearer', LANTERN),
  trader: humanRig('trader', TRADER),
  odo: humanRig('odo', ODO),
  karin: humanRig('karin', KARIN),
  lene: humanRig('lene', LENE),
  bat: {
    name: 'bat',
    bones: [
      { name: 'body', at: [0, 0, 0] },
      { name: 'head', at: [0, 0.035, 0.13] },
      { name: 'jaw', at: [0, 0.01, 0.17] },
      { name: 'wingR1', at: [-0.06, 0.03, 0.05] },
      { name: 'wingR2', at: [-0.192, 0.045, 0.09] },
      { name: 'wingR3', at: [-0.352, 0.045, 0.13] },
      { name: 'wingL1', at: [0.06, 0.03, 0.05] },
      { name: 'wingL2', at: [0.192, 0.045, 0.09] },
      { name: 'wingL3', at: [0.352, 0.045, 0.13] },
      { name: 'feet', at: [0, -0.04, -0.13] },
    ],
  } satisfies Rig,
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
