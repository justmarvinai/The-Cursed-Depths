import { drive, filter, mix, pluck, ring, type Signal, silence, swell, tone, whiteNoise } from './dsp.ts';
import { blaze, blend, bubbles, crackle, giant, grind, steam } from './fireParts.ts';
import { BELL, click, creak, rubble, type SoundDef, STEEL, thud, whoosh } from './parts.ts';

type Random = () => number;

/** An arm of rocks on a string of lava: every joint strikes the next one. */
function joints(r: Random, length: number, count: number, from: number, to: number): Signal {
  const out = silence(length);
  for (let i = 0; i < count; i++) {
    const u = i / count;
    const f = from + (to - from) * u;
    mix(out, thud(0.12, f * 1.7, f, 0.09), 0.9, u * (length - 0.14));
    mix(out, click(r, 900 + u * 900, 0.03), 0.5, u * (length - 0.14));
  }
  return out;
}

/** The great boiler in its belly. */
const boiler = (r: Random, length: number, pitch: number, tail: number): Signal =>
  pluck(ring(length, pitch, STEEL, tail, r, 0.66), 0.002, tail);

/** The voice, the hands and the lake of the Flame Colossus. */
export const COLOSSUS_SOUNDS = {
  // ---- Warnings
  warnColossusSlam: {
    variants: 2,
    gain: 1,
    echo: 0.5,
    make: (r) =>
      // Rock after rock is pulled up, and it breathes in
      drive(
        blend(
          0.98,
          [joints(r, 0.8, 8, 90, 210), 1.3],
          [
            swell(
              giant(r, 0.94, (t) => 52 + t * 46, 0.92, 1.3),
              0.9,
              1.2,
            ),
            1.3,
          ],
          [swell(grind(r, 0.9, 260, 820), 0.85, 1.4), 0.9],
        ),
        1.3,
      ),
  },
  warnColossusSlamAgain: {
    variants: 2,
    gain: 0.95,
    echo: 0.45,
    make: (r) =>
      drive(
        blend(
          0.74,
          [joints(r, 0.56, 7, 130, 290), 1.4],
          [giant(r, 0.7, (t) => 84 + t * t * 130, 0.9, 1.3), 1.1],
        ),
        1.3,
      ),
  },
  warnColossusSwipe: {
    variants: 2,
    gain: 0.95,
    echo: 0.5,
    make: (r) =>
      // The whole arm is laid on the rock and pulled back
      drive(
        blend(
          1.02,
          [swell(grind(r, 1, 900, 300), 0.75, 0.9), 1.9],
          [joints(r, 0.9, 6, 200, 100), 1],
          [giant(r, 0.96, (t) => 96 - t * 40, 0.7, 1.4), 0.9],
        ),
        1.3,
      ),
  },
  warnColossusSwipeBack: {
    variants: 2,
    gain: 0.9,
    echo: 0.45,
    make: (r) =>
      drive(
        blend(
          0.76,
          [swell(grind(r, 0.74, 340, 1000), 0.85, 1), 1.9],
          [giant(r, 0.7, (t) => 62 + t * 90, 0.9, 1.4), 0.9],
        ),
        1.3,
      ),
  },
  warnColossusClap: {
    variants: 1,
    gain: 1,
    echo: 0.55,
    make: (r) =>
      // Two arms at once, and a rising tone that asks: where will they meet?
      drive(
        blend(
          1.14,
          [joints(r, 0.9, 7, 110, 240), 1.2],
          [joints(r, 0.86, 7, 120, 260), 1.2, 0.05],
          [
            swell(
              tone(1.1, (t) => 220 + t * t * 330, 'saw'),
              0.96,
              2,
            ),
            0.3,
          ],
          [giant(r, 1.08, (t) => 58 + t * 70, 0.94, 1.6), 1.1],
        ),
        1.3,
      ),
  },
  warnColossusRain: {
    variants: 1,
    gain: 1,
    echo: 0.55,
    make: (r) =>
      // It gurgles deep in its throat
      drive(
        blend(
          1.1,
          [bubbles(r, 1, 26, 70, 520), 1.5],
          [giant(r, 1.04, (t) => 68 + Math.sin(t * 40) * 16 + t * 50, 0.92, 1.4), 1.1],
          [
            swell(
              blaze(r, 1.06, (u) => 240 + u * 1500),
              0.96,
              1.9,
            ),
            1,
          ],
        ),
        1.3,
      ),
  },
  warnColossusSpit: {
    variants: 1,
    gain: 1,
    echo: 0.5,
    make: (r) =>
      // The bellows: two short breaths and a long one
      drive(
        blend(
          1.06,
          [
            swell(
              blaze(r, 0.24, (u) => 500 + u * 1500),
              0.7,
              1.2,
            ),
            1.4,
          ],
          [
            swell(
              blaze(r, 0.24, (u) => 600 + u * 1900),
              0.7,
              1.2,
            ),
            1.6,
            0.24,
          ],
          [
            swell(
              blaze(r, 0.56, (u) => 700 + u * 3400),
              0.94,
              1.6,
            ),
            2.1,
            0.48,
          ],
          [boiler(r, 0.5, 174, 0.36), 0.5],
          [boiler(r, 0.5, 185, 0.36), 0.5, 0.24],
        ),
        1.3,
      ),
  },
  warnColossusWall: {
    variants: 1,
    gain: 1,
    echo: 0.6,
    make: (r) =>
      // Both hands rise, and the lake behind it rises with them
      drive(
        blend(
          1.3,
          [
            swell(
              blaze(r, 1.26, (u) => 200 + u * u * 2600, 1.2),
              0.96,
              1.5,
            ),
            2,
          ],
          [giant(r, 1.2, (t) => 110 + t * 60, 0.85, 1.1), 1],
          [
            swell(
              tone(1.2, (t) => 147 + t * 30, 'saw'),
              0.9,
              1.4,
            ),
            0.25,
          ],
        ),
        1.3,
      ),
  },
  warnColossusTide: {
    variants: 1,
    gain: 1,
    echo: 0.7,
    make: (r) => {
      // A bell of iron, three times: leave the marked ground
      const out = silence(1.5);
      for (let i = 0; i < 3; i++) {
        mix(out, pluck(ring(1, 220, BELL, 0.8, r, 0.62), 0.002, 0.7), 0.9, i * 0.4);
        mix(out, thud(0.4, 120, 44, 0.32), 1.2, i * 0.4);
      }
      return blend(1.5, [out, 1], [bubbles(r, 1.4, 30, 50, 260), 0.9]);
    },
  },
  warnColossusNova: {
    variants: 1,
    gain: 1,
    echo: 0.6,
    make: (r) => {
      // Everything in it rattles, and the tone climbs until nothing can hold it
      const out = silence(1.9);
      let at = 0;
      for (let i = 0; at < 1.75; i++) {
        mix(out, boiler(r, 0.2, 196 + i * 13, 0.14), 0.6, at);
        at += Math.max(0.045, 0.2 * 0.88 ** i);
      }
      return drive(
        blend(
          1.9,
          [out, 1],
          [
            swell(
              blaze(r, 1.86, (u) => 180 + u ** 3 * 4600, 1.1),
              0.97,
              1.8,
            ),
            2.2,
          ],
          [giant(r, 1.8, (t) => 50 + t * t * 58, 0.95, 1.5), 1.2],
          [
            swell(
              tone(1.86, (t) => 294 + t * t * 260),
              0.97,
              2.2,
            ),
            0.45,
          ],
        ),
        1.4,
      );
    },
  },
  warnColossusCry: {
    variants: 1,
    gain: 1,
    echo: 0.8,
    make: (r) =>
      blend(
        1,
        [giant(r, 0.96, (t) => 40 + t * 70, 0.9, 1.2), 1.5],
        [
          swell(
            blaze(r, 0.9, (u) => 300 + u * 900),
            0.95,
            1.7,
          ),
          0.9,
        ],
      ),
  },

  // ---- Blows
  handFalls: {
    variants: 3,
    gain: 0.8,
    echo: 0.35,
    make: (r) =>
      blend(
        0.4,
        [whoosh(r, 0.34, 140, 900, 0.75, 1.8), 2],
        [
          swell(
            blaze(r, 0.3, (u) => 800 - u * 300),
            0.6,
            1.5,
          ),
          0.7,
        ],
      ),
  },
  /** A hand as large as a cart hits the rock. */
  handLands: {
    variants: 3,
    gain: 1,
    echo: 0.6,
    make: (r) =>
      drive(
        blend(
          1.5,
          [thud(0.95, 140, 36, 0.8), 2.5],
          [filter(whiteNoise(0.34, r), 'low', (t) => 1700 * Math.exp(-t * 11) + 120), 1.2],
          [rubble(r, 1.3, 40, 260, 2300), 1.1, 0.02],
          [boiler(r, 0.9, 98, 0.7), 0.6],
          [bubbles(r, 0.9, 12, 90, 420), 0.6, 0.15],
        ),
        1.9,
      ),
  },
  handSweeps: {
    variants: 2,
    gain: 0.95,
    echo: 0.5,
    make: (r) =>
      drive(
        blend(
          1.2,
          [swell(grind(r, 1.16, 420, 820), 0.35, 0.9), 2.2],
          [whoosh(r, 1, 160, 1100, 0.4, 1.6), 1.6],
          [
            swell(
              blaze(r, 1.1, (u) => 900 - u * 300),
              0.35,
              1,
            ),
            1,
          ],
        ),
        1.5,
      ),
  },
  handsMeet: {
    variants: 1,
    gain: 1,
    echo: 0.7,
    make: (r) =>
      drive(
        blend(
          1.7,
          [whoosh(r, 0.2, 200, 1200, 0.8, 1.6), 1.6],
          [thud(0.9, 170, 40, 0.75), 2.4, 0.12],
          [boiler(r, 1.3, 131, 1.1), 0.9, 0.12],
          [click(r, 700, 0.07), 1.4, 0.12],
          [rubble(r, 1.3, 36, 400, 2600), 1, 0.15],
        ),
        1.9,
      ),
  },
  /** The hand comes loose again. */
  handLifts: {
    variants: 2,
    gain: 0.7,
    echo: 0.4,
    make: (r) =>
      blend(
        0.8,
        [swell(grind(r, 0.7, 280, 900), 0.4, 1), 1.5],
        [rubble(r, 0.7, 18, 500, 2300), 0.9, 0.05],
        [bubbles(r, 0.5, 8, 120, 420), 0.7],
      ),
  },
  spitsFire: {
    variants: 2,
    gain: 1,
    echo: 0.5,
    make: (r) =>
      drive(
        blend(
          1.1,
          [
            swell(
              blaze(r, 1.05, (u) => 2200 - u * 1500, 1.1),
              0.12,
              1.1,
            ),
            2.2,
          ],
          [thud(0.4, 150, 50, 0.32), 1.6],
          [giant(r, 0.8, (t) => 120 - t * 60, 0.15, 1.3), 0.9],
        ),
        1.6,
      ),
  },
  wallBurns: {
    variants: 1,
    gain: 0.95,
    echo: 0.5,
    make: (r) =>
      // A wall of fire that comes closer
      drive(
        blend(
          2.6,
          [
            swell(
              blaze(r, 2.56, (u) => 500 + Math.sin(u * 3.1) * 900, 1.2),
              0.4,
              0.8,
            ),
            2,
          ],
          [crackle(r, 2.4, 60), 0.6, 0.1],
          [thud(0.5, 120, 46, 0.4), 1.4],
        ),
        1.4,
      ),
  },
  novaBursts: {
    variants: 1,
    gain: 1,
    echo: 0.8,
    make: (r) =>
      drive(
        blend(
          3,
          [thud(1.4, 160, 32, 1.2), 2.8],
          [filter(whiteNoise(0.7, r), 'low', (t) => 4200 * Math.exp(-t * 6) + 120), 1.7],
          [
            swell(
              blaze(r, 2.8, (u) => 2600 * (1 - u) ** 1.6 + 160, 1.4),
              0.04,
              1.3,
            ),
            2.4,
          ],
          [boiler(r, 2, 82, 1.7), 0.7],
          [rubble(r, 2.6, 50, 260, 2400), 0.7, 0.3],
        ),
        1.9,
      ),
  },
  colossusCries: {
    variants: 1,
    gain: 1,
    echo: 0.9,
    make: (r) =>
      drive(
        blend(
          2.4,
          [giant(r, 2.3, (t) => 104 - t * 26 + Math.sin(t * 31) * 7, 0.22, 0.9), 2],
          [giant(r, 2.1, (t) => 156 - t * 36, 0.2, 1), 0.7, 0.03],
          [
            swell(
              blaze(r, 2.2, (u) => 1500 - u * 1100),
              0.15,
              1,
            ),
            1.2,
          ],
        ),
        1.5,
      ),
  },

  // ---- The lake
  lakeSwells: {
    variants: 1,
    gain: 0.8,
    echo: 0.5,
    make: (r) =>
      blend(
        2.1,
        [bubbles(r, 2, 60, 50, 380), 1.5],
        [
          swell(
            blaze(r, 2, (u) => 140 + u * 420, 1.3),
            0.95,
            1.5,
          ),
          1.6,
        ],
        [creak(r, 1.8, 420, 1300), 0.6],
      ),
  },
  lakeRises: {
    variants: 1,
    gain: 1,
    echo: 0.6,
    make: (r) =>
      drive(
        blend(
          2.2,
          [thud(0.9, 120, 34, 0.75), 2],
          [
            swell(
              blaze(r, 2.1, (u) => 260 + Math.sin(u * 3.1) * 900, 1.4),
              0.25,
              1,
            ),
            2,
          ],
          [bubbles(r, 2, 44, 60, 520), 1],
          [pluck(steam(r, 1.6, 2200, 1200), 0.08, 1.4), 0.5, 0.1],
        ),
        1.5,
      ),
  },
  lakeFalls: {
    variants: 1,
    gain: 0.7,
    echo: 0.5,
    make: (r) =>
      blend(
        1.6,
        [
          swell(
            blaze(r, 1.5, (u) => 800 - u * 620, 1.4),
            0.15,
            1.2,
          ),
          1.5,
        ],
        [bubbles(r, 1.4, 24, 60, 300), 1],
        [pluck(steam(r, 1.5, 3000, 1500), 0.05, 1.3), 0.6],
      ),
  },

  // ---- The course of the fight
  colossusStart: {
    variants: 1,
    gain: 1,
    echo: 0.85,
    make: (r) =>
      // The lake opens, two hands find the rock, and an old boiler catches fire again
      drive(
        blend(
          4.2,
          [bubbles(r, 1.8, 50, 45, 360), 1.3],
          [
            swell(
              blaze(r, 4, (u) => 160 + Math.sin(u * 3.1) * 1300, 1.3),
              0.55,
              1,
            ),
            1.7,
          ],
          [thud(0.9, 130, 36, 0.75), 2.2, 0.75],
          [rubble(r, 0.9, 24, 300, 2200), 0.8, 0.77],
          [thud(0.9, 120, 34, 0.75), 2.2, 1.15],
          [rubble(r, 0.9, 24, 300, 2200), 0.8, 1.17],
          [boiler(r, 1.6, 98, 1.3), 0.8, 1.8],
          [giant(r, 2.2, (t) => 62 + Math.sin(Math.min(1, t) * 1.57) * 48 - t * 6, 0.35, 1), 2.1, 1.9],
        ),
        1.5,
      ),
  },
  /** One of its three fires goes out. */
  coreGoesOut: {
    variants: 1,
    gain: 1,
    echo: 0.7,
    make: (r) =>
      drive(
        blend(
          1.9,
          [boiler(r, 1.6, 262, 1.3), 1.2],
          [boiler(r, 1.4, 175, 1.2), 0.8, 0.02],
          [thud(0.5, 200, 60, 0.4), 1.6],
          [pluck(steam(r, 1.8, 3400, 1300), 0.02, 1.5), 0.8, 0.06],
          [giant(r, 1.1, (t) => 190 - t * 96, 0.12, 1.2), 0.9, 0.08],
        ),
        1.4,
      ),
  },
  /** Its hands give way, and it falls with its chest onto the platform. */
  colossusDrops: {
    variants: 1,
    gain: 1,
    echo: 0.75,
    make: (r) =>
      drive(
        blend(
          2.4,
          [giant(r, 0.7, (t) => 130 - t * 120, 0.2, 1.1), 1.2],
          [thud(1.2, 130, 32, 1), 2.8, 0.38],
          [boiler(r, 1.7, 87, 1.4), 1, 0.38],
          [rubble(r, 1.8, 60, 240, 2300), 1.2, 0.4],
          [pluck(steam(r, 1.8, 2600, 1300), 0.03, 1.5), 0.5, 0.5],
        ),
        1.8,
      ),
  },
  colossusFalls: {
    variants: 1,
    gain: 1,
    echo: 0.9,
    make: (r) => {
      // The last breath of a machine. Then the lake grows cold and cracks from shore to shore
      const out = blend(
        6,
        [giant(r, 2.6, (t) => 108 - t * 30, 0.12, 1.1), 1.8],
        [
          swell(
            blaze(r, 3.2, (u) => 1700 * (1 - u) + 140, 1.2),
            0.08,
            1.2,
          ),
          1.4,
        ],
        [thud(1.2, 120, 30, 1), 2.4, 1.5],
        [rubble(r, 2.4, 70, 220, 2000), 1.1, 1.5],
        [pluck(steam(r, 3.6, 3600, 1100), 0.3, 3.2), 0.7, 1.8],
        [boiler(r, 2.6, 73, 2.3), 1, 1.5],
      );
      for (let i = 0; i < 9; i++) {
        const f = 500 + r() * 900;
        mix(
          out,
          pluck(
            tone(0.7, (t) => 90 + f * Math.exp(-t * 12)),
            0.002,
            0.55,
          ),
          0.5,
          2.7 + i * 0.3 + r() * 0.12,
        );
      }
      // Four iron rings, as if somebody had put down a heavy tool for good
      for (const [i, f] of [146.8, 116.5, 98, 73.4].entries())
        mix(out, pluck(ring(2, f, BELL, 1.8, r, 0.5), 0.004, 1.8), 0.6, 2.4 + i * 0.5);
      return drive(out, 1.3);
    },
  },
} satisfies Record<string, SoundDef>;
