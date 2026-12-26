import { drive, filter, mix, pluck, ring, type Signal, silence, swell, tone, whiteNoise } from './dsp.ts';
import { blend, bubbles } from './fireParts.ts';
import {
  BELL,
  chime,
  click,
  creak,
  jingle,
  knock,
  rubble,
  type SoundDef,
  STEEL,
  thud,
  whoosh,
} from './parts.ts';

type Random = () => number;

/** A heavy slab on stone. Its voice is low, with grit in it. */
const grind = (r: Random, length: number, low: number, high: number): Signal => {
  const out = filter(whiteNoise(length, r), 'low', (t) => low + Math.sin(t * 9) * low * 0.2, 1.3);
  const grit = filter(whiteNoise(length, r), 'band', high, 1.1);
  for (let i = 0; i < grit.length; i++)
    grit[i] *= 0.4 + 0.6 * Math.abs(Math.sin(i / 1300 + Math.sin(i / 470)));
  mix(out, grit, 0.4);
  return swell(out, 0.3, 1.2);
};
/** Iron teeth that catch, one after the other. */
const ratchet = (r: Random, count: number, gap: number, f: number): Signal => {
  const out = silence(count * gap + 0.15);
  for (let i = 0; i < count; i++)
    mix(out, ring(0.07, f * (0.95 + r() * 0.1), STEEL, 0.045, r, 0.62), 0.8, i * gap);
  return out;
};
/** Water that is hit by a body. */
const slap = (r: Random, length: number, f: number): Signal =>
  mix(
    pluck(
      filter(whiteNoise(length, r), 'band', (t) => f * (1.4 - Math.min(1, t * 2.4) * 0.9), 0.7),
      0.012,
      length * 0.5,
    ),
    thud(0.3, 130, 52, 0.18),
    0.8,
  );
/** Air under pressure. */
const steam = (r: Random, length: number): Signal =>
  swell(filter(whiteNoise(length, r), 'high', 2400, 0.8), 0.12, 1.5);

