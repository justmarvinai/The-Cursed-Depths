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

/** Wide shoulders, long arms, bent over his machine. */
export const DRILLER: HumanProportions = {
  hips: [0, 0.9, 0],
  spine: [0, 1.03, 0.01],
  chest: [0, 1.23, 0.03],
  head: [0, 1.49, 0.13],
  arm: [0.31, 1.42, 0.02],
  elbow: [0.5, 1.13, 0],
  hand: [0.62, 0.85, 0.08],
  leg: [0.14, 0.87, 0],
  knee: [0.17, 0.48, 0.025],
  foot: [0.18, 0.1, -0.02],
};

/** An old woman, small and thin, with her head far in front. */
export const DOWSER: HumanProportions = {
  hips: [0, 0.86, 0],
  spine: [0, 0.97, 0],
  chest: [0, 1.13, 0.03],
  head: [0, 1.36, 0.13],
  arm: [0.17, 1.27, 0.03],
  elbow: [0.31, 1.03, 0.01],
  hand: [0.42, 0.81, 0.07],
  leg: [0.09, 0.83, 0],
  knee: [0.1, 0.46, 0.02],
  foot: [0.105, 0.085, -0.02],
};

export interface SpiderProportions {
  /** Height of the body above the ground. */
  body: number;
  /** Distance of hips, knees and feet from the middle, and the height of the knees. */
  hip: number;
  knee: readonly [number, number];
  foot: number;
}
/** Direction of each pair of legs, in degrees from straight ahead. */
export const SPIDER_LEGS = [38, 72, 106, 144] as const;

/** Body, belly, head, two jaws, then for each side four legs of two parts. */
export function spiderRig(name: string, p: SpiderProportions): Rig {
  const bones: { name: string; at: V3 }[] = [
    { name: 'body', at: [0, p.body, 0] },
    { name: 'belly', at: [0, p.body + 0.02, -0.12] },
    { name: 'head', at: [0, p.body - 0.01, 0.13] },
    { name: 'jawR', at: [-0.035, p.body - 0.03, 0.2] },
    { name: 'jawL', at: [0.035, p.body - 0.03, 0.2] },
  ];
  for (const side of [-1, 1])
    SPIDER_LEGS.forEach((deg, i) => {
      const a = (deg * Math.PI) / 180;
      const [sx, cz] = [Math.sin(a) * side, Math.cos(a)];
      const tag = `${side < 0 ? 'R' : 'L'}${i}`;
      bones.push(
        { name: `leg${tag}`, at: [sx * p.hip, p.body - 0.01, cz * p.hip] },
        { name: `shin${tag}`, at: [sx * p.knee[0], p.knee[1], cz * p.knee[0]] },
      );
    });
  return { name, bones };
}

export const CRAWLER: SpiderProportions = { body: 0.3, hip: 0.13, knee: [0.4, 0.5], foot: 0.68 };

// ---- The Frost Caverns

/** A handful of snow with teeth. */
export const FROSTLING: HumanProportions = {
  hips: [0, 0.37, 0],
  spine: [0, 0.43, 0],
  chest: [0, 0.52, 0.005],
  head: [0, 0.64, 0.03],
  arm: [0.135, 0.58, 0],
  elbow: [0.225, 0.45, -0.01],
  hand: [0.29, 0.33, 0.04],
  leg: [0.075, 0.35, 0],
  knee: [0.092, 0.2, 0.02],
  foot: [0.1, 0.07, -0.01],
};

/** A patient man in furs. */
export const HUNTER: HumanProportions = {
  hips: [0, 0.97, 0],
  spine: [0, 1.09, 0.01],
  chest: [0, 1.28, 0.02],
  head: [0, 1.56, 0.06],
  arm: [0.225, 1.46, 0.01],
  elbow: [0.4, 1.2, -0.01],
  hand: [0.52, 0.95, 0.06],
  leg: [0.11, 0.94, 0],
  knee: [0.13, 0.52, 0.02],
  foot: [0.14, 0.1, -0.02],
};

