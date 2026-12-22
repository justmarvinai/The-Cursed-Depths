export const TAU = Math.PI * 2;

export const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smoothstep = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Frame-rate independent smoothing factor. `rate` is roughly "how many times per second". */
export const damp = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

// Angles: 0 looks towards +z (down the screen), positive turns towards +x (screen right).
export const dirX = (a: number): number => Math.sin(a);
export const dirZ = (a: number): number => Math.cos(a);
export const angleOf = (x: number, z: number): number => Math.atan2(x, z);
export const wrapAngle = (a: number): number => {
  const w = (a + Math.PI) % TAU;
  return (w < 0 ? w + TAU : w) - Math.PI;
};
export const angleDelta = (from: number, to: number): number => wrapAngle(to - from);
export const turnTowards = (from: number, to: number, maxStep: number): number =>
  wrapAngle(from + clamp(angleDelta(from, to), -maxStep, maxStep));
export const lerpAngle = (a: number, b: number, t: number): number => a + angleDelta(a, b) * t;
