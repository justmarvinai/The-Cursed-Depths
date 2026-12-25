import { filter, mix, pluck, ring, type Signal, swell, tone, whiteNoise } from './dsp.ts';
import { blend } from './fireParts.ts';
import { chime, GLASS, type SoundDef, STEEL, whoosh } from './parts.ts';
import { backwards } from './tombParts.ts';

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
} satisfies Record<string, SoundDef>;
