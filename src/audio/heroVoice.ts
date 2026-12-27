import { drive, filter, mix, RATE, type Signal, silence, swell, tone, whiteNoise } from './dsp.ts';
import type { SoundDef } from './parts.ts';

type R = () => number;
/** The first three resonances of a throat, in Hz. They make a vowel out of a buzz. */
type Vowel = readonly [number, number, number];
const A: Vowel = [740, 1180, 2550];
const E: Vowel = [540, 1720, 2500];
const O: Vowel = [520, 880, 2450];
const U: Vowel = [340, 900, 2300];
const UH: Vowel = [600, 1250, 2450];
const I: Vowel = [330, 2050, 2800];
const M: Vowel = [240, 1050, 2150];

interface Call {
  length: number;
  /** Hz, over the time from 0 to 1. The voice of the hero lies around 150. */
  pitch: (u: number) => number;
  from: Vowel;
  to?: Vowel;
  /** 0 = only air, 1 = only voice. */
  voiced: number;
  /** Where it is loudest, and how fast it rises and falls. */
  peak?: number;
  sharp?: number;
  /** How much the vocal cords rattle. */
  rough?: number;
  /** The mouth is closed: everything above this is gone. */
  shut?: number;
}

/** A human throat: pulses of the vocal cords and air, shaped by three resonances that move from one vowel to the next. */
function call(r: R, c: Call): Signal {
  const { length, pitch, from, to = from, voiced, peak = 0.2, sharp = 1.2, rough = 0.012, shut } = c;
  let wander = 0;
  const hum = tone(
    length,
    (t) => {
      wander = (wander + (r() - 0.5) * rough) * 0.996;
      return pitch(t / length) * (1 + wander + Math.sin(t * 34) * rough * 0.5);
    },
    'saw',
  );
  // Cords close quickly and open softly. That takes the edge off the saw.
  const cords = filter(hum, 'low', 1500, 0.6);
  const air = filter(whiteNoise(length, r), 'high', 420);
  const source = silence(length);
  mix(source, cords, voiced * 1.15);
  mix(source, air, (1 - voiced) * 0.85 + 0.05);
  const at = (i: 0 | 1 | 2) => (t: number) => from[i] + (to[i] - from[i]) * Math.min(1, (t / length) * 1.5);
  const out = filter(source, 'band', at(0), 5);
  mix(out, filter(source, 'band', at(1), 8), 0.62);
  mix(out, filter(source, 'band', at(2), 9), 0.34);
  // The chest behind it.
  mix(out, filter(cords, 'low', 260, 0.8), 0.32 * voiced);
  const whole = shut === undefined ? out : filter(out, 'low', shut, 0.8);
  return swell(whole, peak, sharp);
}

/** Air drawn in: it gets brighter instead of darker. */
const breathIn = (r: R, length: number, bright = 1): Signal =>
  swell(
    filter(
      filter(whiteNoise(length, r), 'band', (t) => (700 + (t / length) * 1500) * bright, 1.7),
      'high',
      300,
    ),
    0.72,
    1.5,
  );

const cough = (r: R, pitch: number): Signal => {
  const out = call(r, {
    ...{ length: 0.2, pitch: (u) => pitch - u * 40, from: UH, to: A },
    ...{ voiced: 0.45, peak: 0.08, sharp: 1.6, rough: 0.05 },
  });
  return drive(out, 1.9);
};

const start = (r: R, base: number, spread: number): number => base + (r() - 0.5) * spread;