/** More glacier than man: no neck, shoulders like a gate, hands that nearly reach the ground. */
export const GOLEM: HumanProportions = {
  hips: [0, 0.8, 0],
  spine: [0, 0.95, 0.02],
  chest: [0, 1.2, 0.04],
  head: [0, 1.44, 0.24],
  arm: [0.46, 1.42, 0.02],
  elbow: [0.66, 1.02, 0],
  hand: [0.76, 0.62, 0.1],
  leg: [0.21, 0.76, 0],
  knee: [0.25, 0.42, 0.03],
  foot: [0.27, 0.12, -0.02],
};

/** A thin woman without feet. */
export const WRAITH: HumanProportions = {
  hips: [0, 0.98, 0],
  spine: [0, 1.1, 0],
  chest: [0, 1.29, 0.01],
  head: [0, 1.57, 0.04],
  arm: [0.17, 1.47, 0],
  elbow: [0.33, 1.2, -0.02],
  hand: [0.47, 0.96, 0.05],
  leg: [0.08, 0.95, 0],
  knee: [0.09, 0.53, 0.02],
  foot: [0.1, 0.1, -0.02],
};

/** The boss of the tombs: broad, bent over, and with arms that reach down to his knees. */
export const GRAVEDIGGER: HumanProportions = {
  hips: [0, 0.96, -0.02],
  spine: [0, 1.08, 0],
  chest: [0, 1.27, 0.06],
  head: [0, 1.52, 0.23],
  arm: [0.27, 1.44, 0.06],
  elbow: [0.47, 1.14, 0.03],
  hand: [0.61, 0.85, 0.11],
  leg: [0.135, 0.92, -0.01],
  knee: [0.16, 0.51, 0.025],
  foot: [0.175, 0.1, -0.02],
};

/** The second boss. Tall and upright: somebody who has stood guard for a very long time. */
export const WARDEN: HumanProportions = {
  hips: [0, 1.02, 0],
  spine: [0, 1.15, 0.005],
  chest: [0, 1.36, 0.015],
  head: [0, 1.66, 0.045],
  arm: [0.25, 1.55, 0.005],
  elbow: [0.42, 1.27, -0.01],
  hand: [0.535, 1.0, 0.06],
  leg: [0.115, 0.99, 0],
  knee: [0.135, 0.55, 0.02],
  foot: [0.145, 0.1, -0.02],
};

/** Long thin legs, the body high above the ice. */
export const WEAVER: SpiderProportions = { body: 0.44, hip: 0.12, knee: [0.47, 0.78], foot: 0.84 };

// ---- The Lava Chambers

/** A bag full of gas on short, pointed legs. */
export const TICK: SpiderProportions = { body: 0.25, hip: 0.14, knee: [0.36, 0.43], foot: 0.52 };

/** Lean and long, with hands that reach the knees. */
export const DEMON: HumanProportions = {
  hips: [0, 1.0, 0],
  spine: [0, 1.13, 0],
  chest: [0, 1.33, 0.02],
  head: [0, 1.62, 0.1],
  arm: [0.24, 1.51, 0.01],
  elbow: [0.42, 1.21, -0.03],
  hand: [0.55, 0.92, 0.05],
  leg: [0.115, 0.97, 0],
  knee: [0.16, 0.56, 0.06],
  foot: [0.165, 0.12, -0.05],
};

/** A furnace that learned to walk. The hump is higher than the head. */
export const SLAGGER: HumanProportions = {
  hips: [0, 0.74, 0],
  spine: [0, 0.9, 0.02],
  chest: [0, 1.18, 0.04],
  head: [0, 1.3, 0.36],
  arm: [0.5, 1.36, 0.06],
  elbow: [0.72, 0.96, 0.04],
  hand: [0.8, 0.54, 0.14],
  leg: [0.22, 0.7, 0],
  knee: [0.27, 0.39, 0.03],
  foot: [0.29, 0.12, -0.02],
};

/** Upright and thin, burnt from the inside. */
export const PRIEST: HumanProportions = {
  hips: [0, 0.98, 0],
  spine: [0, 1.1, 0],
  chest: [0, 1.3, 0.01],
  head: [0, 1.59, 0.05],
  arm: [0.2, 1.48, 0],
  elbow: [0.36, 1.21, -0.02],
  hand: [0.48, 0.95, 0.06],
  leg: [0.1, 0.95, 0],
  knee: [0.115, 0.52, 0.02],
  foot: [0.12, 0.1, -0.02],
};

