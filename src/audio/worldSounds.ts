import { filter, mix, pluck, ring, type Signal, silence, swell, tone, whiteNoise } from './dsp.ts';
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
  voice,
  whoosh,
} from './parts.ts';

const deep = (length: number, from: number, to: number): Signal =>
  swell(
    tone(length, (t) => from + (to - from) * (t / length)),
    0.3,
    1.4,
  );

/** Everything the player can touch in the open world. */
export const WORLD_SOUNDS = {
  notice: {
    variants: 3,
    gain: 0.4,
    echo: 0.4,
    make: (r) => {
      const p = 120 + r() * 30;
      return swell(
        voice(r, 0.34, (t) => p + t * 260, 520, 1300, 0.01),
        0.3,
        1.6,
      );
    },
  },
  chest: {
    variants: 2,
    gain: 0.6,
    echo: 0.35,
    make: (r) => {
      const out = silence(1.9);
      mix(out, click(r, 1800, 0.05), 0.7);
      mix(out, knock(r, 260, 0.12), 0.6, 0.03);
      mix(out, creak(r, 0.6, 320, 760), 0.8, 0.1);
      mix(out, knock(r, 150, 0.2), 0.9, 0.62);
      return mix(out, jingle(r, 1.1, 12), 0.6, 0.6);
    },
  },
  coins: { variants: 4, gain: 0.3, echo: 0.2, make: (r) => jingle(r, 0.55, 4) },
  gold: { variants: 4, gain: 0.34, echo: 0.2, make: (r) => jingle(r, 0.62, 6) },
  campLit: {
    variants: 1,
    gain: 0.6,
    echo: 0.5,
    make: (r) => {
      const out = silence(2.6);
      mix(out, whoosh(r, 0.9, 120, 1500, 0.3, 1.6), 1.3);
      mix(out, swell(filter(whiteNoise(1.6, r), 'low', 260, 1), 0.2, 1.4), 1);
      return mix(out, chime(r, [147, 220, 294], 0.16, 1.9), 0.5, 0.25);
    },
  },
  rest: {
    variants: 1,
    gain: 0.4,
    echo: 0.6,
    make: (r) => chime(r, [220, 294, 440], 0.17, 1.8, [1, 2, 3.01]),
  },
  crackle: {
    variants: 6,
    gain: 0.2,
    echo: 0.12,
    make: (r) => {
      const out = silence(0.6);
      const n = 3 + Math.floor(r() * 6);
      for (let i = 0; i < n; i++)
        mix(out, click(r, 900 + r() * 2600, 0.012 + r() * 0.03), 0.3 + r() * 0.7, r() * 0.5);
      return mix(out, swell(filter(whiteNoise(0.6, r), 'low', 340, 0.8), 0.5, 1.3), 0.3);
    },
  },
  lever: {
    variants: 1,
    gain: 0.65,
    echo: 0.4,
    make: (r) => {
      const out = silence(1);
      mix(out, creak(r, 0.4, 420, 240), 0.8);
      for (let i = 0; i < 4; i++)
        mix(out, pluck(ring(0.12, 900 + i * 60, STEEL, 0.1, r, 0.6), 0, 0.1), 0.4, 0.08 + i * 0.075);
      mix(out, knock(r, 110, 0.3), 1.2, 0.45);
      return mix(out, pluck(ring(0.5, 330, STEEL, 0.45, r, 0.5), 0, 0.45), 0.5, 0.45);
    },
  },
  /** Bars that shoot out of the ground and close a fight in. */
  barsUp: {
    variants: 1,
    gain: 0.72,
    echo: 0.6,
    make: (r) => {
      const out = silence(1.5);
      mix(out, whoosh(r, 0.3, 200, 2200, 0.8, 1), 0.8);
      for (let i = 0; i < 3; i++)
        mix(out, pluck(ring(1, 210 + i * 47, STEEL, 0.9, r, 0.7), 0, 0.9), 0.55, 0.2 + i * 0.02);
      return mix(out, thud(0.7, 120, 38, 0.6), 1.3, 0.2);
    },
  },
  crackHit: {
    variants: 3,
    gain: 0.5,
    echo: 0.35,
    make: (r) => {
      const out = silence(0.8);
      mix(out, knock(r, 190 + r() * 40, 0.1), 1);
      return mix(out, rubble(r, 0.7, 16, 500, 2400), 1, 0.04);
    },
  },
  crackOpen: {
    variants: 1,
    gain: 0.85,
    echo: 0.6,
    make: (r) => {
      const out = silence(2.4);
      mix(out, thud(0.9, 150, 34, 0.8), 1.4);
      mix(out, rubble(r, 2.2, 90, 160, 1500), 1.6);
      return mix(out, swell(filter(whiteNoise(1.8, r), 'low', 220, 1), 0.12, 1.5), 1.3);
    },
  },
  /** Something in there scratches. Quiet, and only once. */
  sleeperMurmurs: {
    variants: 4,
    gain: 0.34,
    echo: 0.55,
    make: (r) => {
      const out = silence(1.3);
      if (r() < 0.5) {
        for (let i = 0; i < 3; i++) mix(out, knock(r, 105 + r() * 18, 0.16), 0.9 - i * 0.22, i * 0.21);
        return mix(out, rubble(r, 0.5, 5, 600, 1800), 0.5, 0.5);
      }
      mix(out, creak(r, 0.9, 210 + r() * 60, 120), 0.5);
      return mix(out, rubble(r, 0.8, 8, 500, 1500), 0.8, 0.2);
    },
  },
  stoneStirs: {
    variants: 2,
    gain: 0.8,
    echo: 0.45,
    make: (r) => {
      const out = silence(1.5);
      // Stone that has to bend
      mix(
        out,
        swell(
          filter(whiteNoise(1.1, r), 'band', (t) => 180 + t * 260, 3),
          0.75,
          1,
        ),
        1.5,
      );
      mix(out, creak(r, 1.1, 120, 260), 0.9);
      for (let i = 0; i < 6; i++)
        mix(out, knock(r, 240 + i * 34 + r() * 40, 0.06), 0.3 + i * 0.09, i * 0.17 + r() * 0.04);
      return mix(out, rubble(r, 1, 26, 700, 3000), 0.7, 0.1);
    },
  },
  earthStirs: {
    variants: 2,
    gain: 0.85,
    echo: 0.45,
    make: (r) => {
      const out = silence(1.5);
      // Fists against the lid, closer and closer
      for (let i = 0; i < 5; i++)
        mix(out, thud(0.3, 130 + i * 9, 52, 0.12), 0.5 + i * 0.14, 0.02 + i * 0.2 - i * i * 0.008);
      mix(out, rubble(r, 1.1, 30, 260, 1300), 0.8, 0.08);
      return mix(
        out,
        swell(
          voice(r, 0.9, (t) => 74 + t * 40, 420, 900, 0.03),
          0.7,
          1,
        ),
        0.4,
        0.2,
      );
    },
  },
  stoneBursts: {
    variants: 2,
    gain: 0.85,
    echo: 0.5,
    make: (r) => {
      const out = silence(1.9);
      mix(out, thud(0.6, 170, 40, 0.4), 1.1);
      mix(out, knock(r, 330, 0.12), 0.9);
      mix(out, rubble(r, 1.7, 80, 260, 2400), 1.5, 0.01);
      return mix(out, whoosh(r, 0.35, 900, 240, 0.1, 0.6), 0.5);
    },
  },
  earthOpens: {
    variants: 2,
    gain: 0.85,
    echo: 0.5,
    make: (r) => {
      const out = silence(1.9);
      mix(out, thud(0.7, 120, 34, 0.5), 1.2);
      mix(out, rubble(r, 1.6, 60, 150, 1100), 1.5);
      return mix(out, swell(filter(whiteNoise(1.1, r), 'low', 420, 1), 0.08, 1.4), 1);
    },
  },
  keepsake: {
    variants: 1,
    gain: 0.42,
    echo: 0.9,
    make: (r) => chime(r, [440, 523, 659, 880], 0.24, 2.4, GLASS),
  },
  newPlace: {
    variants: 1,
    gain: 0.42,
    echo: 0.95,
    make: (r) => {
      const out = silence(4);
      mix(out, chime(r, [110, 165, 131], 0.5, 2.9), 0.8);
      return mix(out, deep(3.4, 55, 49), 0.6);
    },
  },
  ambush: {
    variants: 1,
    gain: 0.7,
    echo: 0.8,
    make: (r) => {
      const out = silence(2.8);
      mix(out, pluck(ring(2.6, 98, BELL, 2.4, r, 0.8), 0.002, 2.3), 0.9);
      mix(out, pluck(ring(2.6, 104, BELL, 2.4, r, 0.8), 0.002, 2.3), 0.6);
      return mix(
        out,
        swell(
          voice(r, 1.6, (t) => 64 - t * 12, 240, 610, 0.004),
          0.3,
          1.4,
        ),
        0.8,
        0.1,
      );
    },
  },
  sealBreak: {
    variants: 1,
    gain: 0.75,
    echo: 0.95,
    make: (r) => {
      const out = silence(3.4);
      mix(out, thud(1, 170, 36, 0.9), 1.3);
      for (let i = 0; i < 9; i++)
        mix(out, pluck(ring(1.4, 700 + r() * 1900, GLASS, 1.1, r, 0.6), 0, 1), 0.35, r() * 0.35);
      return mix(out, chime(r, [196, 247, 294, 392], 0.13, 2.4), 0.8, 0.5);
    },
  },
  sealed: {
    variants: 1,
    gain: 0.5,
    echo: 0.6,
    make: (r) => {
      const out = silence(1.3);
      mix(out, knock(r, 95, 0.3), 1.2);
      mix(out, knock(r, 90, 0.3), 0.9, 0.24);
      return mix(out, pluck(ring(1, 233, BELL, 0.9, r, 0.5), 0.003, 0.9), 0.35, 0.1);
    },
  },
  /** The door to the next level: a bolt that nobody has moved for a year, then two wings of oak. */
  doorOpens: {
    variants: 1,
    gain: 0.85,
    echo: 0.7,
    make: (r) => {
      const out = silence(2.6);
      mix(out, knock(r, 140, 0.22), 1.2);
      mix(out, pluck(ring(0.6, 310, STEEL, 0.5, r, 0.6), 0, 0.5), 0.6, 0.02);
      mix(out, creak(r, 1.3, 520, 190), 1, 0.22);
      mix(out, creak(r, 1.2, 390, 150), 0.8, 0.34);
      mix(
        out,
        swell(
          filter(whiteNoise(2, r), 'band', (t) => 300 + t * 90, 1.4),
          0.3,
          1,
        ),
        0.7,
        0.3,
      );
      mix(out, thud(0.6, 190, 62, 0.5), 1.3, 1.36);
      return mix(out, rubble(r, 0.9, 22, 400, 1800), 0.6, 1.4);
    },
  },
  /** Everything it has asked for is there. Heard wherever somebody is. */
  doorReady: {
    variants: 1,
    gain: 0.55,
    echo: 0.9,
    make: (r) => {
      const out = silence(3);
      mix(out, knock(r, 120, 0.3), 0.8);
      mix(out, chime(r, [220, 330, 440, 554], 0.16, 2), 1, 0.12);
      return mix(out, pluck(ring(2.6, 110, BELL, 2.2, r, 0.45), 0.004, 2.2), 0.5, 0.05);
    },
  },
  /** One of the crystals that hold the door shut is gone. */
  doorCrystal: {
    variants: 2,
    gain: 0.5,
    echo: 0.8,
    make: (r) => {
      const out = silence(1.7);
      for (let i = 0; i < 6; i++)
        mix(out, pluck(ring(1, 640 + r() * 1500, GLASS, 0.8, r, 0.55), 0, 0.7), 0.4, r() * 0.14);
      return mix(out, pluck(ring(1.6, 165, BELL, 1.3, r, 0.45), 0.004, 1.3), 0.7);
    },
  },
  upgrade: {
    variants: 2,
    gain: 0.5,
    echo: 0.35,
    make: (r) => {
      const out = silence(1.5);
      for (const at of [0, 0.26, 0.5])
        mix(out, pluck(ring(0.9, 980 + r() * 40, STEEL, 0.7, r, 0.7), 0, 0.6), 0.6, at);
      return mix(out, chime(r, [392, 587], 0.1, 0.8), 0.4, 0.6);
    },
  },
  descend: {
    variants: 1,
    gain: 0.6,
    echo: 1,
    make: (r) => {
      const out = silence(5);
      mix(out, deep(4.6, 62, 34), 1.2);
      mix(
        out,
        swell(
          filter(whiteNoise(4.4, r), 'band', (t) => 160 + t * 60, 3),
          0.5,
          1.3,
        ),
        1,
      );
      return mix(
        out,
        swell(
          voice(r, 3, (t) => 58 - t * 5, 210, 480, 0.003),
          0.5,
          1.4,
        ),
        0.5,
        1,
      );
    },
  },
} satisfies Record<string, SoundDef>;
