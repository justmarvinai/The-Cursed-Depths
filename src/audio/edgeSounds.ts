import { filter, mix, pluck, ring, silence, swell, tone, whiteNoise } from './dsp.ts';
import { click, GLASS, type SoundDef, STEEL, thud, whoosh } from './parts.ts';

/** What the seven classes of weapons leave behind. Small sounds: they come on top of the blow itself. */
export const EDGE_SOUNDS = {
  /** A tendon that gives way: a low string, plucked and let down. */
  edgeSlow: {
    variants: 3,
    gain: 0.4,
    echo: 0.16,
    make: (r) => {
      const f = 150 + r() * 26;
      const out = pluck(
        tone(0.3, (t) => f * (1 - Math.min(0.42, t * 2.4)), 'saw'),
        0.001,
        0.22,
      );
      return mix(filter(out, 'low', 900, 1.2), click(r, 1500, 0.02), 0.5);
    },
  },
  /** Cloth and skin. */
  edgeBleed: {
    variants: 4,
    gain: 0.34,
    echo: 0.1,
    make: (r) =>
      swell(
        filter(whiteNoise(0.17, r), 'band', (t) => 3400 - t * 13000 + r() * 300, 1.4),
        0.18,
        1.6,
      ),
  },
  /** One long stroke, and something falls. */
  edgeFell: {
    variants: 2,
    gain: 0.74,
    echo: 0.4,
    make: (r) => {
      const out = silence(0.95);
      mix(out, whoosh(r, 0.22, 700, 4600, 0.7, 1.1), 0.9);
      mix(out, pluck(ring(0.7, 520, STEEL, 0.6, r, 0.6), 0.001, 0.55), 0.55, 0.12);
      return mix(out, thud(0.5, 120, 38, 0.4), 1.1, 0.14);
    },
  },
  /** A breath through clenched teeth, and a single beat of the heart. */
  edgeLeech: {
    variants: 2,
    gain: 0.36,
    echo: 0.12,
    make: (r) => {
      const out = silence(0.42);
      mix(
        out,
        swell(
          filter(whiteNoise(0.3, r), 'band', (t) => 900 + t * 3600, 2.2),
          0.75,
          1.7,
        ),
        0.8,
      );
      return mix(out, thud(0.2, 82, 46, 0.16), 0.9, 0.2);
    },
  },
  /** Plates that crack. */
  edgeSunder: {
    variants: 3,
    gain: 0.5,
    echo: 0.24,
    make: (r) => {
      const out = silence(0.5);
      for (let i = 0; i < 6; i++)
        mix(out, click(r, 700 + r() * 2200, 0.03), 0.9 - i * 0.1, r() ** 1.5 * 0.13);
      mix(out, pluck(ring(0.4, 340 + r() * 60, STEEL, 0.3, r, 0.66), 0.001, 0.26), 0.55);
      return mix(out, thud(0.26, 150, 62, 0.2), 0.7);
    },
  },
  /** A bell under a blanket. */
  edgeWeaken: {
    variants: 2,
    gain: 0.4,
    echo: 0.3,
    make: (r) => {
      const f = 190 + r() * 20;
      const out = pluck(
        tone(0.6, (t) => f + Math.sin(t * 38) * 9),
        0.004,
        0.5,
      );
      mix(
        out,
        pluck(
          tone(0.6, (t) => f * 1.51 + Math.sin(t * 38) * 14),
          0.004,
          0.32,
        ),
        0.5,
      );
      return filter(out, 'low', 1100, 0.7);
    },
  },
  /** Just the tip, exactly where it should be. */
  edgePoint: {
    variants: 3,
    gain: 0.34,
    echo: 0.3,
    make: (r) =>
      mix(pluck(ring(0.42, 2300 + r() * 320, GLASS, 0.34, r, 0.5), 0.0008, 0.3), click(r, 4200, 0.015), 0.8),
  },
} satisfies Record<string, SoundDef>;
