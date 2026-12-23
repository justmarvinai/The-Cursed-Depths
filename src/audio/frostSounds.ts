import { drive, filter, mix, pluck, ring, type Signal, silence, swell, tone, whiteNoise } from './dsp.ts';
import { chime, click, creak, GLASS, rubble, type SoundDef, thud, voice, whoosh } from './parts.ts';

type Random = () => number;

/** Ice that breaks: many small hard splinters, each with its own note. */
export function shatter(r: Random, length: number, pieces: number, low: number, high: number): Signal {
  const out = silence(length);
  for (let i = 0; i < pieces; i++) {
    const at = r() ** 2.2 * (length - 0.12);
    const f = low + r() * (high - low);
    mix(
      out,
      pluck(ring(0.12, f, GLASS, 0.05 + r() * 0.1, r, 0.55), 0.0005, 0.05 + r() * 0.12),
      (0.25 + r() * 0.6) * (1 - (at / length) * 0.7),
      at,
    );
  }
  return out;
}

/** Thick ice under tension. A crack runs through it, high tones first: the voice of a frozen lake. */
export function strain(length: number, from: number, to: number, fall = 9): Signal {
  return pluck(
    tone(length, (t) => to + (from - to) * Math.exp(-t * fall)),
    0.002,
    length * 0.9,
  );
}

/** Cold air. `u` runs from 0 to 1. */
export const air = (r: Random, length: number, band: (u: number) => number, q = 1.4): Signal =>
  filter(whiteNoise(length, r), 'band', (t) => band(t / length), q);

const chitter = (r: Random, count: number, gap: number, from: number, to: number): Signal => {
  const out = silence(count * gap + 0.08);
  for (let i = 0; i < count; i++) {
    const f = from + (to - from) * (i / count);
    mix(
      out,
      pluck(
        tone(0.05, (t) => f * (1 + t * 7), 'square'),
        0.002,
        0.035,
      ),
      0.5,
      i * gap * (0.85 + r() * 0.3),
    );
  }
  return filter(out, 'band', from * 1.6, 0.9);
};

