import { filter, mix, pluck, ring, type Signal, silence, swell, tone, whiteNoise } from './dsp.ts';
import { blend, bubbles, crackle, grind } from './fireParts.ts';
import { GLASS, rubble, type SoundDef, thud, voice, whoosh } from './parts.ts';

type Random = () => number;

/** Wind that finds every crack: a wide rush, and two voices in it that slide up and down. */
const howl = (r: Random, length: number, f: number): Signal => {
  const [a, b, c] = [r() * 6, r() * 6, 0.7 + r() * 0.5];
  const rush = filter(whiteNoise(length, r), 'band', (t) => f * (1.7 + Math.sin(t * c * 2 + a) * 0.6), 0.6);
  for (const [k, gain] of [
    [1, 0.95],
    [1.52, 0.5],
  ] as const)
    mix(
      rush,
      filter(whiteNoise(length, r), 'band', (t) => f * k * (1 + Math.sin(t * c * 2.6 + b * k) * 0.32), 16),
      gain * 3,
    );
  return swell(rush, 0.42, 1.1);
};

/** Something large and hot that moves over the ground. */
const crawl = (r: Random, length: number, low: number): Signal =>
  blend(
    length,
    [
      swell(
        filter(whiteNoise(length, r), 'low', (t) => low + Math.sin(t * 5 + r()) * low * 0.3, 1.4),
        0.4,
        1,
      ),
      1.6,
    ],
    [bubbles(r, length, Math.round(length * 9), 70, 260), 0.9],
    [crackle(r, length, Math.round(length * 22)), 0.5],
  );

/** Several people who breathe the same word, far away. */
const murmur = (r: Random, length: number, f: number, rises: number): Signal => {
  const out = silence(length);
  for (const [k, at] of [
    [1, 0],
    [1.189, 0.05],
    [1.498, 0.11],
  ])
    mix(
      out,
      swell(
        filter(
          tone(
            length - 0.12,
            (t) => f * k * (1 + (t / length) * rises + Math.sin(t * 31 + k * 9) * 0.012),
            'saw',
          ),
          'band',
          (t) => 620 + Math.sin(t * 4 + r() * 0.1) * 260,
          2.2,
        ),
        0.55,
        1.4,
      ),
      0.5,
      at,
    );
  mix(out, swell(filter(whiteNoise(length, r), 'band', 1700, 1.6), 0.6, 1.6), 0.35);
  return out;
};

/** The storm, the lava that climbs, and the one who repeats every step. */
export const MOOD_SOUNDS = {
  stormBreaks: {
    variants: 1,
    gain: 0.95,
    echo: 0.5,
    make: (r) =>
      blend(
        3.4,
        [howl(r, 3.4, 420), 1.2],
        [whoosh(r, 1.4, 240, 1500, 0.5, 0.7), 0.8],
        [thud(0.9, 90, 38, 0.6), 0.7, 0.35],
      ),
  },
  stormBlows: { variants: 4, gain: 0.6, echo: 0.35, make: (r) => howl(r, 3.6, 330 + r() * 170) },
  stormFades: { variants: 1, gain: 0.45, echo: 0.6, make: (r) => howl(r, 2.6, 260) },
  meltWakes: {
    variants: 1,
    gain: 1.15,
    echo: 0.5,
    make: (r) =>
      blend(
        3.2,
        [thud(1.4, 78, 30, 1.1), 1.8],
        [rubble(r, 1.6, 34, 180, 1600), 1.1, 0.05],
        [grind(r, 1.8, 90, 40), 1.2, 0.1],
        [crawl(r, 2.6, 130), 1.5, 0.5],
      ),
  },
  meltRoars: { variants: 3, gain: 0.85, echo: 0.35, make: (r) => crawl(r, 2.7, 110 + r() * 40) },
  meltTakes: {
    variants: 1,
    gain: 1.05,
    echo: 0.4,
    make: (r) =>
      blend(
        1.8,
        [whoosh(r, 0.6, 300, 2600, 0.3, 0.7), 1],
        [swell(filter(whiteNoise(1.7, r), 'high', 2100, 0.8), 0.08, 1.6), 0.9, 0.08],
        [crawl(r, 1.6, 150), 1.4, 0.05],
      ),
  },
  meltRests: {
    variants: 1,
    gain: 0.8,
    echo: 0.6,
    make: (r) =>
      blend(
        3,
        [crawl(r, 2.2, 80), 1.1],
        [swell(filter(whiteNoise(2.8, r), 'high', 1500, 0.7), 0.12, 1.3), 0.45, 0.2],
        [rubble(r, 1.6, 14, 300, 2200), 0.5, 0.9],
      ),
  },
  shadeRises: {
    variants: 1,
    gain: 0.8,
    echo: 0.9,
    make: (r) =>
      blend(
        1.9,
        [murmur(r, 1.8, 146, 0.5), 1.4],
        [ring(1.2, 1180, GLASS, 0.9, r, 0.4), 0.25, 0.7],
        [thud(0.5, 95, 50, 0.4), 0.7, 0.75],
      ),
  },
  shadeSteps: {
    variants: 4,
    gain: 0.3,
    echo: 0.8,
    make: (r) =>
      blend(
        0.4,
        [thud(0.16, 105 + r() * 20, 58, 0.1), 0.9],
        [pluck(filter(whiteNoise(0.35, r), 'band', 1500 + r() * 500, 1.8), 0.02, 0.22), 0.9],
      ),
  },
  shadeTouches: {
    variants: 1,
    gain: 0.95,
    echo: 0.7,
    make: (r) =>
      blend(
        1.2,
        [voice(r, 0.7, (t) => 330 * (1 - t * 0.75), 900, 1650, 0.004), 0.9],
        [murmur(r, 1.1, 220, -0.45), 1.1],
        [thud(0.4, 140, 44, 0.3), 1.1],
      ),
  },
  shadeFades: { variants: 1, gain: 0.5, echo: 0.9, make: (r) => murmur(r, 1.3, 165, -0.35) },
} as const satisfies Record<string, SoundDef>;
