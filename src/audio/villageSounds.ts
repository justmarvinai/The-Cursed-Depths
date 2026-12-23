import { drive, filter, mix, pluck, ring, type Signal, silence, swell, tone, whiteNoise } from './dsp.ts';
import { click, creak, knock, rubble, type SoundDef, STEEL, thud, voice } from './parts.ts';

type Random = () => number;

/** Oak that splits along its grain. */
function split(r: Random, length: number, cracks: number): Signal {
  const out = silence(length);
  for (let i = 0; i < cracks; i++)
    mix(
      out,
      pluck(filter(whiteNoise(0.09, r), 'band', 700 + r() * 1700, 2.2), 0.0004, 0.05 + r() * 0.03),
      0.5 + r() * 0.6,
      r() ** 1.8 * (length - 0.12),
    );
  return out;
}

/** The night in Ashfold, things that can be heard far away in the mine, and the sounds of the menus. */
export const VILLAGE_SOUNDS = {
  boardHit: {
    variants: 3,
    gain: 0.75,
    echo: 0.35,
    make: (r) => {
      const out = silence(0.7);
      mix(out, knock(r, 128 + r() * 22, 0.24), 1.1);
      mix(out, thud(0.35, 170, 62, 0.26), 0.9);
      mix(out, split(r, 0.5, 7), 0.8, 0.01);
      // The nails complain
      mix(out, pluck(ring(0.5, 1240 + r() * 200, STEEL, 0.3, r, 0.5), 0.002, 0.3), 0.14, 0.02);
      return drive(out, 1.5);
    },
  },
  boardsBreak: {
    variants: 1,
    gain: 0.95,
    echo: 0.5,
    make: (r) => {
      const out = silence(2);
      mix(out, thud(0.7, 150, 44, 0.5), 1.3);
      mix(out, split(r, 0.9, 34), 1.1);
      for (let i = 0; i < 8; i++)
        mix(out, knock(r, 110 + r() * 160, 0.16 + r() * 0.1), 0.75 - i * 0.05, 0.12 + i * 0.13 + r() * 0.08);
      mix(out, rubble(r, 1.6, 26, 400, 2600), 0.5, 0.1);
      return drive(out, 1.6);
    },
  },
  /** Behind the boards somebody strikes rock. Only the low part gets through. */
  behindBoards: {
    variants: 3,
    gain: 0.5,
    echo: 0.95,
    make: (r) => {
      const out = silence(1.3);
      mix(out, thud(0.7, 96, 41, 0.5), 1);
      mix(out, filter(ring(1.2, 392 + r() * 14, STEEL, 0.8, r, 0.5), 'low', 620), 0.5);
      return mix(out, filter(rubble(r, 1, 14, 200, 700), 'low', 600), 0.5, 0.05);
    },
  },
  /** The first step inside: the mountain takes a breath. */
  mineWakes: {
    variants: 1,
    gain: 0.8,
    echo: 0.7,
    make: (r) => {
      const out = silence(2.2);
      mix(out, swell(filter(whiteNoise(2.1, r), 'low', 130, 1.6), 0.55, 1.4), 2.4);
      mix(out, creak(r, 1.5, 260, 620), 1.1, 0.1);
      return mix(out, rubble(r, 1.9, 40, 500, 2600), 0.6, 0.2);
    },
  },
  collapse: {
    variants: 1,
    gain: 1,
    echo: 0.7,
    make: (r) => {
      const out = silence(4.4);
      for (let i = 0; i < 9; i++) {
        const at = 0.02 + i * 0.17 + r() * 0.1;
        mix(out, thud(1.1, 120 + r() * 50, 31 + r() * 8, 0.8), 1.6 - i * 0.12, at);
        mix(out, pluck(filter(whiteNoise(0.5, r), 'low', 900 + r() * 700, 0.9), 0.001, 0.36), 1.1, at);
      }
      mix(out, rubble(r, 4.2, 210, 180, 2400), 1.5);
      mix(out, swell(filter(whiteNoise(4.2, r), 'low', 300, 0.9), 0.2, 1.3), 2.6);
      return drive(out, 1.9);
    },
  },
  owl: {
    variants: 3,
    gain: 0.16,
    echo: 0.9,
    make: (r) => {
      const out = silence(2.3);
      const f = 372 + r() * 26;
      const call = (length: number, at: number, gain: number): void => {
        const hoot = tone(length, (t) => f * (1 + Math.sin(Math.min(1, t / length) * Math.PI) * 0.045));
        mix(hoot, filter(whiteNoise(length, r), 'band', f, 8), 0.12);
        mix(out, swell(hoot, 0.35, 1), gain, at);
      };
      call(0.32, 0, 0.7);
      call(0.17, 0.72, 0.5);
      call(0.17, 0.95, 0.6);
      call(0.62, 1.22, 1);
      return out;
    },
  },
  /** Two crickets that have not yet noticed that it is autumn. */
  crickets: {
    variants: 2,
    gain: 0.05,
    echo: 0.3,
    make: (r) => {
      const out = silence(4.6);
      for (const f of [4100 + r() * 200, 4520 + r() * 200])
        for (let t = r() * 0.6; t < 4.2; t += 0.62 + r() * 0.4)
          for (let i = 0; i < 3; i++) mix(out, pluck(tone(0.05, f), 0.008, 0.045), 0.6, t + i * 0.052);
      return out;
    },
  },
  farPick: {
    variants: 3,
    gain: 0.2,
    echo: 1.5,
    make: (r) => {
      const out = silence(3);
      const f = 1060 + r() * 160;
      const gap = 0.78 + r() * 0.1;
      for (let i = 0; i < 3; i++) {
        mix(out, filter(ring(0.7, f, STEEL, 0.5, r, 0.5), 'low', 1900), 0.8 - i * 0.12, i * gap);
        mix(out, click(r, 900, 0.03), 0.3, i * gap);
      }
      return out;
    },
  },
  farStones: {
    variants: 3,
    gain: 0.2,
    echo: 1.4,
    make: (r) => {
      const out = filter(rubble(r, 2.2, 26, 300, 1500), 'low', 1500);
      return mix(out, thud(0.7, 88, 40, 0.5), 0.5);
    },
  },
  farCreak: {
    variants: 3,
    gain: 0.17,
    echo: 1,
    make: (r) => {
      const from = 210 + r() * 90;
      return swell(creak(r, 1.7 + r() * 0.5, from, from * 2.1), 0.7, 0.8);
    },
  },
  /** Someone who once had a name. */
  farMoan: {
    variants: 3,
    gain: 0.12,
    echo: 1.6,
    make: (r) => {
      const f = 118 + r() * 30;
      const raw = voice(r, 2.4, (t) => f * (1 + 0.16 * Math.sin(t * 1.4)) - t * 9, 390, 760, 0.0012);
      return swell(filter(raw, 'low', 900), 0.4, 1.5);
    },
  },

  // ---- Menus: dry, small and quiet, made of wood and iron like everything else
  menuMove: {
    variants: 3,
    gain: 0.16,
    echo: 0,
    make: (r) => {
      const out = silence(0.05);
      return mix(out, knock(r, 940 + r() * 120, 0.03), 1);
    },
  },
  menuPick: {
    variants: 2,
    gain: 0.34,
    echo: 0.08,
    make: (r) => {
      const out = silence(0.22);
      mix(out, knock(r, 310 + r() * 20, 0.09), 1);
      return mix(out, pluck(ring(0.2, 1180 + r() * 50, STEEL, 0.16, r, 0.5), 0.001, 0.16), 0.3, 0.008);
    },
  },
  menuOpen: {
    variants: 2,
    gain: 0.3,
    echo: 0.12,
    make: (r) => {
      const out = silence(0.34);
      // Leather, then a clasp
      mix(
        out,
        swell(
          filter(whiteNoise(0.24, r), 'band', (t) => 700 + t * 5200, 1.1),
          0.5,
          1.6,
        ),
        0.9,
      );
      return mix(out, knock(r, 420, 0.08), 0.6, 0.18);
    },
  },
  menuClose: {
    variants: 2,
    gain: 0.3,
    echo: 0.12,
    make: (r) => {
      const out = silence(0.3);
      mix(
        out,
        swell(
          filter(whiteNoise(0.2, r), 'band', (t) => 1900 - t * 5600, 1.1),
          0.35,
          1.6,
        ),
        0.9,
      );
      return mix(out, knock(r, 260, 0.1), 0.8, 0.12);
    },
  },
  menuTalk: {
    variants: 3,
    gain: 0.26,
    echo: 0.1,
    make: (r) => {
      const out = silence(0.4);
      mix(out, swell(filter(whiteNoise(0.36, r), 'band', 1500 + r() * 500, 1), 0.4, 1.8), 0.6);
      return mix(out, pluck(tone(0.36, 220 + r() * 14), 0.03, 0.3), 0.35);
    },
  },
} satisfies Record<string, SoundDef>;
