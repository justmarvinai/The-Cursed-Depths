import { drive, filter, mix, pluck, ring, type Signal, silence, swell, tone, whiteNoise } from './dsp.ts';
import { blend } from './fireParts.ts';
import {
  BELL,
  chime,
  click,
  creak,
  knock,
  rubble,
  type SoundDef,
  STEEL,
  thud,
  voice,
  whoosh,
} from './parts.ts';

type Random = () => number;

/** Iron wheels over a joint of the rails: twice, one axle after the other. */
const joint = (r: Random, gap: number): Signal => {
  const out = filter(whiteNoise(0.52, r), 'low', 240, 1.2);
  for (let i = 0; i < out.length; i++) out[i] *= 0.55 * Math.sin((i / out.length) * Math.PI);
  for (const at of [0.04, 0.04 + gap]) {
    mix(out, thud(0.2, 150, 55, 0.12), 0.8, at);
    mix(out, ring(0.12, 760 + r() * 120, STEEL, 0.05, r, 0.6), 0.32, at);
  }
  return out;
};
/** Iron that slides over iron. */
const scream = (r: Random, length: number, f: number): Signal => {
  const out = filter(whiteNoise(length, r), 'band', (t) => f * (1 - t * 0.5), 9);
  mix(
    out,
    tone(length, (t) => f * 1.5 * (1 - t * 0.4) + Math.sin(t * 190) * 60),
    0.12,
  );
  return swell(out, 0.1, 1.6);
};
const splinters = (r: Random): Signal =>
  blend(
    0.9,
    [thud(0.45, 120, 40, 0.3), 1.5],
    [rubble(r, 0.8, 26, 500, 3000), 0.8, 0.02],
    [knock(r, 210, 0.12), 0.8],
    [knock(r, 320, 0.09), 0.6, 0.06],
  );

