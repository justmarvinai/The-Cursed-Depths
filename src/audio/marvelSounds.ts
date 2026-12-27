import { drive, filter, mix, pluck, ring, type Signal, silence, swell, tone, whiteNoise } from './dsp.ts';
import { blaze, blend, bubbles, crackle, steam } from './fireParts.ts';
import { puffOfAir, rustle, squelch, tear } from './jungleParts.ts';
import { chime, click, creak, GLASS, rubble, type SoundDef, STEEL, thud, whoosh } from './parts.ts';
import { backwards, dirge, hollowBeat, maw, splinters, whispers } from './tombParts.ts';

type Random = () => number;

/** One note of a very small bird: up, down, or both. */
const peep = (length: number, from: number, to: number, bend = 0): Signal =>
  pluck(
    tone(length, (t) => {
      const u = t / length;
      return from + (to - from) * u + Math.sin(u * Math.PI) * bend;
    }),
    0.004,
    length * 0.7,
    length * 0.3,
  );

/** A trill: the same note again and again, very fast. */
function trill(r: Random, length: number, rate: number, pitch: number, wide: number): Signal {
  const out = silence(length);
  const gap = 1 / rate;
  for (let t = 0, i = 0; t < length - gap; t += gap * (0.92 + r() * 0.16), i++)
    mix(out, peep(gap * 0.8, pitch + (i % 2 ? wide : 0), pitch * 0.94, wide * 0.4), 0.7 + r() * 0.3, t);
  return out;
}

