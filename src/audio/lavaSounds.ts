import { drive, filter, mix, pluck, ring, silence, swell, tone, whiteNoise } from './dsp.ts';
import { blaze, blend, bubbles, crackle, grind, growl, steam } from './fireParts.ts';
import { BELL, chime, click, creak, rubble, type SoundDef, STEEL, thud, voice, whoosh } from './parts.ts';

/** Everything that is heard in the Lava Chambers and nowhere else. The Colossus has its own file. */
export const LAVA_SOUNDS = {
  // ---- Warnings
  warnSwell: {
    variants: 3,
    gain: 0.7,
    echo: 0.25,
    make: (r) => {
      // A kettle that is about to burst: it bubbles faster and whistles higher
      const out = silence(0.8);
      let at = 0;
      for (let i = 0; at < 0.7; i++) {
        mix(
          out,
          pluck(
            tone(0.08, (t) => (260 + i * 46) * (1 + t * 11)),
            0.003,
            0.05,
          ),
          0.8,
          at,
        );
        at += 0.12 * 0.87 ** i + 0.018;
      }
      mix(
        out,
        swell(
          tone(0.78, (t) => 620 + t * t * 2100 + Math.sin(t * 160) * 26),
          0.95,
          2.4,
        ),
        0.5,
      );
      return blend(0.8, [out, 1], [swell(steam(r, 0.78, 1800, 5200), 0.96, 2.6), 0.5]);
    },
  },
  warnDart: {
    variants: 2,
    gain: 0.75,
    echo: 0.3,
    make: (r) =>
      // Claws find a hold, coals in the throat begin to glow
      blend(
        0.76,
        [
          swell(
            growl(r, 0.74, (t) => 118 + t * 96, 520, 1500, 24),
            0.9,
            1.5,
          ),
          1.2,
        ],
        [
          swell(
            blaze(r, 0.7, (u) => 500 + u * 2400),
            0.95,
            2,
          ),
          0.8,
        ],
        [crackle(r, 0.6, 14, 1400), 0.5, 0.05],
      ),
  },
  warnTail: {
    variants: 2,
    gain: 0.65,
    echo: 0.25,
    make: (r) =>
      // A rattle of slag plates along the tail, then it swings back
      blend(
        0.76,
        [creak(r, 0.5, 1500, 700), 0.9],
        [grind(r, 0.42, 900, 480), 0.8, 0.06],
        [whoosh(r, 0.42, 260, 1300, 0.85, 0.8), 1.2, 0.3],
      ),
  },
  warnBite: {
    variants: 3,
    gain: 0.6,
    echo: 0.2,
    make: (r) =>
      blend(
        0.44,
        [
          swell(
            growl(r, 0.42, (t) => 190 - t * 90, 700, 1900, 34),
            0.7,
            1.5,
          ),
          1.2,
        ],
        [swell(steam(r, 0.36, 2400, 4200), 0.8, 1.6), 0.45, 0.04],
      ),
  },
  warnFan: {
    variants: 2,
    gain: 0.75,
    echo: 0.4,
    make: (r) =>
      // Fire is drawn out of the air into two hands, with a laugh behind it
      blend(
        0.98,
        [
          swell(
            blaze(r, 0.95, (u) => 380 + u * u * 3600, 0.5),
            0.94,
            1.8,
          ),
          1.2,
        ],
        [
          swell(
            voice(r, 0.86, (t) => 210 + Math.sin(t * 34) * 44 + t * 90, 900, 2100, 0.01),
            0.75,
            1.4,
          ),
          0.75,
          0.06,
        ],
        [swell(ring(0.9, 740, BELL, 3, r, 0.5), 0.95, 2.4), 0.4],
      ),
  },
  warnHoundLeap: {
    variants: 3,
    gain: 0.7,
    echo: 0.3,
    make: (r) =>
      // The growl of a dog that has made up its mind
      blend(
        0.74,
        [
          swell(
            growl(r, 0.72, (t) => 84 + t * t * 190, 430, 1250, 29),
            0.88,
            1.2,
          ),
          1.4,
        ],
        [grind(r, 0.2, 1500, 2300), 0.5, 0.42],
      ),
  },
  warnSnap: {
    variants: 3,
    gain: 0.5,
    echo: 0.2,
    make: (r) =>
      blend(
        0.42,
        [
          swell(
            growl(r, 0.3, (t) => 150 + t * 210, 640, 1700, 38),
            0.6,
            1.4,
          ),
          1.2,
        ],
        [click(r, 2100, 0.03), 0.8, 0.31],
        [click(r, 1700, 0.03), 0.7, 0.36],
      ),
  },
  warnSlagSlam: {
    variants: 2,
    gain: 0.95,
    echo: 0.45,
    make: (r) => {
      // Tons of rock are lifted. Inside, the draught pulls at the furnace
      const out = blend(
        1.12,
        [swell(grind(r, 1.05, 240, 760), 0.85, 1.1), 1.7],
        [
          swell(
            voice(r, 1.05, (t) => 58 + t * 32, 260, 640, 0.012),
            0.9,
            1.5,
          ),
          1.5,
        ],
        [
          swell(
            blaze(r, 1, (u) => 260 + u * 900),
            0.95,
            2,
          ),
          0.9,
        ],
        [rubble(r, 0.8, 12, 500, 1900), 0.6, 0.1],
      );
      return drive(out, 1.4);
    },
  },
  warnLump: {
    variants: 2,
    gain: 0.9,
    echo: 0.4,
    make: (r) =>
      // It reaches into its own furnace
      drive(
        blend(
          1.02,
          [pluck(ring(0.7, 196, STEEL, 0.5, r, 0.6), 0.001, 0.5), 0.8],
          [bubbles(r, 0.8, 16, 90, 420), 1.1, 0.12],
          [swell(grind(r, 0.9, 700, 260), 0.8, 1.2), 1.1, 0.06],
          [
            swell(
              voice(r, 0.9, (t) => 92 - t * 26, 300, 760, 0.01),
              0.75,
              1.6,
            ),
            1,
            0.08,
          ],
        ),
        1.4,
      ),
  },
  warnSlagWhirl: {
    variants: 2,
    gain: 0.9,
    echo: 0.4,
    make: (r) => {
      // The upper half begins to turn, once, twice, faster
      const out = silence(0.98);
      let at = 0;
      for (const gap of [0.32, 0.25, 0.19, 0.15]) {
        mix(out, swell(grind(r, gap + 0.06, 300 + at * 500, 700 + at * 700), 0.6, 1), 1.5, at);
        mix(out, thud(0.14, 120, 66, 0.1), 0.8, at);
        at += gap;
      }
      return drive(out, 1.4);
    },
  },
  warnKindle: {
    variants: 2,
    gain: 0.55,
    echo: 0.55,
    make: (r) =>
      // A short prayer, three notes
      blend(
        0.92,
        ...[196, 233, 294].map(
          (f, i) =>
            [
              swell(
                voice(r, 0.42, () => f, 620, 1150, 0.004),
                0.4,
                1.1,
              ),
              0.9,
              i * 0.22,
            ] as const,
        ),
        [
          swell(
            blaze(r, 0.8, (u) => 900 + u * 1700, 0.3),
            0.9,
            1.8,
          ),
          0.4,
          0.08,
        ],
      ),
  },
  warnRaise: {
    variants: 1,
    gain: 0.8,
    echo: 0.7,
    make: (r) => {
      // A long chant in fifths that climbs. Whoever hears it to the end has to fight again
      const out = silence(2.34);
      for (const [i, f] of [98, 116.5, 130.8, 147].entries())
        for (const [k, g] of [
          [1, 1],
          [1.5, 0.6],
        ])
          mix(
            out,
            swell(
              voice(r, 0.86, () => f * k, 520, 1040, 0.004),
              0.45,
              0.9,
            ),
            g,
            i * 0.48,
          );
      mix(
        out,
        swell(
          blaze(r, 2.3, (u) => 300 + u * 1800, 0.6),
          0.97,
          2,
        ),
        1,
      );
      for (let i = 0; i < 5; i++) mix(out, thud(0.3, 110, 55, 0.24), 0.9, i * 0.48);
      return out;
    },
  },
  warnEmberRing: {
    variants: 2,
    gain: 0.75,
    echo: 0.4,
    make: (r) =>
      blend(
        0.88,
        [chime(r, [392, 466, 554, 659], 0.15, 0.4), 0.7],
        [
          swell(
            blaze(r, 0.86, (u) => 500 + u * 3000),
            0.96,
            2.2,
          ),
          1.3,
        ],
      ),
  },

  // ---- Blows and what comes of them
  dartRun: {
    variants: 2,
    gain: 0.7,
    echo: 0.3,
    make: (r) =>
      blend(
        0.62,
        [whoosh(r, 0.5, 420, 2300, 0.25, 0.9), 1.6],
        [
          swell(
            blaze(r, 0.58, (u) => 1500 - u * 800),
            0.2,
            1.2,
          ),
          1.2,
        ],
        [crackle(r, 0.5, 18), 0.5, 0.06],
      ),
  },
  jawsShut: {
    variants: 3,
    gain: 0.6,
    echo: 0.2,
    make: (r) =>
      blend(
        0.24,
        [whoosh(r, 0.12, 700, 2600, 0.5, 0.5), 1],
        [click(r, 1300, 0.05), 1.1, 0.07],
        [thud(0.12, 260, 130, 0.09), 0.8, 0.07],
      ),
  },
  fanThrown: {
    variants: 2,
    gain: 0.8,
    echo: 0.4,
    make: (r) =>
      blend(0.7, ...[0, 0.05, 0.1].map((t) => [whoosh(r, 0.42, 320, 2100, 0.2, 1), 1.1, t] as const), [
        swell(
          blaze(r, 0.6, (u) => 1500 - u * 900),
          0.15,
          1.3,
        ),
        1.2,
        0.03,
      ]),
  },
  slagSlam: {
    variants: 2,
    gain: 1,
    echo: 0.5,
    make: (r) =>
      drive(
        blend(
          1,
          [thud(0.7, 150, 42, 0.55), 2.2],
          [grind(r, 0.3, 500, 220), 1.1],
          [rubble(r, 0.8, 26, 300, 2200), 1, 0.02],
          [
            swell(
              blaze(r, 0.8, (u) => 1100 - u * 700),
              0.08,
              1.5,
            ),
            1,
            0.02,
          ],
        ),
        1.7,
      ),
  },
  lumpThrown: {
    variants: 2,
    gain: 0.8,
    echo: 0.4,
    make: (r) =>
      blend(
        0.6,
        [whoosh(r, 0.5, 180, 900, 0.25, 1.4), 1.6],
        [grind(r, 0.16, 800, 300), 0.8],
        [bubbles(r, 0.4, 6, 120, 420), 0.6, 0.08],
      ),
  },
  lumpLands: {
    variants: 2,
    gain: 0.95,
    echo: 0.45,
    make: (r) =>
      drive(
        blend(
          1.1,
          [thud(0.5, 170, 50, 0.4), 1.9],
          [filter(whiteNoise(0.3, r), 'low', (t) => 1500 * Math.exp(-t * 9) + 160), 0.9],
          [bubbles(r, 0.9, 18, 80, 460), 0.9, 0.05],
          [pluck(steam(r, 0.9, 2600, 1400), 0.01, 0.8), 0.45, 0.04],
        ),
        1.5,
      ),
  },
  kindled: {
    variants: 2,
    gain: 0.65,
    echo: 0.45,
    make: (r) =>
      blend(
        0.8,
        [
          swell(
            blaze(r, 0.75, (u) => 700 + u * 1200),
            0.2,
            1.4,
          ),
          1.4,
        ],
        [chime(r, [294, 392], 0.08, 0.5), 0.6],
      ),
  },
  raised: {
    variants: 1,
    gain: 0.95,
    echo: 0.6,
    make: (r) =>
      drive(
        blend(
          1.6,
          [rubble(r, 1.1, 34, 260, 1500), 1.1],
          [
            swell(
              blaze(r, 1.5, (u) => 380 + Math.sin(u * 3.1) * 1500),
              0.45,
              1.2,
            ),
            1.5,
          ],
          [
            swell(
              voice(r, 1.1, (t) => 150 - t * 60, 480, 1100, 0.02),
              0.4,
              1.4,
            ),
            0.9,
            0.2,
          ],
          [thud(0.5, 130, 46, 0.4), 1.4, 0.05],
        ),
        1.4,
      ),
  },
  emberBlast: {
    variants: 2,
    gain: 0.9,
    echo: 0.45,
    make: (r) =>
      drive(
        blend(
          0.95,
          [thud(0.4, 180, 58, 0.3), 1.4],
          [
            swell(
              blaze(r, 0.9, (u) => 2000 - u * 1500),
              0.07,
              1.3,
            ),
            2,
          ],
          [crackle(r, 0.85, 30), 0.6, 0.05],
        ),
        1.6,
      ),
  },
  tickBursts: {
    variants: 3,
    gain: 0.85,
    echo: 0.4,
    make: (r) =>
      drive(
        blend(
          0.9,
          [thud(0.36, 230, 70, 0.26), 1.7],
          [filter(whiteNoise(0.22, r), 'band', (t) => 1500 * Math.exp(-t * 12) + 240, 0.9), 1.5],
          [bubbles(r, 0.6, 14, 180, 1100), 0.8, 0.04],
          [crackle(r, 0.7, 18), 0.6, 0.04],
        ),
        1.6,
      ),
  },
  blinkAway: {
    variants: 2,
    gain: 0.6,
    echo: 0.45,
    make: (r) =>
      blend(
        0.6,
        [
          swell(
            blaze(r, 0.3, (u) => 700 + u * 3600, 0.4),
            0.9,
            1.8,
          ),
          1.2,
        ],
        [pluck(filter(whiteNoise(0.3, r), 'low', 700), 0.002, 0.2), 1, 0.27],
        [crackle(r, 0.3, 10, 1800), 0.5, 0.28],
      ),
  },
  coreHit: {
    variants: 3,
    gain: 0.75,
    echo: 0.35,
    make: (r) =>
      blend(
        0.6,
        [pluck(ring(0.55, 330, STEEL, 0.4, r, 0.6), 0.001, 0.4), 0.8],
        [
          swell(
            blaze(r, 0.5, (u) => 1900 - u * 1300),
            0.08,
            1.4,
          ),
          1.4,
        ],
        [thud(0.2, 210, 90, 0.14), 1.1],
      ),
  },
  shellHit: {
    variants: 3,
    gain: 0.5,
    echo: 0.25,
    make: (r) =>
      blend(
        0.32,
        [thud(0.18, 300, 150, 0.12), 1.1],
        [click(r, 1500, 0.04), 1],
        [rubble(r, 0.26, 7, 900, 2600), 0.7],
      ),
  },

  // ---- Lava, fire and traps
  scorch: {
    variants: 4,
    gain: 0.5,
    echo: 0.15,
    make: (r) =>
      blend(
        0.34,
        [pluck(steam(r, 0.3, 2600, 1500), 0.004, 0.24), 0.9],
        [crackle(r, 0.26, 8, 1400), 0.8],
        [thud(0.1, 240, 130, 0.08), 0.5],
      ),
  },
  clothesBurn: {
    variants: 2,
    gain: 0.7,
    echo: 0.3,
    make: (r) =>
      blend(
        0.8,
        [
          swell(
            blaze(r, 0.76, (u) => 600 + Math.sin(u * 3.1) * 1900),
            0.3,
            1.2,
          ),
          1.5,
        ],
        [crackle(r, 0.7, 18), 0.5, 0.08],
      ),
  },
  clothesOut: {
    variants: 2,
    gain: 0.55,
    echo: 0.25,
    make: (r) =>
      blend(
        0.5,
        [pluck(steam(r, 0.48, 1500, 4600), 0.02, 0.42), 1],
        [whoosh(r, 0.24, 500, 1500, 0.3, 0.8), 0.8],
      ),
  },
  lavaHiss: {
    variants: 3,
    gain: 0.75,
    echo: 0.3,
    make: (r) =>
      blend(
        0.9,
        [pluck(steam(r, 0.88, 1800, 3400), 0.01, 0.75), 1],
        [bubbles(r, 0.7, 12, 90, 480), 1, 0.03],
        [thud(0.2, 170, 80, 0.14), 0.8],
      ),
  },
  fireLives: {
    variants: 2,
    gain: 0.5,
    echo: 0.3,
    make: (r) =>
      blend(
        0.7,
        [
          swell(
            blaze(r, 0.66, (u) => 420 + Math.sin(u * 3.1) * 1300),
            0.18,
            1.3,
          ),
          1.4,
        ],
        [crackle(r, 0.6, 12), 0.5, 0.1],
      ),
  },
  /** A fireball bursts on stone. */
  fireballEnds: {
    variants: 3,
    gain: 0.5,
    echo: 0.3,
    make: (r) =>
      blend(
        0.42,
        [
          swell(
            blaze(r, 0.38, (u) => 1900 - u * 1400),
            0.06,
            1.4,
          ),
          1.5,
        ],
        [thud(0.16, 210, 90, 0.12), 0.9],
        [crackle(r, 0.34, 10), 0.6, 0.02],
      ),
  },
  jetWarn: {
    variants: 2,
    gain: 0.5,
    echo: 0.35,
    make: (r) =>
      // Gas streams out, a spark ticks
      blend(
        0.9,
        [swell(steam(r, 0.88, 2200, 4400), 0.95, 1.6), 0.9],
        [click(r, 2600, 0.02), 0.9, 0.3],
        [click(r, 2600, 0.02), 0.9, 0.52],
        [click(r, 2900, 0.02), 1, 0.7],
      ),
  },
  jetBlow: {
    variants: 2,
    gain: 0.75,
    echo: 0.4,
    make: (r) =>
      drive(
        blend(
          1.5,
          [
            swell(
              blaze(r, 1.45, (u) => 1700 - u * 900),
              0.1,
              0.9,
            ),
            1.6,
          ],
          [thud(0.24, 150, 60, 0.18), 1.1],
        ),
        1.4,
      ),
  },
  geyserWarn: {
    variants: 2,
    gain: 0.75,
    echo: 0.4,
    make: (r) => {
      // Bubbles, slow and deep, then more and more of them
      const out = silence(1.3);
      let at = 0;
      while (at < 1.15) {
        const f = 70 + r() * 150 + at * 160;
        mix(
          out,
          pluck(
            tone(0.2, (t) => f * (1 + t * 7)),
            0.008,
            0.14,
          ),
          0.7 + at * 0.4,
          at,
        );
        at += (0.13 - at * 0.08) * (0.6 + r() * 0.8);
      }
      return blend(
        1.3,
        [out, 1],
        [
          swell(
            blaze(r, 1.26, (u) => 180 + u * 700),
            0.96,
            2.2,
          ),
          1.2,
        ],
      );
    },
  },
  geyserBlow: {
    variants: 2,
    gain: 1,
    echo: 0.55,
    make: (r) =>
      drive(
        blend(
          1.8,
          [thud(0.8, 130, 40, 0.65), 2.1],
          [
            swell(
              blaze(r, 1.6, (u) => 1500 - u * 1100),
              0.08,
              1.2,
            ),
            1.9,
          ],
          [bubbles(r, 1.5, 26, 100, 700), 0.8, 0.2],
          [rubble(r, 1.4, 20, 500, 2600), 0.6, 0.3],
        ),
        1.6,
      ),
  },
  slabCracks: {
    variants: 2,
    gain: 0.7,
    echo: 0.35,
    make: (r) =>
      blend(
        0.9,
        [creak(r, 0.8, 900, 420), 1.1],
        [click(r, 900, 0.05), 1],
        [thud(0.2, 200, 90, 0.15), 0.9],
        [rubble(r, 0.7, 9, 700, 2400), 0.7, 0.1],
      ),
  },
  slabSinks: {
    variants: 2,
    gain: 0.75,
    echo: 0.4,
    make: (r) =>
      blend(
        1.2,
        [swell(grind(r, 0.8, 620, 160), 0.3, 1), 1.4],
        [bubbles(r, 1, 20, 80, 420), 1, 0.16],
        [pluck(steam(r, 1, 2400, 1300), 0.05, 0.9), 0.5, 0.15],
      ),
  },
  slabRises: {
    variants: 1,
    gain: 0.45,
    echo: 0.35,
    make: (r) =>
      blend(
        0.9,
        [swell(grind(r, 0.8, 200, 560), 0.6, 1), 1.3],
        [bubbles(r, 0.6, 8, 90, 300), 0.8],
        [thud(0.2, 140, 70, 0.15), 1, 0.68],
      ),
  },

  // ---- Pieces from the fire
  bladeGlows: {
    variants: 1,
    gain: 0.4,
    echo: 0.35,
    make: (r) =>
      blend(
        0.7,
        [swell(ring(0.66, 523, BELL, 1.2, r, 0.5), 0.3, 1.3), 1],
        [
          swell(
            blaze(r, 0.5, (u) => 700 + u * 2300, 0.3),
            0.7,
            1.5,
          ),
          0.8,
        ],
      ),
  },
  smelt: {
    variants: 2,
    gain: 0.5,
    echo: 0.35,
    make: (r) =>
      blend(
        0.7,
        [chime(r, [784, 988, 1175], 0.06, 0.4, STEEL), 0.8],
        [
          swell(
            blaze(r, 0.5, (u) => 900 + u * 900, 0.4),
            0.3,
            1.4,
          ),
          0.7,
        ],
      ),
  },
  slagGrows: {
    variants: 1,
    gain: 0.55,
    echo: 0.35,
    make: (r) =>
      blend(
        0.8,
        [swell(grind(r, 0.7, 380, 900), 0.8, 1.2), 1.2],
        [pluck(ring(0.4, 220, STEEL, 0.3, r, 0.5), 0.002, 0.3), 0.7, 0.36],
        [thud(0.2, 170, 90, 0.16), 0.9, 0.36],
      ),
  },

  // ---- From far away
  farLava: {
    variants: 3,
    gain: 0.4,
    echo: 0.9,
    make: (r) =>
      filter(
        blend(
          2.2,
          [bubbles(r, 2, 14, 60, 260), 1.2],
          [
            swell(
              blaze(r, 2, (u) => 200 + Math.sin(u * 3.1) * 420),
              0.4,
              1.3,
            ),
            1,
          ],
        ),
        'low',
        900,
      ),
  },
  farForge: {
    variants: 3,
    gain: 0.34,
    echo: 1,
    make: (r) => {
      // Somewhere below, something still hammers in time
      const out = silence(3);
      const beat = 0.62 + r() * 0.12;
      for (let i = 0; i < 3; i++) {
        mix(
          out,
          pluck(ring(1.1, 147 * (1 + r() * 0.01), STEEL, 0.9, r, 0.5), 0.003, 0.9),
          1 - i * 0.12,
          i * beat,
        );
        mix(out, thud(0.4, 110, 52, 0.3), 0.8, i * beat);
      }
      return filter(out, 'low', 1300);
    },
  },
  farPrayer: {
    variants: 2,
    gain: 0.34,
    echo: 1,
    make: (r) => {
      const out = silence(3.4);
      for (const [i, f] of [147, 131, 147, 110].entries())
        for (const k of [1, 1.5, 2.01])
          mix(
            out,
            swell(
              voice(r, 1.1, () => f * k, 480, 960, 0.003),
              0.45,
              1,
            ),
            0.7 / k,
            i * 0.72,
          );
      return filter(out, 'low', 1500);
    },
  },
} satisfies Record<string, SoundDef>;
