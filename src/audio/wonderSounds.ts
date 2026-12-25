import { filter, mix, pluck, ring, type Signal, silence, swell, tone, whiteNoise } from './dsp.ts';
import { blend, bubbles } from './fireParts.ts';
import { chitter } from './jungleParts.ts';
import { chime, click, GLASS, jingle, type SoundDef, STEEL, thud, whoosh } from './parts.ts';
import { backwards } from './tombParts.ts';

type Random = () => number;

/** One crystal that sings: a long clear tone, and glass where it was touched. */
const crystal = (r: Random, f: number, ratios: readonly number[], tail: number, dark = 0.4): Signal =>
  blend(
    tail + 0.5,
    [pluck(ring(tail + 0.4, f, ratios, tail, r, dark), 0.002, tail), 1],
    [
      pluck(
        tone(tail + 0.3, (t) => f * (1 + Math.sin(t * 31) * 0.0024)),
        0.03,
        tail * 0.8,
      ),
      0.5,
    ],
    [click(r, 5200, 0.012), 0.3],
  );

/** A very small throat. */
const squeak = (r: Random, length: number, from: number, to: number): Signal =>
  mix(
    pluck(
      tone(length, (t) => from + (to - from) * Math.sin((t / length) * 2.4) + Math.sin(t * 190) * 70),
      0.006,
      length * 0.7,
    ),
    pluck(filter(whiteNoise(length, r), 'band', from * 1.6, 6), 0.004, length * 0.5),
    0.35,
  );
/** Quick feet on stone. */
const patter = (r: Random, length: number, steps: number, f: number): Signal => {
  const out = silence(length);
  for (let i = 0; i < steps; i++)
    mix(
      out,
      pluck(filter(whiteNoise(0.03, r), 'band', f * (0.8 + r() * 0.5), 2.5), 0.0005, 0.014),
      0.8 * (1 - i / steps) + 0.2,
      (i / steps) * (length - 0.05) * (0.94 + r() * 0.1),
    );
  return out;
};