/** What only one stage has: firedamp and its bird, blood blossoms, thin ice, white-hot iron, black mirrors. */
export const MARVEL_SOUNDS = {
  /** All is well. */
  canarySings: {
    variants: 4,
    gain: 0.2,
    echo: 0.5,
    make: (r) => {
      const base = 3300 + r() * 500;
      const out = silence(1.5);
      let t = 0;
      for (let i = 0; i < 3; i++) {
        mix(out, peep(0.09 + r() * 0.05, base * (0.9 + r() * 0.3), base * (1 + r() * 0.35), 300), 0.8, t);
        t += 0.13 + r() * 0.07;
      }
      mix(out, trill(r, 0.45, 19, base * 1.15, 260), 0.6, t + 0.03);
      return mix(out, peep(0.16, base * 1.3, base * 0.86), 0.7, t + 0.55);
    },
  },
  /** The air is bad, and somebody walks into it. */
  canaryPanics: {
    variants: 4,
    gain: 0.32,
    echo: 0.4,
    make: (r) => {
      const out = silence(0.8);
      for (let i = 0; i < 6; i++)
        mix(out, peep(0.055, 5200 + r() * 700, 3700 + r() * 400), 0.85, i * 0.085 * (0.9 + r() * 0.2));
      // Wings against the bars
      for (let i = 0; i < 12; i++)
        mix(
          out,
          pluck(filter(whiteNoise(0.04, r), 'band', 1500 + r() * 900, 1.6), 0.002, 0.02),
          0.5,
          i * 0.052,
        );
      return mix(out, pluck(ring(0.3, 2300, STEEL, 0.2, r, 0.5), 0.001, 0.12), 0.18, 0.2);
    },
  },
  gasLit: {
    variants: 2,
    gain: 0.6,
    echo: 0.35,
    make: (r) =>
      blend(
        1.15,
        [
          swell(
            filter(whiteNoise(1.1, r), 'band', (t) => 500 + t * t * 5200, 1.2),
            0.94,
            1.5,
          ),
          1,
        ],
        [crackle(r, 1, 34, 1500, 6500), 0.6],
        [
          swell(
            tone(1.1, (t) => 70 + t * 130, 'saw'),
            0.95,
            2.2,
          ),
          0.22,
        ],
        [click(r, 3000, 0.03), 0.8],
      ),
  },
  gasBlows: {
    variants: 2,
    gain: 1,
    echo: 0.7,
    make: (r) =>
      drive(
        blend(
          2.6,
          [click(r, 600, 0.07), 1.3],
          [thud(1.5, 170, 30, 1.1), 2.1],
          [
            pluck(
              filter(whiteNoise(2.2, r), 'low', (t) => 150 + 6200 * Math.exp(-t * 6), 0.8),
              0.002,
              1.5,
            ),
            1.8,
          ],
          [blaze(r, 1.5, (u) => 900 - u * 620), 0.9, 0.05],
          [rubble(r, 2.2, 90, 300, 3200), 0.8, 0.25],
        ),
        2.3,
      ),
  },
  budDrinks: {
    variants: 2,
    gain: 0.5,
    echo: 0.3,
    make: (r) =>
      blend(
        0.9,
        [squelch(r, 0.7, 240, 620), 0.9],
        [thud(0.3, 88, 52, 0.2), 1.1, 0.06],
        [thud(0.3, 82, 48, 0.2), 0.9, 0.32],
        [thud(0.3, 78, 46, 0.2), 0.7, 0.56],
      ),
  },
  budRefuses: {
    variants: 1,
    gain: 0.4,
    echo: 0.2,
    make: (r) => blend(0.6, [hollowBeat(0.5, 58), 1], [rustle(r, 0.4, 12, 700, 2400), 0.3]),
  },
  budOpens: {
    variants: 2,
    gain: 0.6,
    echo: 0.5,
    make: (r) =>
      blend(
        1.7,
        [tear(r, 0.35, 260, 900), 0.7],
        [puffOfAir(r, 0.8, 3200, 420), 0.7, 0.14],
        [chime(r, [294, 370, 440], 0.07, 1.2), 0.4, 0.12],
        [thud(0.4, 130, 60, 0.25), 0.8, 0.12],
      ),
  },
  /** One thorn */
  budShoots: {
    variants: 5,
    gain: 0.3,
    echo: 0.15,
    make: (r) =>
      blend(
        0.22,
        [whoosh(r, 0.14, 1400, 6200, 0.2, 0.3), 1],
        [
          pluck(
            tone(0.06, (t) => 520 - t * 4200),
            0.001,
            0.04,
          ),
          0.7,
        ],
        [click(r, 2800, 0.012), 0.5, 0.12],
      ),
  },
  budSleeps: {
    variants: 1,
    gain: 0.6,
    echo: 0.8,
    make: (r) =>
      blend(
        3,
        [dirge(r, 2.2, (t) => 233 - t * 26, 'o', 0.8), 0.5],
        [
          swell(
            filter(whiteNoise(2, r), 'band', (t) => 1900 - t * 780, 1),
            0.2,
            1.6,
          ),
          0.55,
        ],
        [chime(r, [659, 587, 494, 440], 0.24, 1.3, GLASS), 0.32],
      ),
  },
  budWilts: {
    variants: 1,
    gain: 0.32,
    echo: 0.3,
    make: (r) => blend(0.9, [rustle(r, 0.8, 16, 500, 2600), 0.8], [squelch(r, 0.4, 420, 160), 0.4]),
  },
  iceTears: {
    variants: 3,
    gain: 0.75,
    echo: 0.6,
    make: (r) => {
      const out = silence(1.1);
      // Ice sings before it gives way: a whip that runs away under the feet.
      for (const at of [0, 0.2, 0.36, 0.48, 0.58, 0.66])
        mix(
          out,
          pluck(
            tone(0.3, (t) => 240 + (1900 + r() * 900) * Math.exp(-t * 34)),
            0.0006,
            0.12,
          ),
          0.8,
          at,
        );
      mix(out, splinters(r, 0.9, 16, 1600, 5200), 0.5);
      return mix(out, creak(r, 0.8, 420, 1500), 0.7, 0.05);
    },
  },
  iceGives: {
    variants: 2,
    gain: 0.85,
    echo: 0.5,
    make: (r) =>
      blend(
        1.9,
        [thud(0.7, 140, 44, 0.45), 1.6],
        [splinters(r, 0.8, 30, 1100, 4600), 0.8],
        [
          pluck(
            filter(whiteNoise(1.3, r), 'band', (t) => 420 + 2400 * Math.exp(-t * 5), 0.8),
            0.01,
            0.7,
          ),
          1.2,
          0.05,
        ],
        [bubbles(r, 1.4, 26, 160, 620), 0.7, 0.3],
      ),
  },
  iceCloses: {
    variants: 1,
    gain: 0.3,
    echo: 0.4,
    make: (r) => blend(2.4, [creak(r, 2.2, 900, 2600), 0.6], [splinters(r, 2, 12, 2600, 6200), 0.3]),
  },
  basinDips: {
    variants: 2,
    gain: 0.75,
    echo: 0.4,
    make: (r) =>
      blend(
        2.2,
        [steam(r, 1.4, 5200, 1500), 0.8],
        [pluck(ring(1.8, 262, STEEL, 1.6, r, 0.6), 0.003, 1.4), 0.6, 0.06],
        [bubbles(r, 0.8, 16, 120, 420), 0.7],
        [blaze(r, 1.2, (u) => 700 + u * 900), 0.6, 0.2],
      ),
  },
  /** The blade is only steel again. */
  basinCools: {
    variants: 1,
    gain: 0.34,
    echo: 0.3,
    make: (r) => {
      const out = steam(r, 0.8, 2600, 700);
      for (let i = 0; i < 5; i++)
        mix(out, pluck(ring(0.2, 1500 - i * 130, STEEL, 0.12, r, 0.5), 0.0006, 0.07), 0.5, 0.1 + i * 0.12);
      return out;
    },
  },
  /** Somebody behind the glass has seen that somebody is there. */
  mirrorCalls: {
    variants: 3,
    gain: 0.24,
    echo: 0.9,
    make: (r) => blend(2.2, [backwards(whispers(r, 1.6, 6, 0.8)), 1], [hollowBeat(1.2, 52), 0.3, 0.3]),
  },
  mirrorEnters: {
    variants: 1,
    gain: 0.75,
    echo: 0.9,
    make: (r) =>
      blend(
        2.8,
        [maw(r, 0.7, 160, 1500), 0.8],
        [backwards(pluck(ring(0.8, 520, GLASS, 0.9, r, 0.4), 0.002, 0.8)), 0.8],
        [hollowBeat(1.4, 46), 1.2, 0.66],
        [dirge(r, 1.9, (t) => 147 + t * 5, 'a', 0.6), 0.5, 0.7],
      ),
  },
  mirrorLeaves: {
    variants: 1,
    gain: 0.7,
    echo: 0.6,
    make: (r) =>
      blend(
        1.6,
        [splinters(r, 0.7, 26, 1300, 5200), 0.8],
        [pluck(ring(1.2, 520, GLASS, 1, r, 0.5), 0.001, 0.9), 0.7],
        [thud(0.5, 150, 56, 0.35), 1.1],
        [whoosh(r, 0.5, 300, 2600, 0.2, 0.8), 0.7],
      ),
  },
  /** A soul lets go. Each one is a little higher than the one before. */
  mirrorSoul: {
    variants: 2,
    gain: 0.5,
    echo: 0.9,
    make: (r) =>
      blend(
        1.9,
        [
          swell(
            tone(1.3, (t) => 440 * (1 + 0.012 * Math.sin(t * 34)) + t * 24),
            0.2,
            1.6,
          ),
          0.5,
        ],
        [pluck(ring(1.6, 880, GLASS, 1.2, r, 0.3), 0.004, 1), 0.45],
        [
          swell(
            filter(whiteNoise(1, r), 'band', (t) => 1500 + t * 1800, 3),
            0.2,
            2,
          ),
          0.35,
        ],
      ),
  },
  mirrorWhole: {
    variants: 1,
    gain: 0.7,
    echo: 1,
    make: (r) =>
      blend(
        4,
        [chime(r, [440, 554, 659, 880], 0.13, 2.4, GLASS), 0.6],
        [dirge(r, 3, () => 220, 'a', 0.35), 0.4],
        [dirge(r, 3, () => 330, 'o', 0.35), 0.32, 0.12],
      ),
  },
} satisfies Record<string, SoundDef>;