/** Everything that is heard in the Frost Caverns and nowhere else. */
export const FROST_SOUNDS = {
  // ---- Warnings
  warnSlide: {
    variants: 3,
    gain: 0.6,
    echo: 0.25,
    make: (r) => {
      // Teeth that chatter, then claws that dig in
      const out = silence(0.46);
      mix(out, chitter(r, 6, 0.045, 900, 1500), 1);
      mix(
        out,
        swell(
          air(r, 0.4, (u) => 2200 + u * 2600, 2.2),
          0.9,
          1.8,
        ),
        0.55,
        0.05,
      );
      return out;
    },
  },
  warnIceOverhead: {
    variants: 2,
    gain: 0.75,
    echo: 0.35,
    make: (r) => {
      // Frozen joints that have to break before they move, and a long breath
      const out = silence(0.86);
      mix(out, creak(r, 0.7, 520, 1500), 0.7);
      mix(out, shatter(r, 0.6, 9, 900, 2600), 0.35, 0.08);
      mix(
        out,
        swell(
          voice(r, 0.8, (t) => 74 + t * 34, 380, 860, 0.006),
          0.82,
          1.5,
        ),
        1,
        0.04,
      );
      return out;
    },
  },
  warnIceSwing: {
    variants: 2,
    gain: 0.6,
    echo: 0.25,
    make: (r) => {
      const out = silence(0.48);
      mix(out, creak(r, 0.3, 900, 1700), 0.6);
      mix(
        out,
        swell(
          voice(r, 0.44, (t) => 104 - t * 30, 460, 1100, 0.008),
          0.6,
          1.6,
        ),
        1,
      );
      return out;
    },
  },
  warnWeb: {
    variants: 2,
    gain: 0.6,
    echo: 0.3,
    make: (r) => {
      // Something wet is drawn out into threads
      const out = silence(0.62);
      mix(
        out,
        swell(
          filter(whiteNoise(0.58, r), 'band', (t) => 700 + t * 3600 + Math.sin(t * 88) * 260, 5),
          0.88,
          1.4,
        ),
        1.2,
      );
      for (let i = 0; i < 6; i++)
        mix(
          out,
          pluck(
            tone(0.06, (t) => 340 + i * 70 + t * 2600),
            0.002,
            0.04,
          ),
          0.4,
          0.05 + i * 0.085,
        );
      return out;
    },
  },
  warnFrostPounce: {
    variants: 2,
    gain: 0.7,
    echo: 0.3,
    make: (r) => {
      // Eight legs of glass pull together, then a hiss
      const out = silence(0.74);
      for (let i = 0; i < 8; i++)
        mix(
          out,
          pluck(ring(0.08, 1300 + i * 120, GLASS, 0.06, r, 0.5), 0.001, 0.06),
          0.55,
          i * 0.055 - i * i * 0.0014,
        );
      mix(
        out,
        swell(
          filter(whiteNoise(0.5, r), 'high', (t) => 1800 + t * 5200, 0.9),
          0.94,
          1.7,
        ),
        0.75,
        0.22,
      );
      return out;
    },
  },
  warnFrostStab: {
    variants: 2,
    gain: 0.5,
    echo: 0.2,
    make: (r) => {
      const out = silence(0.44);
      for (let i = 0; i < 3; i++)
        mix(out, pluck(ring(0.1, 1900 - i * 240, GLASS, 0.08, r, 0.5), 0.001, 0.08), 0.7, i * 0.09);
      mix(
        out,
        swell(
          air(r, 0.3, (u) => 1500 + u * 2400, 2),
          0.8,
          1.6,
        ),
        0.5,
        0.12,
      );
      return out;
    },
  },
  warnIcicle: {
    variants: 2,
    gain: 0.75,
    echo: 0.35,
    make: (r) => {
      // A string under tension and a tone that climbs until it is let go
      const out = silence(1.06);
      mix(out, creak(r, 0.6, 700, 1900), 0.5);
      const sing = tone(1.02, (t) => 620 + t * t * 780);
      mix(
        sing,
        tone(1.02, (t) => (620 + t * t * 780) * 2.32),
        0.35,
      );
      mix(out, swell(sing, 0.95, 1.5), 0.42);
      mix(
        out,
        swell(
          air(r, 0.9, (u) => 2600 + u * 2400, 3),
          0.95,
          1.8,
        ),
        0.4,
        0.1,
      );
      mix(out, click(r, 2600, 0.03), 0.7, 0.72);
      return out;
    },
  },
  warnPound: {
    variants: 2,
    gain: 0.9,
    echo: 0.45,
    make: (r) => {
      // A glacier lifts its arms
      const out = silence(1.08);
      mix(
        out,
        swell(
          voice(r, 1.04, (t) => 46 + t * 22, 210, 520, 0.006),
          0.85,
          1.4,
        ),
        1.1,
      );
      mix(out, creak(r, 0.9, 240, 700), 0.8, 0.05);
      mix(out, strain(0.8, 900, 130, 5), 0.3, 0.12);
      mix(out, rubble(r, 0.8, 12, 700, 2200), 0.3, 0.2);
      return drive(out, 1.5);
    },
  },
  warnBackhand: {
    variants: 2,
    gain: 0.75,
    echo: 0.35,
    make: (r) => {
      const out = silence(0.62);
      mix(out, creak(r, 0.4, 420, 900), 0.8);
      mix(
        out,
        swell(
          voice(r, 0.58, (t) => 68 - t * 14, 260, 640, 0.006),
          0.6,
          1.5,
        ),
        1,
      );
      return drive(out, 1.4);
    },
  },
  warnWard: {
    variants: 2,
    gain: 0.6,
    echo: 0.6,
    make: (r) => {
      // A few voices that find each other
      const out = silence(0.92);
      for (const [i, f] of [440, 523.3, 659.3, 987.8].entries())
        mix(
          out,
          swell(
            tone(0.88 - i * 0.12, (t) => f * (1 + Math.sin(t * 31 + i) * 0.004)),
            0.8,
            1.3,
          ),
          0.34 - i * 0.05,
          i * 0.12,
        );
      mix(out, shatter(r, 0.8, 10, 2600, 5200), 0.16, 0.05);
      return out;
    },
  },
  warnColdBreath: {
    variants: 2,
    gain: 0.75,
    echo: 0.45,
    make: (r) => {
      // She breathes in
      const out = silence(0.88);
      mix(
        out,
        swell(
          air(r, 0.86, (u) => 500 + u * u * 3800, 2.4),
          0.96,
          1.6,
        ),
        1.3,
      );
      mix(
        out,
        swell(
          tone(0.8, (t) => 311 + t * 420),
          0.95,
          1.6,
        ),
        0.4,
        0.05,
      );
      return out;
    },
  },

  // ---- What follows
  iceCrash: {
    variants: 3,
    gain: 0.85,
    echo: 0.35,
    make: (r) => {
      const out = silence(0.75);
      mix(out, thud(0.4, 150, 52, 0.3), 1);
      mix(out, shatter(r, 0.6, 22, 900, 3400), 0.6, 0.012);
      mix(out, click(r, 1400, 0.05), 0.8);
      mix(out, strain(0.6, 2400, 180, 16), 0.28, 0.02);
      return out;
    },
  },
  golemPound: {
    variants: 2,
    gain: 1,
    echo: 0.5,
    make: (r) => {
      const out = silence(1.3);
      mix(out, thud(0.8, 120, 34, 0.7), 1.2);
      mix(out, shatter(r, 1, 34, 500, 2600), 0.55, 0.02);
      mix(out, strain(1.1, 3000, 110, 11), 0.35, 0.03);
      mix(out, rubble(r, 1.1, 26, 400, 1800), 0.5, 0.05);
      return drive(out, 1.5);
    },
  },
  icicleShot: {
    variants: 2,
    gain: 0.75,
    echo: 0.35,
    make: (r) => {
      const out = silence(0.5);
      mix(out, click(r, 1600, 0.03), 0.9);
      mix(out, thud(0.16, 240, 90, 0.1), 0.7);
      mix(out, whoosh(r, 0.4, 1400, 4200, 0.2, 0.2), 1.2, 0.01);
      mix(out, pluck(ring(0.4, 1480, GLASS, 0.3, r, 0.5), 0.001, 0.3), 0.35);
      return out;
    },
  },
  icicleBreak: {
    variants: 3,
    gain: 0.6,
    echo: 0.35,
    make: (r) => {
      const out = silence(0.45);
      mix(out, shatter(r, 0.4, 14, 1700, 5200), 0.9);
      mix(out, click(r, 3000, 0.02), 0.6);
      return out;
    },
  },
  webThrow: {
    variants: 2,
    gain: 0.6,
    echo: 0.25,
    make: (r) => {
      const out = silence(0.4);
      mix(
        out,
        swell(
          filter(whiteNoise(0.36, r), 'band', (t) => 2600 - t * 4600, 3),
          0.16,
          1.4,
        ),
        1,
      );
      mix(
        out,
        pluck(
          tone(0.12, (t) => 240 + t * 1700),
          0.002,
          0.08,
        ),
        0.5,
      );
      return out;
    },
  },
  webLands: {
    variants: 2,
    gain: 0.55,
    echo: 0.2,
    make: (r) => {
      const out = silence(0.32);
      mix(out, pluck(filter(whiteNoise(0.2, r), 'low', 900, 1), 0.001, 0.12), 1);
      for (let i = 0; i < 5; i++)
        mix(
          out,
          pluck(filter(whiteNoise(0.03, r), 'band', 1500 + r() * 2000, 6), 0.001, 0.02),
          0.6,
          i * 0.03,
        );
      return out;
    },
  },
  iceSwell: {
    variants: 2,
    gain: 0.7,
    echo: 0.35,
    make: (r) => {
      // Pressure inside a body of ice: faster and faster cracks
      const out = silence(0.96);
      for (let t = 0.02, gap = 0.13; t < 0.88; t += gap, gap *= 0.86)
        mix(
          out,
          pluck(ring(0.09, 800 + t * 1500 + r() * 300, GLASS, 0.06, r, 0.6), 0.0005, 0.06),
          0.35 + t * 0.5,
          t,
        );
      mix(
        out,
        swell(
          tone(0.92, (t) => 180 + t * t * 520),
          0.97,
          1.7,
        ),
        0.5,
      );
      return out;
    },
  },
  iceBurst: {
    variants: 2,
    gain: 0.95,
    echo: 0.5,
    make: (r) => {
      const out = silence(1);
      mix(out, thud(0.5, 200, 48, 0.4), 1);
      mix(out, shatter(r, 0.9, 42, 1100, 5400), 0.8);
      mix(out, pluck(filter(whiteNoise(0.4, r), 'high', 1200, 0.8), 0.001, 0.25), 0.7);
      return drive(out, 1.4);
    },
  },
  iceRow: {
    variants: 3,
    gain: 0.6,
    echo: 0.35,
    make: (r) => {
      // One after the other, so the row can be heard running away.
      const out = silence(0.5);
      mix(out, thud(0.22, 260, 80, 0.16), 0.8);
      mix(out, strain(0.3, 3400, 420, 16), 0.4);
      return mix(out, shatter(r, 0.42, 12, 1500, 6200), 0.55, 0.015);
    },
  },
  windBlade: {
    variants: 3,
    gain: 0.6,
    echo: 0.45,
    make: (r) => {
      // Air is torn apart, and the holes in the blade whistle after it.
      const out = whoosh(r, 0.42, 380 + r() * 80, 2700, 0.34, 0.9);
      const whistle = filter(whiteNoise(0.75, r), 'band', (t) => 1500 + 900 * Math.exp(-t * 5), 16);
      mix(out, swell(whistle, 0.12, 1.7), 1.5, 0.03);
      const low = filter(whiteNoise(0.6, r), 'low', 240, 0.9);
      return mix(out, swell(low, 0.15, 1.6), 0.9);
    },
  },
  heartbeat: {
    variants: 1,
    gain: 0.95,
    echo: 0.7,
    make: (r) => {
      // Two beats, then the frost runs outwards.
      const out = silence(1.9);
      mix(out, thud(0.4, 105, 44, 0.3), 1);
      mix(out, thud(0.5, 92, 38, 0.36), 0.9, 0.17);
      mix(
        out,
        swell(
          air(r, 0.9, (u) => 700 + u * 5200, 1.5),
          0.12,
          1.8,
        ),
        0.7,
        0.18,
      );
      mix(out, shatter(r, 0.9, 26, 1300, 6000), 0.5, 0.24);
      return mix(out, chime(r, [523, 622, 784], 0.06, 1.3, GLASS), 0.3, 0.22);
    },
  },
  emberRing: {
    variants: 1,
    gain: 0.8,
    echo: 0.45,
    make: (r) => {
      // A fire that catches, warm and low
      const out = silence(1.3);
      mix(
        out,
        swell(
          filter(whiteNoise(1.1, r), 'low', (t) => 380 + 2600 * Math.exp(-t * 3.2), 0.8),
          0.09,
          1.7,
        ),
        1.1,
      );
      mix(out, thud(0.5, 150, 55, 0.35), 0.6);
      for (let i = 0; i < 12; i++)
        mix(out, click(r, 1400 + r() * 2600, 0.02), 0.25 + r() * 0.3, 0.1 + r() * 0.9);
      return out;
    },
  },
  plateBreaks: {
    variants: 1,
    gain: 0.75,
    echo: 0.4,
    make: (r) => {
      const out = silence(0.9);
      mix(out, thud(0.3, 300, 90, 0.2), 0.9);
      mix(out, pluck(ring(0.8, 392, GLASS, 0.5, r, 0.6), 0, 0.5), 0.5);
      return mix(out, shatter(r, 0.7, 22, 1100, 5200), 0.8, 0.01);
    },
  },
  plateGrows: {
    variants: 1,
    gain: 0.35,
    echo: 0.6,
    make: (r) => mix(chime(r, [784, 1175], 0.09, 0.9, GLASS), strain(0.5, 900, 1900, 3), 0.18),
  },
  coldBlast: {
    variants: 2,
    gain: 0.85,
    echo: 0.5,
    make: (r) => {
      const out = silence(0.95);
      mix(out, whoosh(r, 0.7, 500, 2600, 0.12, 0.6), 1.5);
      mix(out, thud(0.4, 130, 50, 0.3), 0.6);
      mix(out, shatter(r, 0.8, 18, 2200, 5600), 0.45, 0.04);
      return out;
    },
  },
  ventHiss: {
    variants: 2,
    gain: 0.5,
    echo: 0.4,
    make: (r) => {
      const out = silence(0.95);
      mix(
        out,
        swell(
          filter(whiteNoise(0.92, r), 'high', (t) => 1400 + t * 3200, 1.2),
          0.96,
          1.8,
        ),
        1,
      );
      mix(out, creak(r, 0.8, 380, 1100), 0.3, 0.08);
      return out;
    },
  },
  ventBlow: {
    variants: 2,
    gain: 0.65,
    echo: 0.45,
    make: (r) => {
      const out = silence(1.6);
      const jet = whiteNoise(1.55, r);
      mix(
        out,
        swell(
          filter(jet, 'band', (t) => 1500 + Math.sin(t * 23) * 260, 0.8),
          0.12,
          0.8,
        ),
        1,
      );
      mix(out, swell(filter(jet, 'low', 380, 0.9), 0.1, 0.8), 0.8);
      return out;
    },
  },
  floorFreezes: {
    variants: 2,
    gain: 0.65,
    echo: 0.45,
    make: (r) => {
      const out = silence(1.1);
      for (let i = 0; i < 30; i++)
        mix(
          out,
          pluck(ring(0.07, 1500 + r() * 3200, GLASS, 0.05, r, 0.5), 0.0005, 0.05),
          0.3 * (1 - i / 34),
          i * 0.026 + r() * 0.03,
        );
      mix(out, strain(0.9, 3600, 240, 12), 0.4, 0.05);
      mix(
        out,
        swell(
          air(r, 0.7, (u) => 1200 + u * 2600, 1.6),
          0.2,
          1.4,
        ),
        0.4,
      );
      return out;
    },
  },
  plateBreak: {
    variants: 2,
    gain: 1,
    echo: 0.45,
    make: (r) => {
      const out = silence(1.1);
      mix(out, thud(0.4, 260, 70, 0.25), 1);
      mix(out, click(r, 1100, 0.06), 1);
      mix(out, shatter(r, 1, 46, 600, 3600), 0.85);
      mix(out, rubble(r, 0.9, 20, 700, 2600), 0.5, 0.12);
      return drive(out, 1.5);
    },
  },
  wardUp: {
    variants: 2,
    gain: 0.6,
    echo: 0.6,
    make: (r) => {
      const out = silence(1.1);
      for (const [i, f] of [659.3, 987.8, 1318.5].entries())
        mix(out, pluck(ring(0.95, f, GLASS, 0.8, r, 0.35), 0.01, 0.8), 0.5, i * 0.05);
      mix(out, shatter(r, 0.6, 12, 2400, 5000), 0.2);
      return out;
    },
  },
  wardBreak: {
    variants: 2,
    gain: 0.8,
    echo: 0.45,
    make: (r) => {
      const out = silence(0.9);
      mix(out, shatter(r, 0.85, 36, 1500, 5600), 1);
      mix(out, pluck(ring(0.7, 740, GLASS, 0.5, r, 0.5), 0.001, 0.5), 0.5);
      mix(out, click(r, 2000, 0.04), 0.7);
      return out;
    },
  },
  frozenSolid: {
    variants: 1,
    gain: 1,
    echo: 0.4,
    make: (r) => {
      // The world goes dull and hard
      const out = silence(1.2);
      mix(out, shatter(r, 0.5, 24, 1200, 4200), 0.6);
      mix(out, thud(0.4, 180, 60, 0.3), 0.9, 0.05);
      mix(out, strain(1, 2600, 150, 8), 0.45, 0.04);
      mix(
        out,
        swell(
          air(r, 0.8, (u) => 3400 - u * 2600, 2),
          0.15,
          1.4,
        ),
        0.6,
      );
      return out;
    },
  },
  iceCrack: {
    variants: 4,
    gain: 0.7,
    echo: 0.2,
    make: (r) => {
      const out = silence(0.26);
      mix(out, click(r, 1700, 0.03), 1);
      mix(out, shatter(r, 0.22, 7, 1200, 3600), 0.8);
      mix(out, thud(0.12, 300, 120, 0.07), 0.4);
      return out;
    },
  },

  // ---- Far away
  farIce: {
    variants: 3,
    gain: 0.5,
    echo: 1,
    make: (r) => {
      // A crack runs across a frozen lake somewhere in the dark
      const out = silence(1.6);
      const from = 1900 + r() * 1500;
      mix(out, strain(1.3, from, 120 + r() * 60, 7 + r() * 4), 0.8);
      mix(out, strain(1, from * 0.7, 90, 6), 0.4, 0.13 + r() * 0.1);
      mix(out, thud(0.7, 90, 40, 0.6), 0.6);
      return filter(out, 'low', 2400, 0.7);
    },
  },
  farDrip: {
    variants: 3,
    gain: 0.35,
    echo: 1,
    make: (r) => {
      const out = silence(0.5);
      const f = 900 + r() * 900;
      mix(
        out,
        pluck(
          tone(0.2, (t) => f * (1 + t * 2.4)),
          0.002,
          0.1,
        ),
        1,
      );
      mix(out, pluck(ring(0.4, f * 1.5, GLASS, 0.3, r, 0.4), 0.001, 0.3), 0.2, 0.01);
      return out;
    },
  },
  farSong: {
    variants: 3,
    gain: 0.4,
    echo: 1,
    make: (r) => {
      // Wind in hollow ice. Or somebody hums.
      const out = silence(3.4);
      const f = [329.6, 392, 440][Math.floor(r() * 3)];
      const bend = r() < 0.5 ? 1.12 : 0.89;
      const glide = (t: number): number =>
        f * (t < 1.4 ? 1 : 1 + (bend - 1) * Math.min(1, (t - 1.4) * 1.6)) * (1 + Math.sin(t * 5.2) * 0.005);
      mix(out, swell(tone(3.3, glide), 0.4, 1.4), 0.6);
      mix(
        out,
        swell(
          filter(whiteNoise(3.3, r), 'band', (t) => glide(t) * 2, 14),
          0.45,
          1.3,
        ),
        0.8,
      );
      return out;
    },
  },
} as const satisfies Record<string, SoundDef>;
