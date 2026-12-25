import { filter, mix, pluck, ring, type Signal, silence, swell, tone, whiteNoise } from './dsp.ts';
import { blend, crackle, grind } from './fireParts.ts';
import { rustle, tear } from './jungleParts.ts';
import { chime, click, creak, GLASS, knock, rubble, type SoundDef, STEEL, thud, whoosh } from './parts.ts';
import { backwards, slab } from './tombParts.ts';

/** Something made of light: a soft chord of glass that trembles. */
const shimmer = (r: () => number, length: number, notes: readonly number[], peak: number): Signal => {
  const out = swell(filter(whiteNoise(length, r), 'band', 5200, 2.4), peak, 2);
  notes.forEach((f, i) => {
    mix(
      out,
      swell(
        tone(length, (t) => f * (1 + Math.sin(t * 34 + i * 2) * 0.006)),
        peak,
        1.6,
      ),
      0.5,
    );
  });
  return out;
};

/** Boards that burst apart and clatter to the ground, one after the other. */
const boards = (r: () => number, length: number, pitch: number, pieces: number): Signal => {
  const out = silence(length);
  mix(out, thud(0.25, 190 * pitch, 80 * pitch, 0.16), 0.9);
  mix(out, tear(r, 0.16, 1700, 500), 0.8);
  for (let i = 0; i < pieces; i++)
    mix(
      out,
      knock(r, (260 + r() * 340) * pitch, 0.07 + r() * 0.05),
      0.75 * (1 - i / (pieces + 2)),
      0.01 + (i / pieces) ** 1.5 * (length - 0.22),
    );
  return out;
};