// ---- The Enchanted Jungle

/** A tree on two legs. Its arms reach the ground. */
export const WALKER: HumanProportions = {
  hips: [0, 1.02, 0],
  spine: [0, 1.17, 0.01],
  chest: [0, 1.4, 0.03],
  head: [0, 1.6, 0.17],
  arm: [0.32, 1.56, 0.01],
  elbow: [0.56, 1.12, -0.02],
  hand: [0.7, 0.64, 0.08],
  leg: [0.17, 0.98, 0],
  knee: [0.22, 0.54, 0.05],
  foot: [0.24, 0.1, -0.03],
};

/** An old woman below the head of a mushroom. */
export const MOTHER: HumanProportions = {
  hips: [0, 0.86, 0],
  spine: [0, 0.98, 0],
  chest: [0, 1.17, 0.01],
  head: [0, 1.42, 0.05],
  arm: [0.17, 1.33, 0],
  elbow: [0.33, 1.08, -0.01],
  hand: [0.45, 0.84, 0.06],
  leg: [0.09, 0.83, 0],
  knee: [0.1, 0.46, 0.02],
  foot: [0.11, 0.09, -0.02],
};

/** Joints of everything in the jungle that is neither a beast nor a man, in the order of their bones. */
export const THORNLING: Readonly<Record<string, V3>> = {
  body: [0, 0.27, 0],
  lid: [0, 0.36, -0.16],
  crown: [0, 0.52, -0.06],
  legFR: [-0.15, 0.24, 0.13],
  shinFR: [-0.3, 0.3, 0.24],
  legFL: [0.15, 0.24, 0.13],
  shinFL: [0.3, 0.3, 0.24],
  legBR: [-0.16, 0.24, -0.13],
  shinBR: [-0.31, 0.3, -0.24],
  legBL: [0.16, 0.24, -0.13],
  shinBL: [0.31, 0.3, -0.24],
};
export const SPITTER: Readonly<Record<string, V3>> = {
  foot: [0, 0, 0],
  stem1: [0, 0.1, 0],
  stem2: [0, 0.42, -0.1],
  stem3: [0, 0.76, -0.1],
  head: [0, 1.04, 0.02],
  jaw: [0, 1.0, 0.1],
  petal0: [0, 1.17, 0.1],
  petal1: [0.115, 1.1, 0.11],
  petal2: [0.1, 0.98, 0.12],
  petal3: [0, 0.92, 0.12],
  petal4: [-0.1, 0.98, 0.12],
  petal5: [-0.115, 1.1, 0.11],
};
export const MANTIS: Readonly<Record<string, V3>> = {
  hips: [0, 0.66, -0.06],
  belly: [0, 0.68, -0.2],
  tail: [0, 0.7, -0.52],
  chest: [0, 0.72, 0.04],
  head: [0, 1.24, 0.2],
  armR: [-0.1, 1.1, 0.2],
  foreR: [-0.27, 0.86, 0.36],
  bladeR: [-0.22, 1.2, 0.56],
  armL: [0.1, 1.1, 0.2],
  foreL: [0.27, 0.86, 0.36],
  bladeL: [0.22, 1.2, 0.56],
  wingR: [-0.06, 0.8, -0.08],
  wingL: [0.06, 0.8, -0.08],
  legFR: [-0.09, 0.64, 0.05],
  shinFR: [-0.42, 0.86, 0.3],
  legFL: [0.09, 0.64, 0.05],
  shinFL: [0.42, 0.86, 0.3],
  legBR: [-0.09, 0.64, -0.12],
  shinBR: [-0.42, 0.88, -0.36],
  legBL: [0.09, 0.64, -0.12],
  shinBL: [0.42, 0.88, -0.36],
};
export const BEETLE: Readonly<Record<string, V3>> = {
  body: [0, 0.46, -0.1],
  head: [0, 0.44, 0.46],
  caseR: [-0.04, 0.78, 0.2],
  caseL: [0.04, 0.78, 0.2],
  legFR: [-0.34, 0.34, 0.34],
  shinFR: [-0.62, 0.38, 0.52],
  legFL: [0.34, 0.34, 0.34],
  shinFL: [0.62, 0.38, 0.52],
  legMR: [-0.4, 0.34, 0],
  shinMR: [-0.74, 0.38, 0],
  legML: [0.4, 0.34, 0],
  shinML: [0.74, 0.38, 0],
  legBR: [-0.36, 0.34, -0.34],
  shinBR: [-0.66, 0.38, -0.56],
  legBL: [0.36, 0.34, -0.34],
  shinBL: [0.66, 0.38, -0.56],
};

