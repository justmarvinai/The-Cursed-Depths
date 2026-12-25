import { filter, mix, pluck, ring, type Signal, silence, swell, tone, whiteNoise } from './dsp.ts';
import { blend } from './fireParts.ts';
import {
  BELL,
  chime,
  click,
  GLASS,
  jingle,
  knock,
  rubble,
  type SoundDef,
  STEEL,
  thud,
  whoosh,
} from './parts.ts';
import { backwards } from './tombParts.ts';

type Random = () => number;

/** A few voices far away that hold one chord. */
const choir = (r: Random, length: number, notes: readonly number[], peak: number): Signal => {
  const out = silence(length);
  for (const f of notes)
    for (const off of [-0.004, 0.005]) {
      const speed = 4.6 + r();
      mix(
        out,
        swell(
          tone(length, (t) => f * (1 + off + Math.sin(t * speed * 6.28) * 0.005)),
          peak,
          1.5,
        ),
        0.2,
      );
    }
  return mix(out, swell(filter(whiteNoise(length, r), 'band', 2400, 3), peak, 2), 0.05);
};

/** A magpie: hard, dry, and always as if it laughed at somebody. */
const chatter = (r: Random, beats: number, pace: number, pitch: number): Signal => {
  const out = silence(beats * pace + 0.12);
  for (let i = 0; i < beats; i++) {
    const f = (1500 + r() * 260) * pitch;
    const body = filter(whiteNoise(0.07, r), 'band', f, 2.2);
    mix(body, filter(whiteNoise(0.07, r), 'band', f * 2.1, 3), 0.6);
    mix(
      body,
      tone(0.07, (t) => f * 0.5 * (1.2 - t * 5), 'saw'),
      0.22,
    );
    mix(out, pluck(body, 0.003, 0.06), 1 - (i % 3) * 0.16, i * pace * (0.92 + r() * 0.16));
  }
  return out;
};

/** The point of a pickaxe in hard rock. */
const strike = (r: Random, tail: number): Signal =>
  blend(
    0.8,
    [thud(0.2, 210, 88, 0.1), 0.9],
    [pluck(ring(0.5, 1180 + r() * 130, STEEL, tail, r, 0.5), 0, tail), 0.5],
    [click(r, 1500, 0.05), 0.9],
    [rubble(r, 0.6, 14, 500, 3000), 0.8, 0.03],
  );