/** Things that make the levels feel alive, and the copies of the twin hammers. */
export const DEPTH_SOUNDS = {
  /** Two hammers of light leave the hands: a blow of steel, and its echo rises instead of falling. */
  hammersCalled: {
    variants: 2,
    gain: 0.62,
    echo: 0.4,
    make: (r) =>
      blend(
        0.9,
        [pluck(ring(0.5, 410, STEEL, 0.4, r, 0.5), 0, 0.34), 0.8],
        [shimmer(r, 0.8, [523, 784, 1174], 0.2), 0.75, 0.05],
        [whoosh(r, 0.45, 260, 2600, 0.4, 0.8), 0.7, 0.04],
      ),
  },
  hammersFade: {
    variants: 1,
    gain: 0.34,
    echo: 0.55,
    make: (r) =>
      blend(
        0.9,
        [backwards(chime(r, [1174, 784], 0.05, 0.4, GLASS)), 0.5],
        [shimmer(r, 0.6, [392, 587], 0.25), 0.8, 0.1],
      ),
  },
  /** The surroundings break. Each of these is heard very often, so they are short and come in many versions. */
  woodBreaks: { variants: 5, gain: 0.5, echo: 0.22, make: (r) => boards(r, 0.7, 1, 8) },
  woodHit: { variants: 3, gain: 0.34, echo: 0.15, make: (r) => boards(r, 0.24, 0.9, 1) },
  stoneBreaks: {
    variants: 4,
    gain: 0.52,
    echo: 0.28,
    make: (r) =>
      blend(
        0.9,
        [thud(0.35, 150, 52, 0.24), 1],
        [pluck(filter(whiteNoise(0.2, r), 'band', 900, 0.9), 0, 0.12), 0.8],
        [rubble(r, 0.8, 26, 300, 2400), 0.95, 0.03],
      ),
  },
  stoneHit: {
    variants: 4,
    gain: 0.34,
    echo: 0.18,
    make: (r) =>
      blend(
        0.3,
        [pluck(ring(0.2, 1500 + r() * 500, STEEL, 0.1, r, 0.5), 0, 0.09), 0.5],
        [click(r, 1400, 0.05), 0.9],
        [rubble(r, 0.28, 6, 700, 3000), 0.6, 0.02],
      ),
  },
  jarBreaks: {
    variants: 5,
    gain: 0.42,
    echo: 0.25,
    make: (r) => {
      const out = silence(0.7);
      mix(out, pluck(filter(whiteNoise(0.1, r), 'band', 1300, 1.2), 0, 0.06), 1);
      mix(out, thud(0.2, 240, 120, 0.1), 0.6);
      // Fired clay rings short and dull
      for (let i = 0; i < 11; i++)
        mix(
          out,
          pluck(ring(0.16, 900 + r() * 1700, [1, 1.71, 2.6], 0.07, r, 0.6), 0, 0.06),
          0.5 * (1 - i / 14),
          0.01 + (i / 11) ** 1.6 * 0.45,
        );
      return out;
    },
  },
  ashFalls: {
    variants: 3,
    gain: 0.4,
    echo: 0.2,
    make: (r) =>
      blend(
        0.9,
        [swell(filter(whiteNoise(0.8, r), 'low', 900, 0.7), 0.12, 1.6), 0.9],
        [crackle(r, 0.7, 16, 700, 2600), 0.5, 0.02],
      ),
  },
  plantCut: {
    variants: 5,
    gain: 0.3,
    echo: 0.08,
    make: (r) => blend(0.35, [tear(r, 0.12, 3000, 1500), 0.7], [rustle(r, 0.3, 26), 0.8, 0.02]),
  },
  /** A pillar gives way: stone on stone, then its whole weight. */
  pillarGives: {
    variants: 2,
    gain: 0.6,
    echo: 0.35,
    make: (r) =>
      blend(
        0.9,
        [slab(r, 0.75, 110, 60), 0.9],
        [grind(r, 0.7, 180, 90), 0.7, 0.05],
        [creak(r, 0.5, 300, 620), 0.5],
        [rubble(r, 0.8, 18, 300, 1800), 0.6],
      ),
  },
  pillarFalls: {
    variants: 2,
    gain: 0.85,
    echo: 0.4,
    make: (r) =>
      blend(
        1.7,
        [thud(0.9, 120, 34, 0.7), 1.2],
        [thud(0.4, 230, 70, 0.2), 0.8],
        [pluck(filter(whiteNoise(0.7, r), 'low', 700, 0.8), 0.002, 0.4), 0.9],
        [rubble(r, 1.5, 60, 200, 2200), 1, 0.04],
      ),
  },
  /** A few grains run down the rock. */
  gritTrickles: {
    variants: 4,
    gain: 0.3,
    echo: 0.35,
    make: (r) => blend(0.9, [rubble(r, 0.8, 9, 1800, 5200), 0.8], [swell(whiteNoise(0.5, r), 0.1, 2), 0.05]),
  },
  /** Rock with nothing behind it. */
  wallHollow: {
    variants: 3,
    gain: 0.62,
    echo: 0.75,
    make: (r) => {
      const out = silence(1.3);
      mix(out, thud(0.7, 132 + r() * 14, 96, 0.4), 1.2);
      mix(
        out,
        pluck(
          tone(0.9, () => 264),
          0.002,
          0.34,
        ),
        0.3,
      );
      mix(out, knock(r, 230, 0.09), 0.8);
      return mix(out, rubble(r, 0.9, 14, 700, 3200), 0.7, 0.06);
    },
  },
  /** The wall lies on the ground, and behind it opens a room that nobody has seen for a long time. */
  secretOpens: {
    variants: 1,
    gain: 0.6,
    echo: 0.8,
    make: (r) => {
      const out = silence(3.2);
      mix(out, chime(r, [392, 494, 587, 784, 988], 0.13, 1.4), 0.8, 0.25);
      for (const [i, f] of [98, 147, 196].entries())
        mix(
          out,
          swell(
            tone(2.6, () => f),
            0.3,
            1.4,
          ),
          0.24 - i * 0.05,
        );
      return out;
    },
  },
  /** Somebody had hidden something very good in here. */
  treasureFound: {
    variants: 1,
    gain: 0.6,
    echo: 0.45,
    make: (r) => chime(r, [523, 659, 784, 1047, 1319], 0.085, 0.9),
  },
} satisfies Record<string, SoundDef>;