/** Levers, plates, valves, riddles, water and everything that crushes, cuts or shoots. */
export const WORK_SOUNDS = {
  leverPull: {
    variants: 2,
    gain: 0.75,
    echo: 0.4,
    make: (r) =>
      blend(
        0.9,
        [ratchet(r, 5, 0.055, 1150), 0.6],
        [thud(0.3, 170, 62, 0.2), 1.2, 0.3],
        [ring(0.55, 390, STEEL, 0.35, r, 0.7), 0.6, 0.3],
      ),
  },
  /** A lever that goes back by itself. */
  leverTick: { variants: 3, gain: 0.35, echo: 0.2, make: (r) => ratchet(r, 1, 0.05, 1900) },
  plateDown: {
    variants: 3,
    gain: 0.7,
    echo: 0.35,
    make: (r) =>
      blend(
        0.6,
        [grind(r, 0.28, 260, 1100), 0.7],
        [thud(0.25, 150, 58, 0.18), 1.2, 0.12],
        [click(r, 1700, 0.02), 0.5, 0.14],
      ),
  },
  plateUp: {
    variants: 2,
    gain: 0.4,
    echo: 0.3,
    make: (r) => blend(0.4, [grind(r, 0.24, 320, 1500), 0.8], [knock(r, 260, 0.08), 0.6, 0.2]),
  },
  /** An old wheel that has not been turned for years. */
  valveTurn: {
    variants: 3,
    gain: 0.6,
    echo: 0.4,
    make: (r) =>
      blend(
        0.7,
        [creak(r, 0.5, 340 + r() * 60, 620), 0.8],
        [ring(0.5, 720 + r() * 90, STEEL, 0.3, r, 0.7), 0.26],
      ),
  },
  valveOpen: {
    variants: 1,
    gain: 0.75,
    echo: 0.5,
    make: (r) =>
      blend(
        2.6,
        [ring(1.2, 210, STEEL, 0.8, r, 0.7), 0.7],
        [thud(0.5, 140, 44, 0.35), 1.2],
        [steam(r, 1.5), 0.42, 0.1],
        [bubbles(r, 2, 30, 160, 620), 0.55, 0.5],
      ),
  },
  /** Somebody pulls at the works. */
  boxTwist: {
    variants: 3,
    gain: 0.55,
    echo: 0.3,
    make: (r) => blend(0.45, [ratchet(r, 3, 0.07, 1300 + r() * 300), 0.8], [creak(r, 0.3, 500, 900), 0.4]),
  },
  boxDies: {
    variants: 2,
    gain: 0.75,
    echo: 0.4,
    make: (r) => {
      const out = silence(1.7);
      mix(out, drive(ring(0.5, 480, STEEL, 0.3, r, 0.8), 1.6), 0.8);
      mix(out, thud(0.3, 160, 60, 0.2), 1);
      // Wheels fall out and roll until they lie still.
      for (const [i, at] of [0.34, 0.52, 0.66, 0.78, 0.87, 0.94].entries())
        mix(out, ring(0.25, 880 + i * 60 + r() * 80, STEEL, 0.14, r, 0.6), 0.6 - i * 0.08, at);
      mix(
        out,
        swell(
          tone(0.9, (t) => 190 - t * 130),
          0.05,
          1.4,
        ),
        0.3,
        0.1,
      );
      return out;
    },
  },
  digStones: {
    variants: 4,
    gain: 0.6,
    echo: 0.3,
    make: (r) => blend(0.7, [rubble(r, 0.6, 26, 400, 2600), 1], [thud(0.18, 190, 80, 0.1), 0.7]),
  },
  freed: {
    variants: 1,
    gain: 0.75,
    echo: 0.6,
    make: (r) =>
      blend(
        2.6,
        [rubble(r, 1, 46, 300, 2800), 0.9],
        [thud(0.5, 130, 44, 0.35), 0.9],
        [chime(r, [330, 415, 494, 659], 0.13, 1.3), 0.6, 0.35],
      ),
  },
  brazierLit: {
    variants: 2,
    gain: 0.65,
    echo: 0.4,
    make: (r) =>
      blend(
        1.4,
        [whoosh(r, 0.6, 180, 900, 0.3, 0.7), 1.1],
        [swell(filter(whiteNoise(1.2, r), 'low', 420, 0.8), 0.2, 1.6), 0.8],
        [rubble(r, 1.1, 20, 1800, 5200), 0.35, 0.15],
      ),
  },
  brazierOut: {
    variants: 1,
    gain: 0.5,
    echo: 0.4,
    make: (r) => blend(1.1, [steam(r, 1), 0.7], [whoosh(r, 0.5, 700, 160, 0.2, 0.8), 0.6]),
  },
  signStep: {
    variants: 2,
    gain: 0.55,
    echo: 0.6,
    make: (r) => blend(1.2, [chime(r, [523], 0, 1), 0.7], [thud(0.14, 150, 70, 0.08), 0.8]),
  },
  relicTaken: {
    variants: 1,
    gain: 0.65,
    echo: 0.7,
    make: (r) => blend(2.2, [chime(r, [440, 554, 659, 880], 0.07, 1.3), 0.8], [jingle(r, 0.9, 8), 0.3, 0.1]),
  },
  altarTakes: {
    variants: 1,
    gain: 0.65,
    echo: 0.6,
    make: (r) =>
      blend(
        1.8,
        [knock(r, 180, 0.2), 0.9],
        [chime(r, [330, 494], 0.12, 1.2), 0.7, 0.1],
        [grind(r, 0.4, 200, 900), 0.3],
      ),
  },
  altarWakes: {
    variants: 1,
    gain: 0.85,
    echo: 0.8,
    make: (r) =>
      blend(
        4.2,
        [thud(1, 110, 34, 0.8), 1.2],
        [chime(r, [220, 330, 440, 554, 659, 880], 0.14, 2.4), 0.8, 0.2],
        [
          swell(
            filter(whiteNoise(2.6, r), 'band', (t) => 300 + t * 1300, 1),
            0.5,
            2,
          ),
          0.35,
        ],
      ),
  },
  blockMoves: {
    variants: 3,
    gain: 0.8,
    echo: 0.35,
    make: (r) => blend(0.7, [grind(r, 0.55, 190, 760), 1.3], [thud(0.2, 100, 46, 0.14), 0.7]),
  },
  blockSlides: {
    variants: 2,
    gain: 0.7,
    echo: 0.45,
    make: (r) =>
      blend(
        1,
        [
          swell(
            filter(whiteNoise(0.9, r), 'band', (t) => 2600 - t * 900, 0.8),
            0.2,
            1.3,
          ),
          0.7,
        ],
        [grind(r, 0.8, 300, 1700), 0.5],
      ),
  },
  blockStops: {
    variants: 3,
    gain: 0.75,
    echo: 0.4,
    make: (r) => blend(0.6, [thud(0.4, 120, 40, 0.28), 1.4], [rubble(r, 0.4, 9, 700, 2600), 0.5]),
  },
  blockStuck: {
    variants: 2,
    gain: 0.45,
    echo: 0.3,
    make: (r) => blend(0.35, [knock(r, 150, 0.14), 1], [click(r, 1500, 0.02), 0.4]),
  },
  bridgeComes: {
    variants: 1,
    gain: 0.8,
    echo: 0.5,
    make: (r) => {
      const out = silence(1.9);
      mix(out, creak(r, 1.3, 180, 300), 0.6);
      // Plank after plank finds its place.
      for (let i = 0; i < 9; i++) mix(out, knock(r, 170 + i * 14 + r() * 20, 0.14), 0.9, 0.12 + i * 0.13);
      mix(out, thud(0.5, 120, 42, 0.35), 1.1, 1.3);
      return out;
    },
  },
  slabShakes: {
    variants: 3,
    gain: 0.7,
    echo: 0.3,
    make: (r) => blend(0.7, [rubble(r, 0.65, 30, 900, 3600), 1], [grind(r, 0.5, 240, 1300), 0.5]),
  },
  slabFalls: {
    variants: 2,
    gain: 0.75,
    echo: 0.8,
    make: (r) => {
      const out = silence(2.6);
      mix(out, grind(r, 0.4, 260, 1000), 0.9);
      mix(out, whoosh(r, 0.9, 900, 120, 0.2, 0.8), 0.6, 0.1);
      // A long time later it arrives.
      mix(out, thud(0.7, 90, 34, 0.5), 0.9, 1.45);
      mix(out, rubble(r, 0.8, 16, 300, 1500), 0.4, 1.5);
      return out;
    },
  },
  hatchWarns: {
    variants: 2,
    gain: 0.8,
    echo: 0.3,
    make: (r) => blend(0.5, [creak(r, 0.42, 420, 900), 1], [ratchet(r, 4, 0.08, 900), 0.45]),
  },
  hatchOpens: {
    variants: 2,
    gain: 0.7,
    echo: 0.55,
    make: (r) =>
      blend(
        0.9,
        [thud(0.3, 180, 60, 0.2), 1.1],
        [knock(r, 130, 0.2), 0.9, 0.05],
        [creak(r, 0.4, 300, 190), 0.4, 0.12],
      ),
  },
  padThrows: {
    variants: 3,
    gain: 0.75,
    echo: 0.35,
    make: (r) =>
      blend(
        0.8,
        [
          pluck(
            tone(0.5, (t) => 90 + t * 620),
            0.004,
            0.3,
          ),
          0.7,
        ],
        [whoosh(r, 0.5, 260, 1900, 0.35, 0.8), 0.9],
        [ring(0.4, 310, STEEL, 0.2, r, 0.7), 0.35],
      ),
  },
  leapOff: {
    variants: 3,
    gain: 0.45,
    echo: 0.2,
    make: (r) => blend(0.4, [whoosh(r, 0.32, 380, 1500, 0.4, 0.8), 1], [thud(0.08, 140, 80, 0.05), 0.6]),
  },
  landing: {
    variants: 4,
    gain: 0.55,
    echo: 0.3,
    make: (r) =>
      blend(
        0.4,
        [thud(0.2, 130, 52, 0.12), 1.2],
        [rubble(r, 0.3, 10, 500, 2200), 0.6],
        [click(r, 900, 0.02), 0.4],
      ),
  },
  splashIn: {
    variants: 3,
    gain: 0.7,
    echo: 0.4,
    make: (r) =>
      blend(
        1.3,
        [slap(r, 0.8, 1500), 1.1],
        [bubbles(r, 0.9, 16, 240, 900), 0.5, 0.15],
        [rubble(r, 0.9, 18, 1800, 5200), 0.2, 0.2],
      ),
  },
  splashOut: {
    variants: 2,
    gain: 0.5,
    echo: 0.35,
    make: (r) => blend(1.1, [slap(r, 0.4, 2100), 0.8], [rubble(r, 1, 26, 1900, 5600), 0.4, 0.1]),
  },
  underWater: {
    variants: 1,
    gain: 0.6,
    echo: 0.3,
    make: (r) =>
      blend(
        1.6,
        [slap(r, 0.6, 700), 0.8],
        [bubbles(r, 1.4, 30, 130, 520), 0.9, 0.1],
        [
          swell(
            tone(1.2, (t) => 120 - t * 50),
            0.2,
            1.5,
          ),
          0.35,
        ],
      ),
  },
  gasps: {
    variants: 2,
    gain: 0.6,
    echo: 0.3,
    make: (r) =>
      blend(
        0.9,
        [slap(r, 0.35, 1900), 0.7],
        [
          swell(
            filter(whiteNoise(0.6, r), 'band', (t) => 900 + t * 1500, 1.8),
            0.35,
            1.8,
          ),
          0.9,
          0.08,
        ],
      ),
  },
  waterLeaves: {
    variants: 1,
    gain: 0.75,
    echo: 0.6,
    make: (r) =>
      blend(
        5,
        [
          swell(
            filter(whiteNoise(4.8, r), 'low', (t) => 900 - t * 130, 0.8),
            0.25,
            1.1,
          ),
          1,
        ],
        [bubbles(r, 4.6, 80, 110, 520), 0.9, 0.2],
        [thud(1.2, 70, 30, 1), 1],
      ),
  },
  dartWarns: {
    variants: 2,
    gain: 0.75,
    echo: 0.25,
    make: (r) => blend(0.45, [ratchet(r, 4, 0.085, 1500), 0.9], [creak(r, 0.35, 700, 1300), 0.35]),
  },
  dartShoots: {
    variants: 3,
    gain: 0.7,
    echo: 0.25,
    make: (r) =>
      blend(
        0.45,
        [whoosh(r, 0.24, 1400, 5200, 0.2, 0.5), 1.1],
        [knock(r, 420, 0.07), 0.9],
        [click(r, 3200, 0.02), 0.5],
      ),
  },
  crusherWarns: {
    variants: 2,
    gain: 0.85,
    echo: 0.35,
    make: (r) => blend(0.7, [grind(r, 0.6, 210, 820), 1.1], [ratchet(r, 6, 0.09, 700), 0.5]),
  },
  crusherHits: {
    variants: 3,
    gain: 0.95,
    echo: 0.5,
    make: (r) =>
      blend(
        1.1,
        [thud(0.7, 110, 32, 0.5), 1.8],
        [ring(0.6, 240, STEEL, 0.3, r, 0.75), 0.4],
        [rubble(r, 0.8, 24, 400, 2600), 0.6, 0.04],
      ),
  },
  /** An axe as wide as a door, once a second. */
  axeSwings: {
    variants: 4,
    gain: 0.6,
    echo: 0.3,
    make: (r) => blend(0.6, [whoosh(r, 0.52, 140, 1500, 0.5, 1.3), 1.2], [creak(r, 0.3, 260, 340), 0.22]),
  },
  boulderWarns: {
    variants: 1,
    gain: 1,
    echo: 0.5,
    make: (r) =>
      blend(
        1.4,
        [thud(0.7, 95, 32, 0.6), 1.6],
        [rubble(r, 1.2, 50, 300, 2000), 0.8],
        [grind(r, 1.2, 130, 480), 0.7],
      ),
  },
  boulderRolls: {
    variants: 2,
    gain: 0.9,
    echo: 0.4,
    make: (r) => {
      const out = filter(whiteNoise(3.2, r), 'low', 190, 1.4);
      for (let i = 0; i < out.length; i++) {
        const t = i / 44100;
        out[i] *= Math.min(1, t / 0.4) * Math.max(0, 1 - Math.max(0, t - 2.2)) * 1.5;
      }
      for (let i = 0; i < 15; i++) mix(out, thud(0.2, 100, 42, 0.13), 0.9, 0.2 + i * 0.19 + r() * 0.05);
      return mix(out, rubble(r, 3, 60, 400, 2200), 0.5);
    },
  },
  hornBlows: {
    variants: 1,
    gain: 0.95,
    echo: 0.8,
    make: (r) => {
      const out = silence(4);
      const call = (length: number, f: number, at: number): void => {
        const body = silence(length);
        for (const [n, k] of [1, 0.75, 0.6, 0.42, 0.3, 0.2, 0.12].entries())
          mix(
            body,
            tone(length, (t) => f * (n + 1) * (Math.min(1, 0.9 + t * 0.7) + Math.sin(t * 34) * 0.003)),
            k * 0.35,
          );
        mix(out, swell(drive(body, 1.5), 0.35, 1.1), 0.9, at);
      };
      call(1.1, 98, 0);
      call(2.4, 131, 1.05);
      return mix(out, swell(filter(whiteNoise(3.4, r), 'band', 420, 1.6), 0.5, 1.4), 0.12);
    },
  },
  /** One bell for all riddles. Its pitch comes with each tone. */
  riddleBell: {
    variants: 1,
    gain: 0.7,
    echo: 0.6,
    make: (r) =>
      blend(2.6, [pluck(ring(2.4, 262, BELL, 1.8, r, 0.45), 0.002, 1.7), 1], [click(r, 2400, 0.02), 0.4]),
  },
  answerRight: { variants: 1, gain: 0.5, echo: 0.5, make: (r) => chime(r, [659, 880], 0.08, 0.8) },
  answerWrong: {
    variants: 1,
    gain: 0.7,
    echo: 0.5,
    make: (r) => blend(1.2, [chime(r, [156, 147], 0.09, 0.9), 0.9], [thud(0.4, 90, 40, 0.3), 1]),
  },
  answerWhole: {
    variants: 1,
    gain: 0.75,
    echo: 0.7,
    make: (r) =>
      blend(2.6, [chime(r, [392, 494, 587, 784, 988], 0.1, 1.6), 0.8], [thud(0.5, 120, 44, 0.35), 0.6]),
  },
} satisfies Record<string, SoundDef>;
