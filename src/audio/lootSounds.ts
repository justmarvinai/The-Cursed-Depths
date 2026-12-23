import { drive, filter, mix, pluck, ring, type Signal, silence, swell, tone, whiteNoise } from './dsp.ts';
import {
  BELL,
  chime,
  click,
  creak,
  GLASS,
  jingle,
  knock,
  rubble,
  type SoundDef,
  STEEL,
  thud,
  whoosh,
} from './parts.ts';

/** Straps and cloth that are pulled tight. */
function leather(r: () => number, length: number, from: number, to: number): Signal {
  const out = swell(
    filter(whiteNoise(length, r), 'band', (t) => from + (to - from) * (t / length), 1.1),
    0.25,
    1.6,
  );
  return mix(out, creak(r, length * 0.8, 300, 520), 0.5, length * 0.1);
}

/** A soft chord that opens like a door full of light. */
function glow(length: number, notes: readonly number[], peak: number): Signal {
  const out = silence(length);
  notes.forEach((f, i) => {
    const wave = tone(length, (t) => f * (1 + Math.sin(t * 5 + i) * 0.0022), 'saw');
    mix(
      out,
      filter(wave, 'low', (t) => 260 + 1500 * Math.min(1, t / (length * peak)), 0.8),
      0.32,
    );
  });
  return swell(out, peak, 1.5);
}

/** Falls to the ground: a dull blow and a little metal. */
const fall = (r: () => number, length: number, metal: number, weight = 1): Signal => {
  const out = silence(length);
  mix(out, thud(0.3, 170, 62, 0.22), 0.9 * weight);
  mix(out, knock(r, 230 + r() * 60, 0.1), 0.5 * weight);
  for (let i = 0; i < 3; i++)
    mix(
      out,
      pluck(ring(0.45, 620 + r() * 700, STEEL, 0.35, r, 0.6), 0, 0.34),
      metal * (0.5 - i * 0.12),
      0.02 + i * 0.09 + r() * 0.03,
    );
  return out;
};

