import { filter, mix, pluck, ring, type Signal, silence, swell, tone, whiteNoise } from './dsp.ts';

export type Maker = (random: () => number) => Signal;

export interface SoundDef {
  /** How many different versions are made, so nothing sounds repeated. */
  variants: number;
  gain: number;
  /** Share sent into the echo of the cave. */
  echo: number;
  make: Maker;
}

export const STEEL = [1, 1.83, 2.71, 3.62, 4.96, 6.3, 7.9];
export const GLASS = [1, 2.32, 4.25, 6.63, 9.38];
export const BELL = [0.5, 1, 1.19, 1.56, 2, 2.66, 3.01, 4.1];

/** Air pushed aside by something fast. */
export function whoosh(
  random: () => number,
  length: number,
  from: number,
  to: number,
  peak: number,
  body: number,
): Signal {
  const noise = whiteNoise(length, random);
  const sweep = (t: number): number => {
    const u = t / length;
    const k = u < peak ? u / peak : 1 - ((u - peak) / (1 - peak)) * 0.75;
    return from + (to - from) * k * k;
  };
  const air = filter(filter(noise, 'band', sweep, 1.5), 'high', 160);
  const low = filter(noise, 'band', (t) => sweep(t) * 0.35, 1.2);
  return swell(mix(air, low, body), peak, 2.1);
}

export function thud(length: number, from: number, to: number, tail: number): Signal {
  return pluck(
    tone(length, (t) => to + (from - to) * Math.exp(-t * 42)),
    0.001,
    tail,
  );
}

export function click(random: () => number, frequency: number, tail: number): Signal {
  return pluck(filter(whiteNoise(tail * 1.4, random), 'high', frequency, 0.8), 0, tail);
}

/** Many small stones falling. */
export function rubble(
  random: () => number,
  length: number,
  grains: number,
  low: number,
  high: number,
): Signal {
  const out = silence(length);
  for (let i = 0; i < grains; i++) {
    const when = random() ** 1.7 * (length - 0.06);
    const f = low + random() * (high - low);
    mix(
      out,
      pluck(filter(whiteNoise(0.05, random), 'band', f, 3), 0.0005, 0.02 + random() * 0.03),
      (0.3 + random() * 0.7) * (1 - when / length),
      when,
    );
  }
  return out;
}

/** A rough voice: a buzzing source shaped by two moving resonances, like a throat. */
export function voice(
  random: () => number,
  length: number,
  pitch: (t: number) => number,
  a: number,
  b: number,
  rough: number,
): Signal {
  let wander = 0;
  const source = tone(
    length,
    (t) => {
      wander += (random() - 0.5) * rough;
      wander *= 0.997;
      return pitch(t) * (1 + wander);
    },
    'saw',
  );
  mix(source, whiteNoise(length, random), 0.35);
  const out = filter(source, 'band', a, 4);
  mix(out, filter(source, 'band', b, 5), 0.7);
  mix(out, filter(source, 'low', a * 0.6, 0.8), 0.35);
  return out;
}

/** Dry wood: short, uneven tones without a clear pitch. */
const WOOD = [1, 1.57, 2.24, 2.92, 3.71];

export const knock = (r: () => number, pitch: number, tail: number): Signal =>
  mix(ring(tail * 1.3, pitch, WOOD, tail, r, 0.62), click(r, 900, 0.02), 0.5);

/** Wood under tension: many tiny slips that come faster and faster. */
export function creak(r: () => number, length: number, from: number, to: number): Signal {
  const out = silence(length);
  let t = 0;
  while (t < length - 0.03) {
    const u = t / length;
    mix(
      out,
      pluck(
        filter(whiteNoise(0.03, r), 'band', (from + (to - from) * u) * (0.9 + r() * 0.2), 7),
        0.0005,
        0.022,
      ),
      0.5 + u * 0.5,
      t,
    );
    t += (0.034 - u * 0.02) * (0.6 + r() * 0.8);
  }
  return out;
}

/** Small hard pings: coins touching coins. */
export function jingle(r: () => number, length: number, count: number): Signal {
  const out = silence(length);
  for (let i = 0; i < count; i++) {
    const at = (i / count) * (length - 0.3) * (0.7 + r() * 0.3);
    mix(
      out,
      pluck(ring(0.28, 2600 + r() * 2400, [1, 1.47, 2.09], 0.2, r, 0.6), 0.0005, 0.22),
      0.3 + r() * 0.4,
      at,
    );
  }
  return out;
}

/** Notes that ring after each other. */
export function chime(
  r: () => number,
  notes: readonly number[],
  gap: number,
  tail: number,
  body = BELL,
): Signal {
  const out = silence(tail + gap * notes.length);
  for (const [i, f] of notes.entries())
    mix(out, pluck(ring(tail, f, body, tail, r, 0.45), 0.008, tail), 0.7, i * gap);
  return out;
}