// ---- The Origin of the Curse

/** One of the lost workers. As tall as the hero, and just as upright: something stands inside. */
export const DELVER: HumanProportions = {
  hips: [0, 0.98, 0],
  spine: [0, 1.1, 0],
  chest: [0, 1.28, 0.005],
  head: [0, 1.57, 0.04],
  arm: [0.235, 1.46, 0],
  elbow: [0.41, 1.21, -0.02],
  hand: [0.535, 0.975, 0.055],
  leg: [0.12, 0.95, 0],
  knee: [0.145, 0.53, 0.02],
  foot: [0.155, 0.1, -0.02],
};

/** A shadow with long arms. Nothing below its knees. */
export const SHADE: HumanProportions = {
  hips: [0, 1.0, 0],
  spine: [0, 1.13, 0],
  chest: [0, 1.34, 0.01],
  head: [0, 1.62, 0.07],
  arm: [0.2, 1.53, 0],
  elbow: [0.4, 1.2, -0.03],
  hand: [0.55, 0.86, 0.05],
  leg: [0.09, 0.97, 0],
  knee: [0.1, 0.55, 0.02],
  foot: [0.11, 0.12, -0.02],
};

/** A priest who has carried stone for so long that it grew into him. */
export const CASTER: HumanProportions = {
  hips: [0, 0.99, 0],
  spine: [0, 1.11, 0],
  chest: [0, 1.31, 0.01],
  head: [0, 1.6, 0.045],
  arm: [0.21, 1.49, 0],
  elbow: [0.38, 1.22, -0.02],
  hand: [0.5, 0.97, 0.07],
  leg: [0.105, 0.96, 0],
  knee: [0.12, 0.53, 0.02],
  foot: [0.125, 0.1, -0.02],
};

/** A statue that was told to stay. */
export const GUARDIAN: HumanProportions = {
  hips: [0, 0.98, 0],
  spine: [0, 1.12, 0.005],
  chest: [0, 1.34, 0.01],
  head: [0, 1.65, 0.05],
  arm: [0.315, 1.53, 0],
  elbow: [0.51, 1.23, -0.02],
  hand: [0.635, 0.94, 0.06],
  leg: [0.16, 0.94, 0],
  knee: [0.19, 0.52, 0.03],
  foot: [0.2, 0.11, -0.02],
};

/** A woman below a veil. */
export const SINGER: HumanProportions = {
  hips: [0, 0.99, 0],
  spine: [0, 1.11, 0],
  chest: [0, 1.31, 0.005],
  head: [0, 1.6, 0.03],
  arm: [0.165, 1.49, 0],
  elbow: [0.31, 1.22, -0.02],
  hand: [0.44, 0.98, 0.06],
  leg: [0.08, 0.96, 0],
  knee: [0.09, 0.53, 0.02],
  foot: [0.1, 0.1, -0.02],
};

/** The hand of a statue. It walks on its fingers and drags the rest behind. */
export const HAND: Readonly<Record<string, V3>> = {
  palm: [0, 0.25, 0],
  stump: [0, 0.22, -0.17],
  leg0: [-0.125, 0.23, -0.02],
  shin0: [-0.27, 0.27, 0.08],
  leg1: [-0.1, 0.26, 0.12],
  shin1: [-0.155, 0.35, 0.29],
  leg2: [-0.033, 0.27, 0.135],
  shin2: [-0.045, 0.385, 0.325],
  leg3: [0.036, 0.265, 0.13],
  shin3: [0.062, 0.37, 0.305],
  leg4: [0.1, 0.25, 0.1],
  shin4: [0.165, 0.33, 0.235],
};
/** Where the tips of its fingers stand, thumb first. */
export const FINGERTIPS: readonly V3[] = [
  [-0.32, 0.014, 0.17],
  [-0.18, 0.014, 0.41],
  [-0.05, 0.014, 0.46],
  [0.08, 0.014, 0.43],
  [0.215, 0.014, 0.335],
];