/** The hero says no words aloud, but fights, falls and freezes like a human being. */
export const HERO_SOUNDS = {
  /** A short push of air with a quick blow. */
  heroStrike: {
    variants: 6,
    gain: 0.3,
    echo: 0.1,
    make: (r) => {
      const p = start(r, 168, 26);
      return call(r, {
        ...{ length: 0.15 + r() * 0.05, pitch: (u) => p - u * 38, from: r() < 0.5 ? UH : E, to: UH },
        ...{ voiced: 0.46 + r() * 0.16, peak: 0.16, sharp: 1.5 },
      });
    },
  },
  /** The last blow of a combo: "hya". */
  heroCombo: {
    variants: 5,
    gain: 0.4,
    echo: 0.16,
    make: (r) => {
      const p = start(r, 196, 24);
      return call(r, {
        ...{ length: 0.25 + r() * 0.05, pitch: (u) => p + Math.sin(u * 3.1) * 26 - u * 52 },
        ...{ from: r() < 0.6 ? I : E, to: A, voiced: 0.74, peak: 0.24, sharp: 1.25, rough: 0.018 },
      });
    },
  },
  /** Breath before the heavy blow. */
  heroGathers: { variants: 3, gain: 0.26, echo: 0.08, make: (r) => breathIn(r, 0.3 + r() * 0.06) },
  /** Everything goes into this one. */
  heroHeavy: {
    variants: 5,
    gain: 0.5,
    echo: 0.24,
    make: (r) => {
      const p = start(r, 158, 20);
      const out = call(r, {
        ...{ length: 0.42 + r() * 0.1, pitch: (u) => p + Math.sin(Math.min(1, u * 1.7) * 3.1) * 58 - u * 34 },
        ...{ from: UH, to: A, voiced: 0.82, peak: 0.26, sharp: 1.05, rough: 0.04 },
      });
      return drive(out, 1.8);
    },
  },
  /** "Hff." */
  heroDash: {
    variants: 5,
    gain: 0.27,
    echo: 0.08,
    make: (r) => {
      const p = start(r, 150, 20);
      return call(r, {
        ...{ length: 0.17 + r() * 0.05, pitch: (u) => p - u * 24, from: UH, to: U },
        ...{ voiced: 0.24 + r() * 0.12, peak: 0.14, sharp: 1.5 },
      });
    },
  },
  heroJump: {
    variants: 4,
    gain: 0.32,
    echo: 0.12,
    make: (r) => {
      const p = start(r, 150, 16);
      return call(r, {
        ...{ length: 0.17, pitch: (u) => p + u * 66, from: U, to: UH },
        ...{ voiced: 0.66, peak: 0.55, sharp: 1.3 },
      });
    },
  },
  heroLands: {
    variants: 3,
    gain: 0.3,
    echo: 0.1,
    make: (r) => {
      const p = start(r, 138, 14);
      return call(r, {
        ...{ length: 0.2, pitch: (u) => p - u * 44, from: O, to: U, voiced: 0.62, peak: 0.1, sharp: 1.5 },
      });
    },
  },
  heroHurt: {
    variants: 6,
    gain: 0.46,
    echo: 0.16,
    make: (r) => {
      const p = start(r, 214, 34);
      return call(r, {
        ...{ length: 0.2 + r() * 0.07, pitch: (u) => p - u * 74, from: r() < 0.5 ? E : A, to: UH },
        ...{ voiced: 0.76, peak: 0.12, sharp: 1.2, rough: 0.03 },
      });
    },
  },
  heroPain: {
    variants: 4,
    gain: 0.56,
    echo: 0.26,
    make: (r) => {
      const p = start(r, 236, 26);
      const out = call(r, {
        ...{ length: 0.44 + r() * 0.12, pitch: (u) => p + Math.sin(u * 3.1) * 24 - u * 104 },
        ...{ from: A, to: UH, voiced: 0.84, peak: 0.14, sharp: 1, rough: 0.05 },
      });
      return drive(out, 1.9);
    },
  },
  /** Out of the water, or out of a dream. */
  heroGasps: {
    variants: 3,
    gain: 0.4,
    echo: 0.2,
    make: (r) => {
      const out = silence(0.95);
      mix(out, breathIn(r, 0.42, 1.15), 1);
      const p = start(r, 142, 10);
      const after = call(r, {
        ...{ length: 0.4, pitch: (u) => p - u * 26, from: A, to: UH, voiced: 0.2, peak: 0.2 },
      });
      return mix(out, after, 0.6, 0.5);
    },
  },
  heroCoughs: {
    variants: 3,
    gain: 0.42,
    echo: 0.18,
    make: (r) => {
      const out = silence(0.75);
      mix(out, cough(r, start(r, 172, 20)), 1);
      mix(out, cough(r, start(r, 158, 20)), 0.8, 0.27 + r() * 0.05);
      return out;
    },
  },
  /** Teeth that chatter. */
  heroShivers: {
    variants: 3,
    gain: 0.34,
    echo: 0.12,
    make: (r) => {
      const p = start(r, 158, 16);
      const out = call(r, {
        ...{ length: 0.72, pitch: (u) => p + Math.sin(u * 40) * 9 - u * 14, from: U, to: E },
        ...{ voiced: 0.36, peak: 0.3, sharp: 1 },
      });
      const speed = 15 + r() * 3;
      for (let i = 0; i < out.length; i++)
        out[i] *= 0.35 + 0.65 * Math.max(0, Math.sin((i / RATE) * speed * 6.283));
      return out;
    },
  },
  /** The ground is gone. */
  heroFalls: {
    variants: 2,
    gain: 0.5,
    echo: 0.6,
    make: (r) => {
      const p = start(r, 262, 24);
      return call(r, {
        ...{ length: 1.05, pitch: (u) => p - u * 96, from: A, to: O },
        ...{ voiced: 0.82, peak: 0.12, sharp: 1.5, rough: 0.03 },
      });
    },
  },
  heroSighs: {
    variants: 3,
    gain: 0.32,
    echo: 0.14,
    make: (r) => {
      const p = start(r, 146, 12);
      return call(r, {
        ...{ length: 0.72 + r() * 0.12, pitch: (u) => p - u * 36, from: A, to: UH },
        ...{ voiced: 0.3, peak: 0.2, sharp: 1.3 },
      });
    },
  },
  heroDies: {
    variants: 2,
    gain: 0.52,
    echo: 0.45,
    make: (r) => {
      const p = start(r, 206, 14);
      const out = silence(1.7);
      const cry = call(r, {
        ...{ length: 0.6, pitch: (u) => p - u * 88, from: A, to: UH, voiced: 0.8, peak: 0.1, rough: 0.05 },
      });
      mix(out, cry, 1);
      const rest = call(r, {
        ...{ length: 1, pitch: (u) => 112 - u * 30, from: UH, to: U, voiced: 0.22, peak: 0.16, sharp: 1.4 },
      });
      return mix(out, rest, 0.7, 0.62);
    },
  },
  /** Said with a closed mouth, before a thought. */
  heroHums: {
    variants: 7,
    gain: 0.3,
    echo: 0.1,
    make: (r) => {
      const p = start(r, 136, 14);
      const [up, twice] = [r() < 0.4, r() < 0.45];
      const hum = (length: number, by: number): Signal =>
        call(r, {
          ...{ length, pitch: (u) => p + u * by, from: M, to: M },
          ...{ voiced: 0.93, peak: 0.32, sharp: 0.9, rough: 0.008, shut: 900 },
        });
      const out = silence(0.62);
      mix(out, hum(twice ? 0.2 : 0.36, up ? 34 : -20), 1);
      return twice ? mix(out, hum(0.28, up ? 26 : -24), 0.85, 0.25) : out;
    },
  },
  /** Something was worth it. */
  heroChuckles: {
    variants: 2,
    gain: 0.3,
    echo: 0.12,
    make: (r) => {
      const p = start(r, 166, 14);
      const out = silence(0.55);
      for (let i = 0; i < 3; i++) {
        const ha = call(r, {
          ...{ length: 0.13, pitch: (u) => p - i * 13 - u * 20, from: A, to: UH },
          ...{ voiced: 0.5, peak: 0.22, sharp: 1.4 },
        });
        mix(out, ha, 0.9 - i * 0.2, i * 0.155);
      }
      return out;
    },
  },
} satisfies Record<string, SoundDef>;
export type HeroSound = keyof typeof HERO_SOUNDS;