/** Altars, wells, gongs, crystals that sing, and small animals. */
export const WONDER_SOUNDS = {
  /** The gift leaves the bowl and goes over to whoever has asked for it. */
  shrineGives: {
    variants: 1,
    gain: 0.6,
    echo: 0.7,
    make: (r) =>
      blend(
        3,
        [chime(r, [392, 494, 587, 784], 0.11, 1.5), 0.9],
        [backwards(pluck(ring(1, 784, GLASS, 0.9, r, 0.4), 0.01, 0.9)), 0.3],
        [
          swell(
            filter(whiteNoise(1.6, r), 'band', (t) => 700 + t * 1900, 1.4),
            0.3,
            2,
          ),
          0.26,
        ],
      ),
  },
  /** Its light goes out. */
  blessingEnds: {
    variants: 1,
    gain: 0.34,
    echo: 0.5,
    make: (r) =>
      blend(
        1.6,
        [chime(r, [587, 440], 0.16, 0.8), 0.8],
        [
          swell(
            filter(whiteNoise(0.9, r), 'band', (t) => 1500 - t * 1100, 1.2),
            0.1,
            2,
          ),
          0.25,
        ],
      ),
  },
  /** A blade on something that is harder than any shield. */
  stoneHolds: {
    variants: 3,
    gain: 0.62,
    echo: 0.4,
    make: (r) =>
      blend(
        1.1,
        [thud(0.3, 190, 70, 0.16), 1],
        [pluck(ring(0.9, 620, STEEL, 0.6, r, 0.45), 0, 0.5), 0.6],
        [click(r, 1500, 0.05), 0.6],
      ),
  },
  /** It falls, hits the wall once, and then there is water. */
  coinFalls: {
    variants: 2,
    gain: 0.5,
    echo: 0.7,
    make: (r) =>
      blend(
        2.1,
        [pluck(ring(0.5, 3300, STEEL, 0.4, r, 0.5), 0, 0.3), 0.5],
        [pluck(ring(0.5, 2900, STEEL, 0.4, r, 0.5), 0, 0.24), 0.34, 0.52],
        [
          pluck(
            tone(0.2, (t) => 420 + t * 3400),
            0.004,
            0.09,
          ),
          0.8,
          1.1,
        ],
        [bubbles(r, 0.8, 7, 420, 1300), 0.4, 1.16],
      ),
  },
  /** Something down there was pleased. */
  wellGives: {
    variants: 1,
    gain: 0.56,
    echo: 0.75,
    make: (r) =>
      blend(
        2.8,
        [bubbles(r, 1.2, 16, 380, 1500), 0.7],
        [chime(r, [523, 659, 784, 1047], 0.08, 1.2), 0.75, 0.15],
        [jingle(r, 1, 9), 0.25, 0.3],
      ),
  },
  /** Something down there was woken. */
  wellWakes: {
    variants: 1,
    gain: 0.66,
    echo: 0.7,
    make: (r) =>
      blend(
        2.6,
        [bubbles(r, 1.5, 22, 120, 460), 1],
        [
          swell(
            tone(1.9, (t) => 74 - t * 14, 'saw'),
            0.35,
            1.8,
          ),
          0.3,
        ],
        [swell(filter(whiteNoise(1.8, r), 'band', 330, 1.4), 0.4, 2), 0.5],
      ),
  },
  /** The whole cave stands still. */
  gongLoud: {
    variants: 2,
    gain: 0.85,
    echo: 0.8,
    make: (r) => {
      const wash = silence(4.4);
      for (const [f, tail, k] of [
        [98, 3.6, 1],
        [147, 3, 0.7],
        [233, 2.4, 0.55],
        [331, 2, 0.45],
        [467, 1.6, 0.34],
        [690, 1.2, 0.26],
      ])
        mix(
          wash,
          pluck(
            tone(4.2, (t) => f * (1 + 0.012 * Math.exp(-t * 3) + Math.sin(t * (5 + f / 90)) * 0.0016)),
            0.02,
            tail,
          ),
          k * 0.5,
        );
      return blend(
        4.4,
        [wash, 1],
        // The metal blooms a moment after the blow.
        [
          swell(
            filter(whiteNoise(2.6, r), 'band', (t) => 2600 - t * 700, 1.1),
            0.1,
            2.4,
          ),
          0.34,
        ],
        [pluck(ring(3, 311, [1, 1.47, 2.09, 2.56, 3.39, 4.08], 2, r, 0.7), 0.03, 1.8), 0.5],
        [thud(0.4, 160, 58, 0.22), 1],
      );
    },
  },
  gongDull: {
    variants: 3,
    gain: 0.4,
    echo: 0.4,
    make: (r) =>
      blend(
        1,
        [pluck(ring(0.9, 196, [1, 1.47, 2.09, 2.56], 0.4, r, 0.5), 0.002, 0.35), 0.8],
        [thud(0.2, 150, 70, 0.1), 0.7],
      ),
  },
  crystalCurse: {
    variants: 3,
    gain: 0.4,
    echo: 0.75,
    make: (r) => mix(crystal(r, 330, [1, 2.01, 2.99, 5.4], 1.8), crystal(r, 331.5, [1, 1.5], 1.6), 0.35),
  },
  crystalIce: {
    variants: 3,
    gain: 0.36,
    echo: 0.8,
    make: (r) => crystal(r, 660, GLASS, 1.7, 0.5),
  },
  crystalEmber: {
    variants: 3,
    gain: 0.42,
    echo: 0.6,
    make: (r) => mix(crystal(r, 262, [1, 2.76, 5.4], 1.2, 0.35), click(r, 900, 0.06), 0.3),
  },
  crystalShard: {
    variants: 3,
    gain: 0.38,
    echo: 0.85,
    make: (r) =>
      mix(crystal(r, 277, [1, 1.5, 2.67, 4.1], 2.2, 0.45), backwards(crystal(r, 554, [1], 0.7)), 0.3),
  },
  /** A bell of leaves: softer than the others. */
  crystalBloom: {
    variants: 3,
    gain: 0.42,
    echo: 0.65,
    make: (r) =>
      blend(
        1.9,
        [
          pluck(
            tone(1.6, (t) => 392 * (1 + Math.sin(t * 26) * 0.004)),
            0.02,
            1,
          ),
          0.9,
        ],
        [pluck(tone(1.2, 784), 0.01, 0.5), 0.35],
        [pluck(filter(whiteNoise(0.3, r), 'band', 2600, 1.6), 0.02, 0.16), 0.3],
      ),
  },
  mouseFlees: {
    variants: 5,
    gain: 0.2,
    echo: 0.3,
    make: (r) =>
      blend(
        0.5,
        [squeak(r, 0.09, 3300 + r() * 700, 4600), 0.9],
        [squeak(r, 0.07, 3800, 4900), 0.6, 0.1 + r() * 0.05],
        [patter(r, 0.42, 11, 3200), 0.35, 0.06],
      ),
  },
  hareFlees: {
    variants: 4,
    gain: 0.28,
    echo: 0.2,
    make: (r) => {
      const out = silence(0.8);
      for (let i = 0; i < 3; i++) {
        mix(out, thud(0.1, 130, 70, 0.05), 0.8 - i * 0.18, i * 0.2);
        mix(
          out,
          pluck(filter(whiteNoise(0.12, r), 'band', 1700, 1), 0.01, 0.07),
          0.5 - i * 0.1,
          i * 0.2 + 0.02,
        );
      }
      return out;
    },
  },
  newtFlees: {
    variants: 4,
    gain: 0.24,
    echo: 0.25,
    make: (r) =>
      blend(
        0.6,
        [
          swell(
            filter(whiteNoise(0.4, r), 'band', (t) => 5200 - t * 4000, 1.6),
            0.2,
            2,
          ),
          0.6,
        ],
        [patter(r, 0.4, 9, 2100), 0.6, 0.05],
      ),
  },
  frogFlees: {
    variants: 4,
    gain: 0.3,
    echo: 0.35,
    make: (r) =>
      blend(
        0.6,
        [chitter(r, 0.2, 620 + r() * 160, (u) => 46 - u * 10, 5), 1],
        [pluck(filter(whiteNoise(0.1, r), 'band', 900, 1.4), 0.004, 0.06), 0.7, 0.24],
      ),
  },
  beetleFlees: {
    variants: 4,
    gain: 0.24,
    echo: 0.3,
    make: (r) => blend(0.6, [patter(r, 0.5, 20, 4200), 0.9], [whoosh(r, 0.3, 500, 1700, 0.3, 0.2), 0.2, 0.1]),
  },
} satisfies Record<string, SoundDef>;