/** Equipment, growing stronger, the trader, and the special attacks of the six weapons. */
export const LOOT_SOUNDS = {
  // The better the find, the longer and brighter the sound. A legend can be heard with closed eyes.
  dropCommon: { variants: 3, gain: 0.42, echo: 0.2, make: (r) => fall(r, 0.6, 0.6) },
  dropUncommon: {
    variants: 2,
    gain: 0.46,
    echo: 0.35,
    make: (r) => mix(fall(r, 1.2, 0.5, 0.6), chime(r, [587, 784], 0.09, 0.8, GLASS), 0.75, 0.06),
  },
  dropRare: {
    variants: 2,
    gain: 0.54,
    echo: 0.55,
    make: (r) => mix(fall(r, 2, 0.4, 0.6), chime(r, [523, 698, 1047], 0.1, 1.5, GLASS), 0.75, 0.05),
  },
  dropEpic: {
    variants: 1,
    gain: 0.64,
    echo: 0.75,
    make: (r) => {
      const out = fall(r, 3, 0.4, 0.45);
      mix(out, glow(2.4, [196, 294, 392], 0.3), 1.6);
      return mix(out, chime(r, [392, 587, 784, 1175], 0.12, 1.9, GLASS), 0.9, 0.08);
    },
  },
  dropLegendary: {
    variants: 1,
    gain: 0.85,
    echo: 1,
    make: (r) => {
      const out = silence(4.8);
      mix(out, thud(1.2, 140, 36, 1), 1.2);
      mix(out, pluck(ring(4.2, 131, BELL, 3.8, r, 0.75), 0.002, 3.6), 1);
      mix(out, glow(4, [131, 196, 262, 330], 0.38), 1.3, 0.1);
      return mix(out, chime(r, [523, 659, 784, 1047, 1319], 0.15, 2.4, GLASS), 0.8, 0.35);
    },
  },
  take: {
    variants: 3,
    gain: 0.4,
    echo: 0.12,
    make: (r) => {
      const out = silence(0.42);
      mix(out, leather(r, 0.28, 900, 2600), 0.9);
      return mix(out, pluck(ring(0.3, 1300 + r() * 400, STEEL, 0.22, r, 0.5), 0, 0.2), 0.35, 0.1);
    },
  },
  equipWeapon: {
    variants: 2,
    gain: 0.5,
    echo: 0.3,
    make: (r) => {
      const out = silence(1.3);
      mix(
        out,
        swell(
          filter(whiteNoise(0.34, r), 'band', (t) => 2400 + t * 9000, 3),
          0.75,
          1.4,
        ),
        0.9,
      );
      return mix(out, pluck(ring(1, 1480 + r() * 60, STEEL, 0.85, r, 0.68), 0.002, 0.8), 0.7, 0.26);
    },
  },
  equipArmour: {
    variants: 2,
    gain: 0.5,
    echo: 0.18,
    make: (r) => {
      const out = silence(0.9);
      mix(out, leather(r, 0.4, 700, 2000), 1);
      mix(out, click(r, 2400, 0.03), 0.8, 0.36);
      mix(out, pluck(ring(0.4, 430, STEEL, 0.3, r, 0.55), 0, 0.28), 0.6, 0.38);
      return mix(out, knock(r, 180, 0.12), 0.6, 0.4);
    },
  },
  takeOff: { variants: 2, gain: 0.4, echo: 0.12, make: (r) => leather(r, 0.42, 2100, 700) },
  breakDown: {
    variants: 2,
    gain: 0.56,
    echo: 0.25,
    make: (r) => {
      const out = silence(1.2);
      mix(out, drive(knock(r, 150, 0.16), 2), 0.8);
      for (let i = 0; i < 5; i++)
        mix(out, pluck(ring(0.4, 380 + r() * 900, STEEL, 0.28, r, 0.6), 0, 0.26), 0.4, r() * 0.16);
      mix(out, rubble(r, 0.5, 14, 700, 3200), 0.7, 0.03);
      return mix(out, jingle(r, 0.8, 5), 0.6, 0.32);
    },
  },
  levelUp: {
    variants: 1,
    gain: 0.72,
    echo: 0.95,
    make: (r) => {
      const out = silence(3.9);
      mix(out, whoosh(r, 0.8, 140, 2400, 0.8, 1.2), 0.7);
      mix(out, glow(3.2, [147, 220, 294, 370], 0.3), 1.2, 0.35);
      return mix(out, chime(r, [294, 440, 587, 740], 0.11, 2.6), 0.9, 0.42);
    },
  },
  attribute: {
    variants: 2,
    gain: 0.4,
    echo: 0.4,
    make: (r) => chime(r, [440, 659], 0.07, 0.9),
  },
  trade: {
    variants: 2,
    gain: 0.46,
    echo: 0.15,
    make: (r) => {
      const out = silence(1);
      for (let i = 0; i < 5; i++) mix(out, jingle(r, 0.4, 2), 0.7, i * 0.085);
      return mix(out, knock(r, 210, 0.1), 0.7, 0.5);
    },
  },
  /** The mole shakes its bells and sniffs. */
  mole: {
    variants: 2,
    gain: 0.5,
    echo: 0.35,
    make: (r) => {
      const out = silence(1.7);
      for (let i = 0; i < 9; i++)
        mix(out, pluck(ring(0.5, 2900 + r() * 900, BELL, 0.35, r, 0.5), 0.001, 0.32), 0.35, r() * 0.7);
      for (const at of [0.75, 0.95, 1.12, 1.4])
        mix(out, swell(filter(whiteNoise(0.13, r), 'band', 1500 + r() * 500, 2.2), 0.4, 1.8), 0.8, at);
      return out;
    },
  },
  quake: {
    variants: 2,
    gain: 0.85,
    echo: 0.55,
    make: (r) => {
      const out = silence(1.7);
      mix(out, drive(thud(1, 130, 30, 0.85), 1.8), 1.3);
      mix(out, rubble(r, 1.5, 60, 140, 1300), 1.3, 0.03);
      return mix(out, swell(filter(whiteNoise(1.1, r), 'low', 190, 1), 0.08, 1.7), 1.2);
    },
  },
  throwBlade: {
    variants: 3,
    gain: 0.5,
    echo: 0.2,
    make: (r) => {
      // A spinning blade cuts the air many times in a row.
      const air = filter(whiteNoise(0.5, r), 'band', 2300 + r() * 500, 2);
      const spin = 24 + r() * 5;
      for (let i = 0; i < air.length; i++)
        air[i] *= 0.25 + 0.75 * Math.abs(Math.sin((i / 44100) * Math.PI * spin));
      return mix(swell(air, 0.2, 1.4), whoosh(r, 0.2, 500, 3400, 0.4, 0.4), 0.8);
    },
  },
  bladeBack: {
    variants: 2,
    gain: 0.4,
    echo: 0.15,
    make: (r) =>
      mix(leather(r, 0.12, 900, 1600), pluck(ring(0.4, 2100, STEEL, 0.3, r, 0.55), 0, 0.28), 0.8, 0.03),
  },
  guardian: {
    variants: 1,
    gain: 0.75,
    echo: 0.7,
    make: (r) => {
      const out = silence(2.2);
      mix(out, thud(0.5, 220, 70, 0.4), 1);
      mix(out, pluck(ring(2, 262, STEEL, 1.7, r, 0.75), 0, 1.6), 0.9);
      return mix(out, chime(r, [784, 1047], 0.05, 1.5, GLASS), 0.5, 0.05);
    },
  },
  slowTime: {
    variants: 1,
    gain: 0.6,
    echo: 0.8,
    make: (r) => {
      const out = silence(1.5);
      mix(
        out,
        swell(
          tone(1.3, (t) => 420 * Math.exp(-t * 2.6) + 60),
          0.06,
          1.3,
        ),
        0.9,
      );
      mix(out, whoosh(r, 0.9, 2600, 300, 0.2, 0.8), 0.6);
      return mix(out, chime(r, [1568, 1175], 0.14, 0.9, GLASS), 0.4, 0.05);
    },
  },
  /** A thrust: thin and quick. */
  stab: {
    variants: 4,
    gain: 0.42,
    echo: 0.1,
    make: (r) => whoosh(r, 0.17 + r() * 0.03, 900, 4200 + r() * 900, 0.6, 0.3),
  },
  /** A very heavy weapon that moves a lot of air. */
  swingHuge: {
    variants: 3,
    gain: 0.66,
    echo: 0.25,
    make: (r) =>
      mix(
        whoosh(r, 0.52, 150, 1150 + r() * 250, 0.5, 1.6),
        swell(
          tone(0.5, (t) => 70 - t * 50),
          0.45,
          2,
        ),
        0.5,
      ),
  },
} satisfies Record<string, SoundDef>;