/** What wore Lene's father. It has no legs, because it never needed any. */
export const SPIRIT: Readonly<Record<string, V3>> = {
  root: [0, 1.5, 0],
  chest: [0, 2.35, 0.05],
  head: [0, 3.05, 0.25],
  armR: [-0.62, 2.85, 0.05],
  foreR: [-1.12, 2.1, 0.2],
  handR: [-1.3, 1.3, 0.62],
  armL: [0.62, 2.85, 0.05],
  foreL: [1.12, 2.1, 0.2],
  handL: [1.3, 1.3, 0.62],
  tail: [0, 0.9, -0.15],
};

/** A mole as big as a pony. Its head is a model of its own and follows the last bone. */
export const MOLE: Readonly<Record<string, V3>> = {
  body: [0, 0.34, -0.2],
  chest: [0, 0.34, 0.1],
  armR: [-0.22, 0.24, 0.27],
  handR: [-0.35, 0.11, 0.41],
  armL: [0.22, 0.24, 0.27],
  handL: [0.35, 0.11, 0.41],
  legR: [-0.2, 0.2, -0.36],
  footR: [-0.225, 0.07, -0.31],
  legL: [0.2, 0.2, -0.36],
  footL: [0.225, 0.07, -0.31],
  tail1: [0, 0.24, -0.53],
  tail2: [0.026, 0.17, -0.65],
  head: [0, 0.4, 0.47],
};

const chainRig = (name: string, joints: Readonly<Record<string, V3>>): Rig => ({
  name,
  bones: Object.entries(joints).map(([bone, at]) => ({ name: bone, at })),
});

/** Animals on four legs. Every leg has two parts, `foot` is where the second one ends. */
export interface BeastProportions {
  hips: V3;
  chest: V3;
  neck: V3;
  head: V3;
  jaw: V3;
  tail: readonly [V3, V3, V3, V3];
  /** Left side. The right side is mirrored. */
  front: { leg: V3; shin: V3; foot: V3 };
  back: { leg: V3; shin: V3; foot: V3 };
}

export const HOUND: BeastProportions = {
  hips: [0, 0.62, -0.32],
  chest: [0, 0.64, 0.18],
  neck: [0, 0.72, 0.34],
  head: [0, 0.84, 0.5],
  jaw: [0, 0.79, 0.55],
  tail: [
    [0, 0.66, -0.48],
    [0, 0.6, -0.64],
    [0, 0.52, -0.79],
    [0, 0.46, -0.93],
  ],
  front: { leg: [0.125, 0.6, 0.23], shin: [0.14, 0.33, 0.17], foot: [0.145, 0.03, 0.23] },
  back: { leg: [0.125, 0.58, -0.34], shin: [0.145, 0.33, -0.46], foot: [0.15, 0.03, -0.38] },
};

export const NEWT: BeastProportions = {
  hips: [0, 0.23, -0.36],
  chest: [0, 0.25, 0.18],
  neck: [0, 0.27, 0.36],
  head: [0, 0.28, 0.5],
  jaw: [0, 0.22, 0.54],
  tail: [
    [0, 0.21, -0.56],
    [0, 0.17, -0.82],
    [0, 0.13, -1.06],
    [0, 0.1, -1.28],
  ],
  front: { leg: [0.16, 0.22, 0.24], shin: [0.37, 0.21, 0.25], foot: [0.43, 0.02, 0.33] },
  back: { leg: [0.15, 0.2, -0.38], shin: [0.37, 0.2, -0.36], foot: [0.44, 0.02, -0.26] },
};

export function beastRig(name: string, p: BeastProportions): Rig {
  const bones: { name: string; at: V3 }[] = [
    { name: 'hips', at: p.hips },
    { name: 'chest', at: p.chest },
    { name: 'neck', at: p.neck },
    { name: 'head', at: p.head },
    { name: 'jaw', at: p.jaw },
  ];
  p.tail.forEach((at, i) => {
    bones.push({ name: `tail${i + 1}`, at });
  });
  for (const [tag, leg] of [
    ['F', p.front],
    ['B', p.back],
  ] as const)
    for (const s of ['R', 'L'] as const) {
      const at = (v: V3): V3 => (s === 'R' ? flip(v) : v);
      bones.push({ name: `leg${tag}${s}`, at: at(leg.leg) }, { name: `shin${tag}${s}`, at: at(leg.shin) });
    }
  return { name, bones };
}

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

