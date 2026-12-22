import { Rng } from './rng.ts';

const PERM = new Uint8Array(512);
{
  const rng = new Rng(1337);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = rng.int(0, i);
    const t = p[i];
    p[i] = p[j];
    p[j] = t;
  }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
}

const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const grad = (hash: number, x: number, y: number, z: number): number => {
  const h = hash & 15;
  const u = h < 8 ? x : y;
  const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
  return (h & 1 ? -u : u) + (h & 2 ? -v : v);
};

/** Classic Perlin noise, about -1 to 1. */
export function noise3(x: number, y: number, z: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const fx = x - xi;
  const fy = y - yi;
  const fz = z - zi;
  const X = xi & 255;
  const Y = yi & 255;
  const Z = zi & 255;
  const u = fade(fx);
  const v = fade(fy);
  const w = fade(fz);
  const A = PERM[X] + Y;
  const B = PERM[X + 1] + Y;
  const AA = PERM[A & 511] + Z;
  const AB = PERM[(A + 1) & 511] + Z;
  const BA = PERM[B & 511] + Z;
  const BB = PERM[(B + 1) & 511] + Z;
  return mix(
    mix(
      mix(grad(PERM[AA & 511], fx, fy, fz), grad(PERM[BA & 511], fx - 1, fy, fz), u),
      mix(grad(PERM[AB & 511], fx, fy - 1, fz), grad(PERM[BB & 511], fx - 1, fy - 1, fz), u),
      v,
    ),
    mix(
      mix(grad(PERM[(AA + 1) & 511], fx, fy, fz - 1), grad(PERM[(BA + 1) & 511], fx - 1, fy, fz - 1), u),
      mix(
        grad(PERM[(AB + 1) & 511], fx, fy - 1, fz - 1),
        grad(PERM[(BB + 1) & 511], fx - 1, fy - 1, fz - 1),
        u,
      ),
      v,
    ),
    w,
  );
}

/** Layered noise. Each octave is twice as fine and half as strong. */
export function fbm(x: number, y: number, z: number, octaves = 4): number {
  let amp = 0.5;
  let sum = 0;
  let px = x;
  let py = y;
  let pz = z;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise3(px, py, pz);
    px *= 2.03;
    py *= 2.03;
    pz *= 2.03;
    amp *= 0.5;
  }
  return sum;
}

/** Cell noise. Returns the distance to the nearest cell point and the cell's id (0 to 1). */
export function cells3(x: number, y: number, z: number, out: { d1: number; d2: number; id: number }): void {
  const X = Math.floor(x);
  const Y = Math.floor(y);
  const Z = Math.floor(z);
  let d1 = 9;
  let d2 = 9;
  let id = 0;
  for (let k = -1; k <= 1; k++)
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const h = PERM[(PERM[(PERM[(X + i) & 255] + Y + j) & 255] + Z + k) & 255];
        const h2 = PERM[(h + 71) & 255];
        const h3 = PERM[(h + 149) & 255];
        const dx = X + i + 0.1 + (0.8 * h) / 255 - x;
        const dy = Y + j + 0.1 + (0.8 * h2) / 255 - y;
        const dz = Z + k + 0.1 + (0.8 * h3) / 255 - z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d < d1) {
          d2 = d1;
          d1 = d;
          id = h;
        } else if (d < d2) d2 = d;
      }
  out.d1 = d1;
  out.d2 = d2;
  out.id = id / 255;
}
