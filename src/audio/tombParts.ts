import {
  drive,
  filter,
  mix,
  pluck,
  RATE,
  ring,
  type Signal,
  silence,
  swell,
  tone,
  whiteNoise,
} from './dsp.ts';
import { grind } from './fireParts.ts';
import { GLASS, knock, rubble } from './parts.ts';

type Random = () => number;

/** The curse turns everything around, sounds too. */
export const backwards = (signal: Signal): Signal => signal.reverse();

/** Dry bones that touch each other. Hollow, high and short. */
const BONE = [1, 2.31, 3.87, 5.4];
export const bone = (r: Random, pitch: number, tail: number): Signal =>
  mix(
    ring(tail * 1.3, pitch, BONE, tail, r, 0.55),
    pluck(filter(whiteNoise(0.02, r), 'band', pitch * 3, 2), 0, 0.012),
    0.8,
  );

export function bones(r: Random, length: number, count: number, low = 420, high = 1300): Signal {
  const out = silence(length);
  for (let i = 0; i < count; i++)
    mix(
      out,
      bone(r, low + r() * (high - low), 0.03 + r() * 0.05),
      0.35 + r() * 0.65,
      ((i + r() * 0.8) / count) * Math.max(0, length - 0.09),
    );
  return out;
}

/** A slab as heavy as a horse moves over another one. */
export function slab(r: Random, length: number, from: number, to: number): Signal {
  const out = grind(r, length, from, to);
  mix(out, grind(r, length, from * 0.36, to * 0.36), 1.2);
  mix(out, rubble(r, length, Math.round(length * 26), 700, 2600), 0.35);
  // It sticks and jumps. The knocks carry its weight on small speakers.
  for (let t = 0.02; t < length - 0.1; t += 0.06 + r() * 0.1)
    mix(out, knock(r, 120 + r() * 60, 0.07), 0.3 + r() * 0.35, t);
  return out;
}

/** Two places of resonance in a throat: a, e, o and u. */
const VOWELS = { a: [760, 1180], e: [430, 1900], o: [430, 820], u: [310, 700] } as const;
export type Vowel = keyof typeof VOWELS;

/** Many whispers without a word in them. `rate` is how many syllables fall in a second. */
export function whispers(r: Random, length: number, rate: number, bright = 1): Signal {
  const out = silence(length);
  const kinds = Object.values(VOWELS);
  const count = Math.max(2, Math.round(length * rate));
  for (let i = 0; i < count; i++) {
    const long = Math.min(length, 0.07 + r() * 0.13);
    const [a, b] = kinds[Math.floor(r() * kinds.length)];
    const noise = whiteNoise(long, r);
    const sound = filter(noise, 'band', a * 1.6 * bright, 5);
    mix(sound, filter(noise, 'band', b * 1.7 * bright, 6), 0.9);
    // Every now and then an "s" or a "t".
    if (r() < 0.45) mix(sound, filter(noise, 'high', 4800, 1), 0.06);
    mix(
      out,
      swell(sound, 0.25 + r() * 0.3, 1.2),
      0.5 + r() * 0.5,
      ((i + r() * 0.7) / count) * (length - long),
    );
  }
  return out;
}

/** A dead voice that sings: three throats that do not quite agree, and much breath. */
export function dirge(
  r: Random,
  length: number,
  pitch: (t: number) => number,
  vowel: Vowel,
  breath = 0.3,
): Signal {
  const source = silence(length);
  for (const [detune, speed] of [
    [1, 4.6],
    [1.007, 5.3],
    [0.991, 5.9],
  ] as const)
    mix(
      source,
      tone(length, (t) => pitch(t) * detune * (1 + 0.011 * Math.sin(t * speed * 6.283 + detune * 40)), 'saw'),
      0.33,
    );
  mix(source, whiteNoise(length, r), breath);
  const [a, b] = VOWELS[vowel];
  const out = filter(source, 'band', a, 5);
  mix(out, filter(source, 'band', b, 7), 0.75);
  mix(out, filter(source, 'band', 2600, 5), 0.18);
  return mix(out, filter(source, 'low', a * 0.7, 0.8), 0.4);
}

/** The void: air that is pulled into a hole without a floor. Grows until it is cut off. */
export function maw(r: Random, length: number, from: number, to: number): Signal {
  const curve = (t: number): number => from + (to - from) * (t / length) ** 2;
  const out = filter(whiteNoise(length, r), 'band', curve, 3.2);
  mix(
    out,
    filter(
      tone(length, (t) => curve(t) * 0.5, 'saw'),
      'band',
      (t) => curve(t) * 1.4,
      2,
    ),
    0.6,
  );
  let p = 0;
  for (let i = 0; i < out.length; i++) {
    const u = i / out.length;
    // It turns around itself, quicker and quicker.
    p += (5 + u * 13) / RATE;
    out[i] *= 0.62 + 0.38 * Math.sin(p * 6.283);
  }
  return drive(out, 1.4);
}

/** Splinters of black glass. */
export function splinters(r: Random, length: number, count: number, low: number, high: number): Signal {
  const out = silence(length);
  for (let i = 0; i < count; i++)
    mix(
      out,
      pluck(ring(0.24, low + r() * (high - low), GLASS, 0.16, r, 0.5), 0.0008, 0.05 + r() * 0.15),
      0.25 + r() * 0.6,
      r() ** 1.4 * Math.max(0, length - 0.24),
    );
  return out;
}

/** A blade of glass or steel, heard from its end to its beginning. */
export const mirrored = (r: Random, length: number, pitch: number, ratios: readonly number[]): Signal =>
  backwards(ring(length, pitch, ratios, length * 1.1, r, 0.55));

/** One hollow beat of a heart that is not there. */
export function hollowBeat(length: number, pitch: number): Signal {
  const out = pluck(
    tone(length, (t) => pitch * (1 + Math.exp(-t * 30) * 1.4)),
    0.004,
    length * 0.9,
  );
  mix(
    out,
    pluck(
      tone(length, (t) => pitch * 2.98 * (1 + Math.exp(-t * 40))),
      0.003,
      length * 0.4,
    ),
    0.45,
  );
  return drive(out, 1.8);
}
