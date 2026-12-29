import type * as THREE from 'three';
import type { Appearance, Body, Build } from '../../content/appearance.ts';
import { smoothstep } from '../../shared/math.ts';
import { HERO } from '../../shared/rigs.ts';

/**
 * One set of clothes fits everybody: each model is made for one body, and bent into shape here. Limbs grow around
 * their bones and the trunk around the spine, so no joint ever moves and every animation still fits. Heads keep
 * their size, because faces are painted at fixed places.
 */
interface Shape {
  /** Thickness of the arms, the legs and the neck. */
  arm: number;
  leg: number;
  neck: number;
  /** Width and depth of the trunk at the shoulders, the waist and the hips. */
  shoulders: number;
  waist: number;
  hips: number;
  /** Metres that the belly stands out. */
  belly: number;
  /** Metres that the chest stands out. */
  chest: number;
}

const BUILDS: Readonly<Record<Build, Shape>> = {
  lean: {
    arm: 0.9,
    leg: 0.92,
    neck: 0.95,
    shoulders: 0.95,
    waist: 0.9,
    hips: 0.94,
    belly: 0,
    chest: 0,
  },
  strong: {
    arm: 1.05,
    leg: 1.03,
    neck: 1.04,
    shoulders: 1.04,
    waist: 0.97,
    hips: 1,
    belly: 0,
    chest: 0,
  },
  broad: {
    ...{ arm: 1.24, leg: 1.12, neck: 1.18, shoulders: 1.17, waist: 1.07, hips: 1.05 },
    ...{ belly: 0, chest: 0.012 },
  },
  stout: {
    ...{ arm: 1.14, leg: 1.14, neck: 1.14, shoulders: 1.08, waist: 1.24, hips: 1.17 },
    ...{ belly: 0.062, chest: 0.008 },
  },
};
/** What a female body does to all of that. */
const BODIES: Readonly<Record<Body, Shape>> = {
  male: { arm: 1, leg: 1, neck: 1, shoulders: 1, waist: 1, hips: 1, belly: 0, chest: 0 },
  female: {
    ...{ arm: 0.86, leg: 0.95, neck: 0.86, shoulders: 0.91, waist: 0.87, hips: 1.045 },
    ...{ belly: 0, chest: 0.024 },
  },
};

function shapeOf({ body, build }: Pick<Appearance, 'body' | 'build'>): Shape {
  const [a, b] = [BUILDS[build], BODIES[body]];
  return {
    ...{ arm: a.arm * b.arm, leg: a.leg * b.leg, neck: a.neck * b.neck },
    ...{ shoulders: a.shoulders * b.shoulders, waist: a.waist * b.waist, hips: a.hips * b.hips },
    ...{ belly: a.belly + b.belly, chest: a.chest + b.chest },
  };
}

type V3 = readonly [number, number, number];
const [ARM, ELBOW, HAND, LEG, KNEE, FOOT] = [
  HERO.arm,
  HERO.elbow,
  HERO.hand,
  HERO.leg,
  HERO.knee,
  HERO.foot,
] as readonly V3[];
const HEAD_Y = 1.62;

/** Pushes a point away from the line between two joints, or towards it. */
function around(p: number[], k: number, a: V3, b: V3, scale: number, share: number): void {
  if (share <= 0) return;
  const [ax, ay, az] = [a[0] * k, a[1], a[2]];
  const [dx, dy, dz] = [b[0] * k - ax, b[1] - ay, b[2] - az];
  const t = ((p[0] - ax) * dx + (p[1] - ay) * dy + (p[2] - az) * dz) / (dx * dx + dy * dy + dz * dz);
  const s = Math.max(-0.25, Math.min(1.25, t));
  const more = (scale - 1) * share;
  p[0] += (p[0] - (ax + dx * s)) * more;
  p[1] += (p[1] - (ay + dy * s)) * more;
  p[2] += (p[2] - (az + dz * s)) * more;
}

/** Bends one point of a model from the usual body into this one. */
function bend(p: number[], s: Shape): void {
  const [x, y, z] = p;
  const k = x < 0 ? -1 : 1;
  const far = Math.abs(x);
  // The arms are stretched out to the sides, so everything beyond the shoulder belongs to them.
  const armed =
    smoothstep(ARM[0] - 0.03, ARM[0] + 0.07, far) * smoothstep(0.98, 1.12, y + (far - ARM[0]) * 0.75);
  const above = smoothstep(HEAD_Y - 0.09, HEAD_Y, y) * (1 - armed);
  const below = smoothstep(LEG[1] + 0.02, LEG[1] - 0.14, y) * (1 - armed);
  const trunk = Math.max(0, 1 - armed - above - below);
  around(p, k, ARM, ELBOW, s.arm, armed * (1 - smoothstep(ELBOW[0] - 0.02, ELBOW[0] + 0.05, far)));
  // Hands are hands, on everybody.
  const fore =
    smoothstep(ELBOW[0] - 0.02, ELBOW[0] + 0.05, far) * (1 - smoothstep(HAND[0] - 0.04, HAND[0] + 0.03, far));
  around(p, k, ELBOW, HAND, 1 + (s.arm - 1) * 0.8, armed * fore);
  const shin = smoothstep(KNEE[1] + 0.03, KNEE[1] - 0.05, y);
  around(p, k, LEG, KNEE, s.leg, below * (1 - shin));
  around(
    p,
    k,
    KNEE,
    FOOT,
    1 + (s.leg - 1) * 0.75,
    below * shin * smoothstep(FOOT[1] - 0.04, FOOT[1] + 0.1, y),
  );
  if (trunk <= 0) return;
  const high = smoothstep(1.16, 1.36, y);
  const low = smoothstep(1.12, 0.98, y);
  const neck = smoothstep(1.47, 1.55, y) * (1 - smoothstep(0.09, 0.16, far));
  const wide = s.waist + (s.shoulders - s.waist) * high + (s.hips - s.waist) * low;
  const scale = (wide + (s.neck - wide) * neck - 1) * trunk;
  p[0] += x * scale;
  p[2] += z * scale;
  if (z <= 0) return;
  // Belly and chest only stand out at the front.
  const front = smoothstep(0, 0.1, z) * trunk;
  if (s.belly > 0)
    p[2] += s.belly * front * Math.exp(-(((y - 1.08) / 0.13) ** 2)) * Math.exp(-((x / 0.17) ** 2));
  if (s.chest > 0)
    p[2] +=
      s.chest * front * Math.exp(-(((y - 1.335) / 0.075) ** 2)) * Math.exp(-(((far - 0.07) / 0.075) ** 2));
}

/** Puts a model of the hero into shape. The first shape of every model is kept, so it can always be bent again. */
export function shapeModel(geometry: THREE.BufferGeometry, look: Appearance): void {
  const key = `${look.body}-${look.build}`;
  const { userData } = geometry;
  if (userData.shape === key) return;
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  if (!userData.flat) userData.flat = Float32Array.from(position.array);
  const flat = userData.flat as Float32Array;
  const shape = shapeOf(look);
  const p = [0, 0, 0];
  for (let i = 0; i < position.count; i++) {
    for (let c = 0; c < 3; c++) p[c] = flat[i * 3 + c];
    bend(p, shape);
    position.setXYZ(i, p[0], p[1], p[2]);
  }
  position.needsUpdate = true;
  userData.shape = key;
}