/** A woman who swings a pickaxe for a living. */
export const RUNA: HumanProportions = {
  hips: [0, 0.92, 0],
  spine: [0, 1.04, 0],
  chest: [0, 1.2, 0.005],
  head: [0, 1.47, 0.03],
  arm: [0.2, 1.36, 0],
  elbow: [0.35, 1.12, -0.01],
  hand: [0.46, 0.89, 0.055],
  leg: [0.105, 0.89, 0],
  knee: [0.12, 0.49, 0.02],
  foot: [0.13, 0.09, -0.02],
};

/** A thin man who has never walked upright through a door. */
export const MAGPIE: HumanProportions = {
  hips: [0, 0.86, -0.02],
  spine: [0, 0.98, 0],
  chest: [0, 1.14, 0.06],
  head: [0, 1.36, 0.17],
  arm: [0.17, 1.29, 0.05],
  elbow: [0.31, 1.04, 0.02],
  hand: [0.42, 0.79, 0.1],
  leg: [0.09, 0.84, -0.02],
  knee: [0.12, 0.47, 0.04],
  foot: [0.13, 0.09, -0.02],
};

/** The giant in the burning lake, in metres. Its feet are never seen. */
export const COLOSSUS_BODY = {
  root: [0, 0, 0],
  belly: [0, 1.3, -0.1],
  chest: [0, 2.7, 0],
  head: [0, 4.35, 0.75],
  jaw: [0, 4.3, 1.0],
  shoulder: [2.15, 3.85, 0],
} as const satisfies Record<string, V3>;

/** Segments of its arms. They hang on a string of lava and can move far apart. */
export const COLOSSUS_ARM = {
  segments: 8,
  /** Middle of the first one behind the palm, and metres to the next. */
  first: -1.62,
  gap: 1,
  /** Knuckle, second joint and side of each finger. The last one is the thumb. */
  fingers: [
    { root: [0.68, 0.06, 0.72], joint: [0.86, 0.02, 1.42] },
    { root: [0.06, 0.12, 0.86], joint: [0.1, 0.1, 1.68] },
    { root: [-0.54, 0.08, 0.76], joint: [-0.64, 0.04, 1.5] },
    { root: [-0.84, -0.04, -0.12], joint: [-1.3, -0.1, 0.42] },
  ],
} as const;

function giantRig(): Rig {
  const b = COLOSSUS_BODY;
  return {
    name: 'lavaColossus',
    bones: [
      { name: 'root', at: b.root },
      { name: 'belly', at: b.belly },
      { name: 'chest', at: b.chest },
      { name: 'head', at: b.head },
      { name: 'jaw', at: b.jaw },
      { name: 'shoulderR', at: flip(b.shoulder) },
      { name: 'shoulderL', at: b.shoulder },
    ],
  };
}

function giantArmRig(): Rig {
  const a = COLOSSUS_ARM;
  const bones: { name: string; at: V3 }[] = [{ name: 'palm', at: [0, 0, 0] }];
  a.fingers.forEach((f, i) => {
    bones.push({ name: `finger${i}`, at: f.root }, { name: `tip${i}`, at: f.joint });
  });
  for (let i = 0; i < a.segments; i++) bones.push({ name: `arm${i}`, at: [0, 0, a.first - i * a.gap] });
  return { name: 'lavaColossusArm', bones };
}

/** The tree in the middle of the jungle. Its upper half turns, and its crown opens around the heart. */
export const ANCIENT_TREE = {
  /** Where the upper half sits on the stump, the hinge of the jaw, the left antler, and the heart. */
  trunk: [0, 1.15, 0],
  jaw: [0, 1.62, 1.02],
  antler: [0.95, 2.45, -0.1],
  heart: [0, 2.92, 0],
  /** Bark around the heart, modelled closed: how many plates, height and distance of their hinges. */
  shutters: 6,
  shutterHigh: 2.62,
  shutterOut: 0.98,
  /** Petals around the heart, modelled wide open. */
  petals: 8,
  petalHigh: 2.82,
  petalOut: 0.5,
} as const;
/** Roots that it uses like arms: joints along the z axis, from its body to the end. */
export const ANCIENT_ARM = { joints: 13, gap: 0.8 } as const;

