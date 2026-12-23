import { drive, filter, mix, pluck, ring, type Signal, silence, swell, tone, whiteNoise } from './dsp.ts';
import { click, creak, GLASS, knock, rubble, type SoundDef, STEEL, thud, voice, whoosh } from './parts.ts';

type Random = () => number;

/** A motor of iron and curse: teeth that strike faster and faster, and a howl above them. */
function motor(
  r: Random,
  length: number,
  speed: (t: number) => number,
  pitch: (t: number) => number,
): Signal {
  const out = silence(length);
  let t = 0;
  while (t < length - 0.03) {
    const u = t / length;
    mix(out, ring(0.03, 620 + r() * 240, STEEL, 0.018, r, 0.7), 0.35 + u * 0.35, t);
    t += 1 / speed(u);
  }
  mix(
    out,
    filter(
      tone(length, (s) => pitch(s / length), 'saw'),
      'band',
      (s) => 700 + (s / length) * 900,
      1.6,
    ),
    0.42,
  );
  mix(
    out,
    filter(whiteNoise(length, r), 'band', (s) => 1500 + (s / length) * 1800, 1.4),
    0.3,
  );
  return out;
}

/** Sounds of the four who came later to the Old Mine. */
export const MINE_SOUNDS = {
  // ---- Warnings
  warnBundle: {
    variants: 2,
    gain: 0.75,
    echo: 0.2,
    make: (r) => {
      // The fuse is almost gone: a hiss that climbs, and a squeal of fear
      const out = silence(0.82);
      mix(
        out,
        swell(
          filter(whiteNoise(0.8, r), 'high', (t) => 2600 + t * 4200, 0.9),
          0.97,
          1.6,
        ),
        0.8,
      );
      for (let i = 0; i < 7; i++)
        mix(
          out,
          pluck(ring(0.06, 1500 + i * 190, GLASS, 0.05, r, 0.5), 0.001, 0.05),
          0.55,
          i * 0.13 - i * i * 0.004,
        );
      mix(
        out,
        swell(
          voice(r, 0.6, (t) => 820 + t * 900, 1900, 3300, 0.01),
          0.8,
          1.6,
        ),
        0.4,
        0.16,
      );
      return out;
    },
  },
  warnDrill: {
    variants: 2,
    gain: 0.6,
    echo: 0.35,
    make: (r) => {
      const out = silence(0.92);
      mix(
        out,
        swell(
          motor(
            r,
            0.9,
            (u) => 14 + u * 62,
            (u) => 90 + u * u * 340,
          ),
          0.96,
          1.5,
        ),
        1.3,
      );
      mix(
        out,
        swell(
          voice(r, 0.7, (t) => 88 + t * 70, 420, 980, 0.004),
          0.8,
          1.5,
        ),
        0.7,
        0.15,
      );
      return drive(out, 1.6);
    },
  },
  warnJab: {
    variants: 2,
    gain: 0.5,
    echo: 0.25,
    make: (r) =>
      drive(
        swell(
          motor(
            r,
            0.44,
            (u) => 34 + u * 40,
            (u) => 170 + u * 210,
          ),
          0.9,
          1.3,
        ),
        1.5,
      ),
  },
  warnRod: {
    variants: 2,
    gain: 0.62,
    echo: 0.7,
    make: (r) => {
      // Dry wood that bends, little bones that rattle, and an old voice humming upwards
      const out = silence(0.95);
      mix(out, creak(r, 0.7, 900, 2300), 0.7);
      for (let i = 0; i < 10; i++)
        mix(out, knock(r, 1250 + r() * 700, 0.045), 0.3 + i * 0.03, i * 0.068 + r() * 0.02);
      mix(
        out,
        swell(
          voice(r, 0.88, (t) => 196 + t * t * 260, 760, 1500, 0.002),
          0.95,
          2,
        ),
        0.9,
      );
      return out;
    },
  },
  warnPounce: {
    variants: 3,
    gain: 0.62,
    echo: 0.35,
    make: (r) => {
      // Hard shells rubbed against each other, then everything is pulled tight
      const out = silence(0.74);
      for (let i = 0; i < 16; i++)
        mix(
          out,
          pluck(filter(whiteNoise(0.03, r), 'band', 1700 + i * 130 + r() * 300, 6), 0.0005, 0.02),
          0.7,
          i * 0.038 + r() * 0.01,
        );
      mix(
        out,
        swell(
          voice(r, 0.7, (t) => 60 + t * 120, 1100, 2500, 0.02),
          0.93,
          1.8,
        ),
        0.8,
      );
      return drive(out, 1.4);
    },
  },
  warnStab: {
    variants: 2,
    gain: 0.5,
    echo: 0.25,
    make: (r) => {
      const out = silence(0.46);
      for (let i = 0; i < 5; i++) mix(out, knock(r, 900 + i * 170, 0.05), 0.6, i * 0.06);
      mix(
        out,
        swell(
          voice(r, 0.42, (t) => 90 + t * 200, 1400, 2700, 0.02),
          0.85,
          1.5,
        ),
        0.7,
      );
      return out;
    },
  },
  // ---- Blows
  drillRun: {
    variants: 2,
    gain: 0.7,
    echo: 0.35,
    make: (r) => {
      const out = silence(1);
      mix(
        out,
        pluck(
          motor(
            r,
            0.95,
            () => 74,
            (u) => 430 - u * 150,
          ),
          0.01,
          0.9,
          0.45,
        ),
        1.3,
      );
      mix(out, rubble(r, 0.8, 30, 500, 2600), 0.6, 0.05);
      mix(out, thud(0.3, 150, 60, 0.25), 0.9);
      return drive(out, 1.7);
    },
  },
  land: {
    variants: 3,
    gain: 0.72,
    echo: 0.35,
    make: (r) => {
      const out = silence(0.7);
      mix(out, thud(0.45, 170, 48, 0.32), 1.5);
      for (let i = 0; i < 6; i++) mix(out, knock(r, 700 + r() * 900, 0.05), 0.5, r() * 0.05);
      mix(out, pluck(ring(0.5, 1900 + r() * 300, GLASS, 0.3, r, 0.6), 0.001, 0.35), 0.35, 0.02);
      mix(out, rubble(r, 0.6, 20, 600, 3000), 0.7, 0.02);
      return drive(out, 1.5);
    },
  },
  crackRuns: {
    variants: 2,
    gain: 0.66,
    echo: 0.5,
    make: (r) => {
      const out = silence(1.1);
      mix(out, click(r, 700, 0.06), 1.2);
      mix(out, thud(0.6, 140, 45, 0.5), 1.3);
      for (let i = 0; i < 14; i++)
        mix(out, knock(r, 260 + r() * 420, 0.07), 0.75 * (1 - i / 18), 0.04 + i * 0.058);
      mix(out, whoosh(r, 0.8, 900, 260, 0.25, 0.9), 0.6);
      mix(out, rubble(r, 1, 34, 420, 2400), 0.8, 0.05);
      return drive(out, 1.6);
    },
  },
  /** A champion shouts for the others. */
  call: {
    variants: 2,
    gain: 0.85,
    echo: 1,
    make: (r) => {
      const out = silence(1.5);
      const bend = (t: number): number => 150 + Math.sin(Math.min(1, t * 1.4) * Math.PI) * 120;
      mix(out, swell(voice(r, 1.4, bend, 620, 1450, 0.006), 0.3, 1.2), 1.2);
      mix(
        out,
        swell(
          voice(r, 1.4, (t) => bend(t) * 1.51, 900, 2300, 0.01),
          0.35,
          1.4,
        ),
        0.6,
        0.03,
      );
      mix(out, rubble(r, 1.4, 26, 260, 1500), 0.5, 0.1);
      return drive(out, 2);
    },
  },
  championFalls: {
    variants: 1,
    gain: 0.75,
    echo: 1,
    make: (r) => {
      const out = silence(2.6);
      mix(out, thud(0.9, 110, 38, 0.8), 1.4);
      [196, 233, 294].forEach((f, i) => {
        mix(out, ring(2.2, f, STEEL, 1.5, r, 0.45), 0.5, 0.12 + i * 0.16);
      });
      return drive(out, 1.3);
    },
  },
  skitter: {
    variants: 4,
    gain: 0.2,
    echo: 0.2,
    make: (r) => {
      const out = silence(0.16);
      for (let i = 0; i < 4; i++) mix(out, knock(r, 1500 + r() * 900, 0.02), 0.6, i * 0.03 + r() * 0.012);
      return out;
    },
  },
} as const satisfies Record<string, SoundDef>;