/** Carts, rafts, sleds and the ferry: what carries the hero, and what gets in the way. */
export const RIDE_SOUNDS = {
  rideRails: { variants: 5, gain: 0.42, echo: 0.22, make: (r) => joint(r, 0.11 + r() * 0.02) },
  rideWaves: {
    variants: 4,
    gain: 0.4,
    echo: 0.25,
    make: (r) =>
      swell(
        filter(whiteNoise(0.75, r), 'band', (t) => 520 + Math.sin(t * 7 + r()) * 240, 0.8),
        0.4,
        1.2,
      ),
  },
  rideSnow: {
    variants: 4,
    gain: 0.34,
    echo: 0.12,
    make: (r) =>
      blend(
        0.6,
        [swell(filter(whiteNoise(0.6, r), 'high', 1900, 0.7), 0.4, 1.2), 0.7],
        [swell(filter(whiteNoise(0.6, r), 'low', 320, 0.8), 0.4, 1.2), 0.9],
      ),
  },
  rideSouls: {
    variants: 3,
    gain: 0.3,
    echo: 0.8,
    make: (r) => {
      const f = [165, 196, 220][Math.floor(r() * 3)];
      const out = tone(1.3, (t) => f + Math.sin(t * 15) * 1.6);
      mix(
        out,
        tone(1.3, () => f * 1.5),
        0.45,
      );
      mix(out, filter(whiteNoise(1.3, r), 'band', f * 4, 3), 0.25);
      return swell(out, 0.45, 1.3);
    },
  },
  rideStarts: {
    variants: 1,
    gain: 0.8,
    echo: 0.4,
    make: (r) =>
      blend(
        1.3,
        [ring(0.5, 330, STEEL, 0.3, r, 0.7), 0.6],
        [thud(0.35, 140, 50, 0.25), 1.2, 0.03],
        [scream(r, 0.55, 1500), 0.3, 0.12],
        [joint(r, 0.16), 0.8, 0.42],
        [joint(r, 0.13), 0.9, 0.84],
      ),
  },
  rideHops: {
    variants: 3,
    gain: 0.5,
    echo: 0.25,
    make: (r) => blend(0.4, [scream(r, 0.16, 2300), 0.5], [whoosh(r, 0.3, 240, 1100, 0.4, 1), 0.7, 0.05]),
  },
  rideLands: {
    variants: 3,
    gain: 0.65,
    echo: 0.3,
    make: (r) =>
      blend(
        0.6,
        [thud(0.3, 150, 48, 0.2), 1.3],
        [ring(0.4, 520, STEEL, 0.18, r, 0.65), 0.55],
        [scream(r, 0.14, 1800), 0.3, 0.02],
      ),
  },
  rideDucks: {
    variants: 2,
    gain: 0.4,
    echo: 0.1,
    make: (r) =>
      blend(0.35, [whoosh(r, 0.24, 900, 260, 0.35, 0.8), 0.8], [filter(whiteNoise(0.2, r), 'low', 700), 0.2]),
  },
  rideCrash: {
    variants: 3,
    gain: 1,
    echo: 0.45,
    make: (r) =>
      blend(
        1.1,
        [splinters(r), 1],
        [ring(0.9, 210, STEEL, 0.5, r, 0.75), 0.7],
        [scream(r, 0.4, 1300), 0.3, 0.05],
      ),
  },
  rideGold: {
    variants: 3,
    gain: 0.5,
    echo: 0.35,
    make: (r) => chime(r, [1318, 1760, 2093], 0.045, 0.3),
  },
  /** A plate of brass that somebody hits in passing. */
  rideSignal: {
    variants: 1,
    gain: 0.8,
    echo: 0.6,
    make: (r) =>
      blend(
        1.6,
        [ring(1.5, 740, BELL, 1, r, 0.8), 0.9],
        [click(r, 2600, 0.02), 0.6],
        [creak(r, 0.7, 190, 320), 0.4, 0.15],
      ),
  },
  /** Far above something has come loose. */
  rideDrops: {
    variants: 2,
    gain: 0.75,
    echo: 0.5,
    make: (r) => {
      const out = tone(0.9, (t) => 900 - t * 560);
      for (let i = 0; i < out.length; i++) out[i] *= 0.12 * (i / out.length);
      mix(out, rubble(r, 0.5, 16, 300, 1600), 0.6);
      return mix(
        mix(silence(1.5), out, 1),
        mix(thud(0.6, 100, 34, 0.45), rubble(r, 0.5, 30, 300, 1900), 0.7),
        1.3,
        0.85,
      );
    },
  },
  rideWings: {
    variants: 3,
    gain: 0.5,
    echo: 0.35,
    make: (r) =>
      blend(
        0.6,
        [voice(r, 0.4, (t) => 950 - t * 520, 1900, 3300, 0.5), 0.5],
        [pluck(filter(whiteNoise(0.4, r), 'band', 900, 1), 0.02, 0.1), 0.6],
      ),
  },
  rideBroken: {
    variants: 1,
    gain: 0.9,
    echo: 0.6,
    make: (r) =>
      blend(
        1.4,
        [scream(r, 0.35, 1600), 0.5],
        [creak(r, 0.5, 130, 240), 0.8, 0.05],
        [
          swell(
            drive(
              filter(whiteNoise(1.1, r), 'low', (t) => 900 - t * 520, 0.8),
              1.3,
            ),
            0.6,
            1.2,
          ),
          0.8,
          0.2,
        ],
      ),
  },
  rideStops: {
    variants: 1,
    gain: 0.7,
    echo: 0.45,
    make: (r) =>
      blend(
        1.5,
        [scream(r, 1.05, 1250), 0.45],
        [thud(0.3, 130, 52, 0.2), 1.1, 1.05],
        [ring(0.4, 300, STEEL, 0.2, r, 0.7), 0.5, 1.05],
      ),
  },
} as const satisfies Record<string, SoundDef>;