function ancientRig(): Rig {
  const t = ANCIENT_TREE;
  const around = (n: number, i: number, r: number, y: number): V3 => {
    const a = (i / n) * Math.PI * 2;
    return [Math.sin(a) * r, y, Math.cos(a) * r];
  };
  return {
    name: 'jungleAncient',
    bones: [
      { name: 'trunk', at: t.trunk },
      { name: 'jaw', at: t.jaw },
      { name: 'antlerL', at: t.antler },
      { name: 'antlerR', at: flip(t.antler) },
      { name: 'heart', at: t.heart },
      ...Array.from({ length: t.shutters }, (_, i) => ({
        name: `shutter${i}`,
        at: around(t.shutters, i, t.shutterOut, t.shutterHigh),
      })),
      ...Array.from({ length: t.petals }, (_, i) => ({
        name: `petal${i}`,
        at: around(t.petals, i, t.petalOut, t.petalHigh),
      })),
    ],
  };
}

const ancientArmRig = (): Rig => ({
  name: 'jungleAncientArm',
  bones: Array.from({ length: ANCIENT_ARM.joints }, (_, i) => ({
    name: `j${i}`,
    at: [0, 0, i * ANCIENT_ARM.gap] as V3,
  })),
});

export const RIGS = {
  mole: chainRig('mole', MOLE),
  hero: humanRig('hero', HERO),
  miner: humanRig('miner', MINER),
  powderMan: humanRig('powderMan', POWDER),
  timberGuard: humanRig('timberGuard', GUARD),
  foreman: humanRig('foreman', FOREMAN),
  lanternBearer: humanRig('lanternBearer', LANTERN),
  driller: humanRig('driller', DRILLER),
  dowser: humanRig('dowser', DOWSER),
  crawler: spiderRig('crawler', CRAWLER),
  frostling: humanRig('frostling', FROSTLING),
  frostHunter: humanRig('frostHunter', HUNTER),
  frostGolem: humanRig('frostGolem', GOLEM),
  frostWraith: humanRig('frostWraith', WRAITH),
  frostWarden: humanRig('frostWarden', WARDEN),
  tombGravedigger: humanRig('tombGravedigger', GRAVEDIGGER),
  frostSpider: spiderRig('frostSpider', WEAVER),
  lavaTick: spiderRig('lavaTick', TICK),
  lavaNewt: beastRig('lavaNewt', NEWT),
  lavaHound: beastRig('lavaHound', HOUND),
  lavaDemon: humanRig('lavaDemon', DEMON),
  lavaGolem: humanRig('lavaGolem', SLAGGER),
  lavaPriest: humanRig('lavaPriest', PRIEST),
  lavaColossus: giantRig(),
  lavaColossusArm: giantArmRig(),
  jungleRootwalker: humanRig('jungleRootwalker', WALKER),
  jungleMother: humanRig('jungleMother', MOTHER),
  jungleThornling: chainRig('jungleThornling', THORNLING),
  jungleSpitter: chainRig('jungleSpitter', SPITTER),
  jungleMantis: chainRig('jungleMantis', MANTIS),
  jungleBeetle: chainRig('jungleBeetle', BEETLE),
  jungleAncient: ancientRig(),
  jungleAncientArm: ancientArmRig(),
  tombHand: chainRig('tombHand', HAND),
  tombDelver: humanRig('tombDelver', DELVER),
  tombShade: humanRig('tombShade', SHADE),
  tombCaster: humanRig('tombCaster', CASTER),
  tombGuardian: humanRig('tombGuardian', GUARDIAN),
  tombSinger: humanRig('tombSinger', SINGER),
  tombLamplighter: humanRig('tombLamplighter', DELVER),
  tombSpirit: chainRig('tombSpirit', SPIRIT),
  trader: humanRig('trader', TRADER),
  odo: humanRig('odo', ODO),
  karin: humanRig('karin', KARIN),
  lene: humanRig('lene', LENE),
  runa: humanRig('runa', RUNA),
  magpie: humanRig('magpie', MAGPIE),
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
