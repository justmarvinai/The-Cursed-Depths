/**
 * A pose is a short list of numbers that describes a whole body, in words an animator would use:
 * "hips a bit lower, chest turned right, blade pointing back". The solver turns it into bones.
 * Angles are in degrees, 0 looks forward, negative is the character's right. Heights are metres.
 */
const KEYS = [
  /** Whole body: lift, tip forward, tip sideways, turn on the heel. */
  'lift',
  'tip',
  'tilt',
  'spin',
  'hipX',
  'hipY',
  'hipZ',
  'hipYaw',
  'hipPitch',
  'hipRoll',
  'chestYaw',
  'chestPitch',
  'chestRoll',
  'headYaw',
  'headPitch',
  'headRoll',
  /** Right hand: direction, distance from the body's axis, height. */
  'handA',
  'handR',
  'handH',
  /** Weapon: direction, elevation (above 90 points backwards), turn of the edge. */
  'bladeA',
  'bladeE',
  'bladeRoll',
  /** Left hand: 1 holds the weapon, 0 moves freely. */
  'grip',
  'leftA',
  'leftR',
  'leftH',
  /** Direction of a second weapon in the left hand. */
  'offA',
  'offE',
  'offRoll',
  /** Where the feet want to stand. */
  'footRX',
  'footRZ',
  'footLX',
  'footLZ',
] as const;

export type PoseKey = (typeof KEYS)[number];
export type PoseValues = Partial<Record<PoseKey, number>>;
export type Pose = Float32Array;
export const P = Object.fromEntries(KEYS.map((k, i) => [k, i])) as Record<PoseKey, number>;
export const POSE_SIZE = KEYS.length;
const WRAPPED: ReadonlySet<number> = new Set([P.bladeA, P.handA, P.offA, P.spin]);

export const makePose = (values: PoseValues, base?: Pose): Pose => {
  const pose = base ? base.slice() : new Float32Array(POSE_SIZE);
  for (const [k, v] of Object.entries(values)) pose[P[k as PoseKey]] = v;
  return pose;
};

/** Mixes two poses. Directions take the short way round. */
export function mixPose(out: Pose, a: Pose, b: Pose, t: number): void {
  for (let i = 0; i < POSE_SIZE; i++) {
    let d = b[i] - a[i];
    if (WRAPPED.has(i)) d -= Math.round(d / 360) * 360;
    out[i] = a[i] + d * t;
  }
}

export interface Clip {
  times: number[];
  poses: Pose[];
}

/**
 * Builds a clip from key poses. Values that are left out stay as they were in the key before.
 * Attack clips use the rules' own clock: 0-1 wind-up, 1-2 hit, 2-3 recovery.
 */
export function makeClip(base: Pose, keys: readonly (PoseValues & { at: number })[]): Clip {
  const times: number[] = [];
  const poses: Pose[] = [];
  let last = base;
  for (const { at, ...values } of keys) {
    last = makePose(values, last);
    times.push(at);
    poses.push(last);
  }
  return { times, poses };
}

/** Smooth curve through the keys, without overshooting them. */
export function sampleClip(out: Pose, clip: Clip, time: number): void {
  const { times, poses } = clip;
  const n = times.length;
  if (time <= times[0]) {
    out.set(poses[0]);
    return;
  }
  if (time >= times[n - 1]) {
    out.set(poses[n - 1]);
    return;
  }
  let i = 0;
  while (time > times[i + 1]) i++;
  const h = times[i + 1] - times[i];
  const t = (time - times[i]) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  const p1 = poses[i];
  const p2 = poses[i + 1];
  const p0 = poses[Math.max(0, i - 1)];
  const p3 = poses[Math.min(n - 1, i + 2)];
  const h0 = i > 0 ? times[i] - times[i - 1] : h;
  const h1 = i + 2 < n ? times[i + 2] - times[i + 1] : h;
  for (let k = 0; k < POSE_SIZE; k++) {
    const d = (p2[k] - p1[k]) / h;
    const before = (p1[k] - p0[k]) / h0;
    const after = (p3[k] - p2[k]) / h1;
    // Where the direction changes the curve flattens, so extremes are held and never passed.
    const m1 = before * d <= 0 ? 0 : (2 * before * d) / (before + d);
    const m2 = after * d <= 0 ? 0 : (2 * after * d) / (after + d);
    out[k] =
      (2 * t3 - 3 * t2 + 1) * p1[k] +
      (t3 - 2 * t2 + t) * h * m1 +
      (3 * t2 - 2 * t3) * p2[k] +
      (t3 - t2) * h * m2;
  }
}