/** People who ask for something, and everything that belongs to their tales. */
export const TALE_SOUNDS = {
  /** A breath that belongs to nobody any more. Its pitch comes from the body. */
  soulSpeaks: {
    variants: 4,
    gain: 0.36,
    echo: 0.7,
    make: (r) => {
      const f = 210 + r() * 26;
      return blend(
        1.1,
        [
          swell(
            filter(whiteNoise(0.7, r), 'band', (t) => 900 + Math.sin(t * 9) * 420, 2.2),
            0.3,
            1.8,
          ),
          0.34,
        ],
        [choir(r, 0.95, [f, f * 1.5, f * 2], 0.28), 1],
      );
    },
  },
  moleSniffs: {
    variants: 3,
    gain: 0.4,
    echo: 0.1,
    make: (r) => {
      const out = silence(0.7);
      for (let i = 0; i < 4; i++)
        mix(out, swell(filter(whiteNoise(0.09, r), 'band', 1500 + i * 240, 1.4), 0.4, 1.5), 0.9, i * 0.115);
      return mix(
        out,
        pluck(
          tone(0.16, (t) => 520 + t * 1900),
          0.01,
          0.12,
        ),
        0.3,
        0.5,
      );
    },
  },
  moleDigs: {
    variants: 3,
    gain: 0.42,
    echo: 0.15,
    make: (r) => {
      const out = rubble(r, 0.9, 30, 400, 2600);
      for (let i = 0; i < 6; i++) mix(out, whoosh(r, 0.1, 700, 1500, 0.4, 0.8), 0.6, i * 0.11);
      return out;
    },
  },
  /** Somebody has asked, and the hero has said yes. */
  errandBegins: {
    variants: 1,
    gain: 0.42,
    echo: 0.6,
    make: (r) =>
      blend(2, [choir(r, 1.8, [220, 330, 440], 0.3), 0.9], [chime(r, [440, 660], 0.16, 0.8), 0.7, 0.1]),
  },
  errandReady: {
    variants: 1,
    gain: 0.46,
    echo: 0.6,
    make: (r) =>
      blend(
        2.2,
        [choir(r, 2, [294, 440, 587], 0.25), 0.8],
        [chime(r, [587, 740, 880], 0.12, 0.9), 0.9, 0.05],
      ),
  },
  /** Somebody goes home. Nothing down here sounds warmer than this. */
  errandDone: {
    variants: 1,
    gain: 0.6,
    echo: 0.7,
    make: (r) =>
      blend(
        4,
        [choir(r, 3.6, [147, 220, 294, 370], 0.3), 0.9],
        [choir(r, 2.8, [440, 587, 740], 0.4), 0.6, 0.6],
        [chime(r, [587, 740, 880, 1175], 0.17, 1.4), 0.8, 0.2],
      ),
  },
  /** The curse does not like to let go. */
  soulHunted: {
    variants: 1,
    gain: 0.6,
    echo: 0.6,
    make: (r) =>
      blend(
        1.9,
        [
          swell(
            tone(1.6, (t) => 92 - t * 16, 'saw'),
            0.35,
            1.6,
          ),
          0.36,
        ],
        [backwards(ring(1.1, 233, BELL, 0.8, r, 0.5)), 0.7],
        [thud(0.8, 120, 44, 0.5), 1, 1.05],
      ),
  },
  soulGasps: {
    variants: 3,
    gain: 0.34,
    echo: 0.5,
    make: (r) =>
      blend(
        0.7,
        [
          swell(
            filter(whiteNoise(0.3, r), 'band', (t) => 1100 + t * 3600, 2.6),
            0.75,
            1.6,
          ),
          0.8,
        ],
        [
          swell(
            tone(0.4, (t) => 590 - t * 420),
            0.2,
            1.8,
          ),
          0.35,
          0.18,
        ],
      ),
  },
  holdStarts: {
    variants: 1,
    gain: 0.55,
    echo: 0.55,
    make: (r) => blend(2.2, [ring(1.9, 147, BELL, 1.4, r, 0.5), 0.7], [choir(r, 2, [294, 440], 0.4), 0.8]),
  },
  /** The next ones are on their way. */
  holdWave: {
    variants: 2,
    gain: 0.5,
    echo: 0.6,
    make: (r) =>
      blend(
        1.4,
        [ring(1.2, 98, BELL, 0.8, r, 0.6), 0.9],
        [thud(0.6, 110, 46, 0.4), 0.8],
        [whoosh(r, 0.9, 200, 900, 0.6, 0.9), 0.5],
      ),
  },
  errandLost: {
    variants: 1,
    gain: 0.46,
    echo: 0.6,
    make: (r) =>
      blend(
        1.7,
        [chime(r, [440, 349, 262], 0.2, 0.7), 0.8],
        [swell(filter(whiteNoise(1.1, r), 'low', 420, 0.9), 0.15, 1.6), 0.4],
      ),
  },
  /** Something small lies near by and would like to be found. */
  thingHums: {
    variants: 3,
    gain: 0.3,
    echo: 0.5,
    make: (r) => {
      const f = 660 + r() * 60;
      return blend(
        0.9,
        [pluck(ring(0.8, f, GLASS, 0.6, r, 0.3), 0.02, 0.5), 0.6],
        [
          swell(
            tone(0.8, (t) => f * (1 + Math.sin(t * 30) * 0.006)),
            0.25,
            1.8,
          ),
          0.4,
        ],
      );
    },
  },
  thingTaken: {
    variants: 1,
    gain: 0.48,
    echo: 0.4,
    make: (r) => blend(1.3, [chime(r, [784, 1175], 0.09, 0.7, GLASS), 1], [jingle(r, 0.7, 5), 0.25]),
  },
  /** Twenty years, and still a good sound. */
  pickFalls: {
    variants: 1,
    gain: 0.62,
    echo: 0.4,
    make: (r) =>
      blend(
        1.5,
        [pluck(ring(1.1, 640, STEEL, 0.7, r, 0.6), 0, 0.6), 0.9],
        [thud(0.3, 170, 70, 0.16), 0.8],
        [knock(r, 240, 0.09), 0.7, 0.16],
        [pluck(ring(0.6, 700, STEEL, 0.4, r, 0.5), 0, 0.3), 0.5, 0.21],
      ),
  },
  wickLit: {
    variants: 2,
    gain: 0.5,
    echo: 0.35,
    make: (r) =>
      blend(
        1,
        [whoosh(r, 0.5, 300, 1500, 0.25, 0.8), 0.8],
        [pluck(ring(0.8, 523, GLASS, 0.6, r, 0.3), 0, 0.5), 0.55, 0.05],
      ),
  },
  wickOut: {
    variants: 2,
    gain: 0.4,
    echo: 0.4,
    make: (r) =>
      blend(
        0.8,
        [
          swell(
            filter(whiteNoise(0.6, r), 'high', (t) => 5200 - t * 4200, 0.8),
            0.08,
            2.4,
          ),
          0.5,
        ],
        [
          pluck(
            tone(0.4, (t) => 330 - t * 190),
            0.01,
            0.3,
          ),
          0.5,
        ],
      ),
  },
  /** The four voices. They come in the pitch that belongs to them. */
  voiceIce: {
    variants: 1,
    gain: 0.62,
    echo: 0.6,
    make: (r) =>
      blend(1.7, [pluck(ring(1.6, 440, GLASS, 1.2, r, 0.25), 0.001, 1.1), 1], [click(r, 4200, 0.02), 0.3]),
  },
  voiceAnvil: {
    variants: 1,
    gain: 0.6,
    echo: 0.35,
    make: (r) =>
      blend(
        1.3,
        [pluck(ring(1.2, 440, [1, 2, 3.01, 4.1, 5.43], 0.8, r, 0.3), 0, 0.7), 1],
        [click(r, 2400, 0.03), 0.5],
      ),
  },
  voiceFlower: {
    variants: 1,
    gain: 0.6,
    echo: 0.55,
    make: (r) => {
      const wind = filter(whiteNoise(1.1, r), 'band', 880, 5);
      const out = tone(1.1, (t) => 440 * (1 + Math.sin(t * 34) * 0.007 * Math.min(1, t * 4)));
      mix(
        out,
        tone(1.1, () => 880),
        0.28,
      );
      return pluck(mix(out, wind, 0.5), 0.05, 1.2, 0.35);
    },
  },
  melodyRight: {
    variants: 1,
    gain: 0.5,
    echo: 0.6,
    make: (r) => chime(r, [440, 554, 659, 880], 0.07, 1.1),
  },
  melodyWrong: {
    variants: 1,
    gain: 0.42,
    echo: 0.4,
    make: (r) => blend(1, [chime(r, [311, 294], 0.13, 0.5), 0.9], [thud(0.3, 130, 70, 0.2), 0.5]),
  },
  /** A coin spins on a table. */
  wagerStarts: {
    variants: 1,
    gain: 0.5,
    echo: 0.35,
    make: (r) => {
      const out = silence(1.5);
      let at = 0;
      for (let i = 0; i < 17; i++) {
        mix(out, pluck(ring(0.16, 2100 + r() * 160, STEEL, 0.1, r, 0.4), 0, 0.09), 0.55 - i * 0.02, at);
        at += 0.13 * 0.9 ** i;
      }
      return mix(out, thud(0.2, 240, 120, 0.1), 0.7, Math.min(1.2, at));
    },
  },
  wagerWon: {
    variants: 1,
    gain: 0.5,
    echo: 0.4,
    make: (r) => blend(1.6, [jingle(r, 1.2, 16), 0.8], [chime(r, [587, 740, 880, 1175], 0.08, 0.8), 0.8]),
  },
  /** Bare feet, right behind you. A warning, although he would deny that. */
  thiefComes: {
    variants: 1,
    gain: 0.62,
    echo: 0.5,
    make: (r) => {
      const out = silence(1.9);
      for (let i = 0; i < 6; i++) mix(out, knock(r, 330 + i * 22, 0.035), 0.32 + i * 0.09, 0.15 + i * 0.22);
      mix(
        out,
        swell(
          filter(whiteNoise(1.6, r), 'band', (t) => 1400 + t * 1500, 3.2),
          0.8,
          1.5,
        ),
        0.42,
      );
      return mix(out, chatter(r, 2, 0.1, 1.1), 0.75, 1.5);
    },
  },
  thiefLaughs: { variants: 3, gain: 0.44, echo: 0.6, make: (r) => chatter(r, 9, 0.075, 0.95 + r() * 0.15) },
  thiefSteals: {
    variants: 1,
    gain: 0.66,
    echo: 0.35,
    make: (r) =>
      blend(
        1.5,
        [whoosh(r, 0.24, 700, 3600, 0.4, 0.8), 0.9],
        [jingle(r, 0.8, 9), 0.9, 0.06],
        [chatter(r, 8, 0.07, 1.1), 0.75, 0.42],
      ),
  },
  thiefHurt: {
    variants: 2,
    gain: 0.6,
    echo: 0.35,
    make: (r) =>
      blend(
        0.9,
        [chatter(r, 3, 0.055, 1.4), 1],
        [jingle(r, 0.6, 6), 0.7, 0.05],
        [thud(0.2, 210, 90, 0.1), 0.6],
      ),
  },
  /** The rock takes a while to give anything away. */
  pickHits: {
    variants: 4,
    gain: 0.62,
    echo: 0.35,
    make: (r) => mix(strike(r, 0.3), chime(r, [1568 + r() * 200], 0.1, 0.5, GLASS), 0.4, 0.03),
  },
  pickBreaks: {
    variants: 2,
    gain: 0.7,
    echo: 0.45,
    make: (r) =>
      blend(
        1.8,
        [strike(r, 0.4), 1],
        [rubble(r, 1.1, 30, 300, 2600), 0.7, 0.05],
        [chime(r, [1047, 1319, 1568, 2093], 0.06, 0.9, GLASS), 0.8, 0.08],
      ),
  },
  /** Somebody works at an anvil, and has done so for years: one full blow, and a small one behind it. */
  anvilRings: {
    variants: 4,
    gain: 0.4,
    echo: 0.45,
    make: (r) => {
      const f = 1240 + r() * 60;
      return blend(
        1.4,
        [pluck(ring(1.2, f, [1, 1.51, 2.42, 3.1, 4.7], 0.7, r, 0.4), 0, 0.55), 0.8],
        [thud(0.14, 260, 120, 0.07), 0.6],
        [click(r, 2600, 0.03), 0.6],
        [pluck(ring(0.7, f * 1.04, [1, 1.51, 2.42], 0.3, r, 0.4), 0, 0.22), 0.3, 0.17],
      );
    },
  },
  /** Hot steel in cold water, and what comes out rings like nothing before. */
  forgeQuench: {
    variants: 1,
    gain: 0.62,
    echo: 0.55,
    make: (r) =>
      blend(
        2.8,
        [
          swell(
            filter(whiteNoise(1.3, r), 'high', (t) => 6400 - t * 3400, 0.8),
            0.06,
            2.4,
          ),
          0.55,
        ],
        [pluck(ring(2, 880, STEEL, 1.4, r, 0.3), 0.01, 1.3), 0.5, 0.25],
        [chime(r, [587, 740, 880, 1175], 0.09, 1.2), 0.8, 0.3],
      ),
  },
  /** The wall falls, and behind it a fire has waited. */
  forgeOpens: {
    variants: 1,
    gain: 0.6,
    echo: 0.7,
    make: (r) =>
      blend(
        3.4,
        [
          swell(
            filter(whiteNoise(2.2, r), 'band', (t) => 240 + t * 420, 0.9),
            0.35,
            1.6,
          ),
          0.7,
        ],
        [choir(r, 3, [147, 220, 294], 0.45), 0.8, 0.2],
        [pluck(ring(1.8, 1240, [1, 1.51, 2.42, 3.1], 1.1, r, 0.4), 0, 0.9), 0.45, 1],
      ),
  },
  /** A blade is not a pickaxe. */
  bladeSlips: {
    variants: 3,
    gain: 0.46,
    echo: 0.3,
    make: (r) =>
      blend(
        0.5,
        [pluck(ring(0.4, 1900 + r() * 300, STEEL, 0.2, r, 0.6), 0, 0.18), 0.8],
        [click(r, 2600, 0.03), 0.8],
      ),
  },
  shardsWon: {
    variants: 3,
    gain: 0.42,
    echo: 0.35,
    make: (r) => {
      const out = silence(1);
      for (let i = 0; i < 6; i++)
        mix(
          out,
          pluck(ring(0.5, 1300 * [1, 1.25, 1.5, 2][Math.floor(r() * 4)], GLASS, 0.3, r, 0.3), 0, 0.26),
          0.5,
          i * 0.07 * (0.7 + r() * 0.6),
        );
      return out;
    },
  },
} satisfies Record<string, SoundDef>;
