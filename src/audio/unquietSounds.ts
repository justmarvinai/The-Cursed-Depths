import { drive, filter, mix, pluck, ring, silence, swell, tone, whiteNoise } from './dsp.ts';
import { blend } from './fireParts.ts';
import { BELL, chime, GLASS, jingle, rubble, type SoundDef, STEEL, thud, whoosh } from './parts.ts';
import { backwards, dirge, hollowBeat, maw, mirrored, splinters, type Vowel, whispers } from './tombParts.ts';

type Random = () => number;

/** One voice made of many: the spirit speaks with everybody it has ever borrowed. */
function legion(
  r: Random,
  length: number,
  pitch: (t: number) => number,
  vowel: Vowel,
  peak: number,
  sharp = 1.2,
): Float32Array {
  const out = dirge(r, length, pitch, vowel, 0.4);
  mix(
    out,
    dirge(r, length, (t) => pitch(t) * 0.5, 'o', 0.2),
    0.9,
  );
  mix(
    out,
    dirge(r, length, (t) => pitch(t) * 1.498, vowel, 0.3),
    0.45,
  );
  return drive(swell(out, peak, sharp), 1.6);
}

/** The lantern of the man it walks around in. */
const lantern = (r: Random, length: number): Float32Array => swell(jingle(r, length, 3), 0.4, 0.6);

/** The voice, the echoes and the darkness of the Unquiet One, and the peace after it. */
export const UNQUIET_SOUNDS = {
  // ---- Warnings of the borrowed body
  warnBodyCut: {
    variants: 3,
    gain: 0.75,
    echo: 0.35,
    make: (r) =>
      blend(
        0.46,
        [mirrored(r, 0.44, 560, STEEL), 1],
        [backwards(whoosh(r, 0.4, 300, 1700, 0.2, 0.8)), 1],
        [lantern(r, 0.4), 0.3],
      ),
  },
  warnBodyCutAgain: {
    variants: 3,
    gain: 0.72,
    echo: 0.3,
    make: (r) =>
      blend(0.36, [mirrored(r, 0.34, 710, STEEL), 1], [backwards(whoosh(r, 0.32, 380, 2100, 0.2, 0.7)), 1]),
  },
  warnBodyCutLast: {
    variants: 2,
    gain: 0.82,
    echo: 0.35,
    make: (r) =>
      blend(
        0.52,
        [mirrored(r, 0.5, 420, STEEL), 1.1],
        [legion(r, 0.5, (t) => 170 + t * 260, 'a', 0.92), 0.7],
      ),
  },
  warnBodyCleave: {
    variants: 2,
    gain: 0.95,
    echo: 0.45,
    make: (r) =>
      // The man breathes in, and something breathes in with him
      drive(
        blend(
          0.92,
          [legion(r, 0.88, (t) => 98 + t * t * 190, 'o', 0.94, 1.3), 1.1],
          [mirrored(r, 0.9, 260, STEEL), 0.9],
          [backwards(thud(0.6, 190, 60, 0.5)), 0.8, 0.28],
        ),
        1.3,
      ),
  },
  warnBodyPass: {
    variants: 2,
    gain: 0.85,
    echo: 0.45,
    make: (r) =>
      blend(
        0.72,
        [swell(maw(r, 0.7, 240, 1100), 0.95, 1.5), 1.1],
        [legion(r, 0.68, (t) => 220 + t * 340, 'u', 0.93), 0.7],
      ),
  },
  warnBodyPassAgain: {
    variants: 2,
    gain: 0.82,
    echo: 0.4,
    make: (r) =>
      blend(
        0.7,
        [swell(maw(r, 0.68, 330, 1450), 0.95, 1.5), 1.1],
        [legion(r, 0.66, (t) => 280 + t * 420, 'e', 0.93), 0.65],
      ),
  },
  warnBodyDodge: {
    variants: 3,
    gain: 0.55,
    echo: 0.35,
    make: (r) =>
      blend(0.34, [whoosh(r, 0.28, 420, 1900, 0.2, 0.7), 1], [whispers(r, 0.3, 14, 1.2), 0.6, 0.02]),
  },
  warnBodySplinters: {
    variants: 2,
    gain: 0.7,
    echo: 0.45,
    make: (r) => {
      const out = blend(0.62, [swell(splinters(r, 0.58, 12, 900, 2300), 0.9, 1.2), 0.9]);
      for (const [i, f] of [659, 831, 988].entries())
        mix(out, swell(ring(0.58 - i * 0.14, f, GLASS, 1.4, r, 0.4), 0.92, 1.5), 0.7, i * 0.14);
      return out;
    },
  },

  // ---- Warnings of the spirit
  warnSpiritEcho: {
    variants: 2,
    gain: 0.9,
    echo: 0.6,
    make: (r) =>
      // It calls a name, and the name answers
      blend(
        0.7,
        [legion(r, 0.66, (t) => (t < 0.3 ? 294 : 440), 'e', 0.7, 0.9), 1.1],
        [mirrored(r, 0.68, 147, BELL), 1],
      ),
  },
  warnSpiritEchoAgain: {
    variants: 2,
    gain: 0.9,
    echo: 0.6,
    make: (r) =>
      blend(
        0.7,
        [legion(r, 0.66, (t) => (t < 0.3 ? 349 : 523), 'e', 0.7, 0.9), 1.1],
        [mirrored(r, 0.68, 175, BELL), 1],
      ),
  },
  warnSpiritVolley: {
    variants: 2,
    gain: 0.75,
    echo: 0.5,
    make: (r) => {
      const out = blend(0.7, [legion(r, 0.66, (t) => 392 + t * 130, 'u', 0.9), 0.6]);
      for (const [i, f] of [784, 932, 1174, 1396].entries())
        mix(out, swell(ring(0.66 - i * 0.12, f, GLASS, 1.4, r, 0.4), 0.94, 1.6), 0.7, i * 0.12);
      return out;
    },
  },
  warnSpiritWell: {
    variants: 2,
    gain: 0.9,
    echo: 0.55,
    make: (r) =>
      drive(
        blend(
          0.7,
          [legion(r, 0.68, (t) => 196 - t * 130, 'o', 0.85, 1), 1.1],
          [swell(maw(r, 0.68, 130, 420), 0.95, 1.4), 1],
        ),
        1.3,
      ),
  },
  warnDarkClaw: {
    variants: 3,
    gain: 0.82,
    echo: 0.4,
    make: (r) =>
      // Long nails over stone, somewhere in the dark
      blend(
        0.55,
        [
          swell(
            filter(
              tone(0.52, (t) => 1500 + t * 1300 + Math.sin(t * 310) * 130, 'saw'),
              'band',
              2100,
              3,
            ),
            0.9,
            1.3,
          ),
          0.55,
        ],
        [legion(r, 0.52, (t) => 150 + t * 220, 'a', 0.92), 1],
      ),
  },
  warnDarkClawAgain: {
    variants: 2,
    gain: 0.8,
    echo: 0.4,
    make: (r) =>
      blend(
        0.42,
        [
          swell(
            filter(
              tone(0.4, (t) => 1900 + t * 1900 + Math.sin(t * 330) * 150, 'saw'),
              'band',
              2600,
              3,
            ),
            0.9,
            1.3,
          ),
          0.55,
        ],
        [legion(r, 0.4, (t) => 200 + t * 330, 'a', 0.92), 1],
      ),
  },
  warnDarkReap: {
    variants: 2,
    gain: 1,
    echo: 0.5,
    make: (r) =>
      // Everything around it is drawn in
      drive(
        blend(
          0.95,
          [legion(r, 0.92, (t) => 82 + t * t * 160, 'a', 0.95, 1.2), 1.3],
          [swell(maw(r, 0.92, 160, 900), 0.96, 1.5), 1],
          [mirrored(r, 0.92, 208, STEEL), 0.7],
        ),
        1.4,
      ),
  },
  warnDarkSink: {
    variants: 2,
    gain: 0.75,
    echo: 0.55,
    make: (r) =>
      blend(
        0.6,
        [legion(r, 0.56, (t) => 330 - t * 400, 'u', 0.2, 1), 1],
        [swell(whispers(r, 0.56, 16), 0.5, 0.9), 0.8],
      ),
  },
  warnDarkRise: {
    variants: 2,
    gain: 0.95,
    echo: 0.5,
    make: (r) =>
      drive(
        blend(
          0.76,
          [legion(r, 0.74, (t) => 130 + t * 420, 'o', 0.95, 1.2), 1.2],
          [swell(rubble(r, 0.72, 34, 300, 1900), 0.9, 1.1), 1.3],
        ),
        1.3,
      ),
  },
  warnDarkWisps: {
    variants: 2,
    gain: 0.75,
    echo: 0.6,
    make: (r) =>
      blend(
        0.7,
        [swell(whispers(r, 0.68, 20, 1.2), 0.8, 0.9), 1.2],
        [legion(r, 0.66, (t) => 494 + Math.sin(t * 20) * 60, 'u', 0.85), 0.8],
      ),
  },
  warnDarkSnuff: {
    variants: 2,
    gain: 0.95,
    echo: 0.55,
    make: (r) =>
      // It takes a breath as deep as the whole tomb
      drive(
        blend(
          0.95,
          [
            swell(
              filter(whiteNoise(0.92, r), 'band', (t) => 380 + t * t * 2300, 1.3),
              0.95,
              1.5,
            ),
            1.5,
          ],
          [legion(r, 0.9, (t) => 110 + t * 130, 'u', 0.94), 0.8],
        ),
        1.2,
      ),
  },
  warnDarkTear: {
    variants: 2,
    gain: 0.9,
    echo: 0.45,
    make: (r) =>
      drive(
        blend(
          0.7,
          [swell(rubble(r, 0.68, 44, 400, 2600), 0.9, 1), 1.4],
          [legion(r, 0.68, (t) => 233 + t * 300, 'e', 0.93), 0.9],
        ),
        1.3,
      ),
  },
  warnSpiritCry: {
    variants: 1,
    gain: 1,
    echo: 0.65,
    make: (r) =>
      drive(
        blend(
          0.9,
          [legion(r, 0.88, (t) => 146 + t * t * 700, 'a', 0.97, 1.1), 1.3],
          [mirrored(r, 0.88, 146, BELL), 1],
        ),
        1.4,
      ),
  },

  // ---- What it does
  bodyPasses: {
    variants: 2,
    gain: 0.85,
    echo: 0.5,
    make: (r) =>
      drive(
        blend(
          0.7,
          [whoosh(r, 0.5, 240, 2600, 0.3, 1.3), 1.2],
          [legion(r, 0.64, (t) => 620 - t * 600, 'a', 0.1), 0.8],
        ),
        1.3,
      ),
  },
  spiritCalls: {
    variants: 2,
    gain: 0.7,
    echo: 0.7,
    make: (r) => legion(r, 1.1, (t) => 440 - Math.min(1, t * 1.4) * 146, 'e', 0.12, 1),
  },
  spiritSmites: {
    variants: 2,
    gain: 0.95,
    echo: 0.55,
    make: (r) =>
      drive(
        blend(
          0.9,
          [hollowBeat(0.7, 76), 1.3],
          [whoosh(r, 0.36, 260, 1900, 0.15, 1.4), 1],
          [legion(r, 0.8, (t) => 280 - t * 200, 'o', 0.08), 0.8],
        ),
        1.4,
      ),
  },
  darkClaws: {
    variants: 3,
    gain: 0.85,
    echo: 0.4,
    make: (r) =>
      drive(
        blend(
          0.46,
          [whoosh(r, 0.32, 320, 2800, 0.3, 1.2), 1.2],
          [whoosh(r, 0.26, 700, 3600, 0.4, 0.4), 0.6, 0.05],
          [thud(0.24, 230, 90, 0.18), 0.8, 0.06],
        ),
        1.4,
      ),
  },
  darkReaps: {
    variants: 2,
    gain: 1,
    echo: 0.55,
    make: (r) =>
      drive(
        blend(
          1.2,
          [whoosh(r, 0.6, 150, 2100, 0.3, 1.8), 1.4],
          [hollowBeat(0.8, 66), 1.2, 0.05],
          [legion(r, 1.1, (t) => 360 - t * 210, 'a', 0.08), 1.1],
        ),
        1.6,
      ),
  },
  darkRises: {
    variants: 2,
    gain: 1,
    echo: 0.5,
    make: (r) =>
      drive(
        blend(
          1,
          [thud(0.5, 220, 58, 0.42), 1.3],
          [rubble(r, 0.8, 44, 240, 1900), 1.3],
          [legion(r, 0.9, (t) => 560 - t * 380, 'a', 0.07), 1],
        ),
        1.5,
      ),
  },
  windSnuffs: {
    variants: 1,
    gain: 1,
    echo: 0.7,
    make: (r) =>
      // A wind that blows out every light
      drive(
        blend(
          1.6,
          [
            swell(
              filter(whiteNoise(1.55, r), 'band', (t) => 2400 * Math.exp(-t * 2) + 240, 1.1),
              0.1,
              0.9,
            ),
            1.6,
          ],
          [legion(r, 1.4, (t) => 240 - t * 90, 'u', 0.1), 0.8],
          [thud(0.5, 170, 60, 0.4), 0.8],
        ),
        1.4,
      ),
  },
  spiritCries: {
    variants: 1,
    gain: 1,
    echo: 0.75,
    make: (r) =>
      drive(
        blend(
          2,
          [legion(r, 1.95, (t) => 700 - t * 170 + Math.sin(t * 34) * 24, 'a', 0.08, 0.9), 1.3],
          [legion(r, 1.8, (t) => 524 - t * 120, 'e', 0.1, 1), 0.8],
          [hollowBeat(0.9, 62), 1.1],
        ),
        1.7,
      ),
  },

  // ---- Those who come back for one blow
  echoComes: {
    variants: 2,
    gain: 0.75,
    echo: 0.7,
    make: (r) =>
      blend(
        0.8,
        [mirrored(r, 0.76, 220, BELL), 1.1],
        [swell(maw(r, 0.76, 200, 700), 0.95, 1.4), 0.7],
        [swell(whispers(r, 0.7, 10), 0.8, 1), 0.5],
      ),
  },
  echoBlow: {
    variants: 2,
    gain: 0.6,
    echo: 0.7,
    make: (r) =>
      // Lies over the blow itself: this one is not really here
      blend(
        0.9,
        [pluck(ring(0.86, 220, BELL, 0.8, r, 0.5), 0.001, 0.7), 1],
        [splinters(r, 0.5, 10, 1100, 2900), 0.4],
      ),
  },
  echoShatters: {
    variants: 2,
    gain: 0.95,
    echo: 0.6,
    make: (r) =>
      drive(
        blend(
          1.3,
          [splinters(r, 0.9, 40, 700, 3300), 1.4],
          [pluck(ring(1.25, 440, GLASS, 1.1, r, 0.6), 0.001, 1), 1],
          [thud(0.36, 230, 90, 0.3), 0.9],
          [dirge(r, 1.1, () => 294, 'o', 0.2), 0.3, 0.1],
        ),
        1.3,
      ),
  },

  // ---- The course of the fight
  unquietStart: {
    variants: 1,
    gain: 1,
    echo: 0.7,
    make: (r) =>
      // Somebody hums four notes in the dark. The fifth one is not from a person
      drive(
        blend(
          3.4,
          [dirge(r, 0.62, () => 294, 'u', 0.15), 0.5],
          [dirge(r, 0.34, () => 220, 'u', 0.15), 0.5, 0.66],
          [dirge(r, 0.46, () => 233, 'u', 0.15), 0.5, 1.02],
          [dirge(r, 0.4, () => 220, 'u', 0.15), 0.5, 1.5],
          [legion(r, 1.4, (t) => 156 - t * 26, 'a', 0.12, 0.9), 1.6, 1.92],
          [hollowBeat(1.1, 58), 1.3, 1.92],
        ),
        1.4,
      ),
  },
  unquietPhase: {
    variants: 1,
    gain: 1,
    echo: 0.7,
    make: (r) =>
      drive(
        blend(
          2.3,
          [hollowBeat(1, 60), 1.4],
          [legion(r, 2.2, (t) => 330 - t * 60 + Math.sin(t * 28) * 14, 'a', 0.12, 0.9), 1.3],
          [backwards(pluck(ring(1.2, 147, BELL, 1.4, r, 0.5), 0.001, 1.2)), 0.7, 0.9],
        ),
        1.5,
      ),
  },
  huskFalls: {
    variants: 1,
    gain: 0.95,
    echo: 0.6,
    make: (r) =>
      // A man falls down, his lantern rolls away, and something stays standing
      blend(
        1.9,
        [thud(0.3, 170, 70, 0.24), 1.1, 0.22],
        [rubble(r, 0.3, 8, 300, 1200), 0.5, 0.24],
        [jingle(r, 0.9, 7), 0.6, 0.3],
        [legion(r, 1.8, (t) => 180 + t * 170, 'u', 0.6, 1), 1],
      ),
  },
  spiritOpens: {
    variants: 1,
    gain: 0.95,
    echo: 0.6,
    make: (r) =>
      // Too many echoes are gone, it falls out of the air
      drive(
        blend(
          1.4,
          [legion(r, 0.8, (t) => 520 * Math.exp(-t * 1.7) + 60, 'a', 0.06), 1.2],
          [thud(0.5, 200, 60, 0.42), 1.3, 0.42],
          [splinters(r, 0.7, 18, 900, 2600), 0.7, 0.42],
        ),
        1.4,
      ),
  },
  spiritDazed: {
    variants: 1,
    gain: 0.8,
    echo: 0.6,
    make: (r) => legion(r, 1.3, (t) => 260 - t * 90 + Math.sin(t * 40) * 26, 'o', 0.15, 0.9),
  },
  unquietFalls: {
    variants: 1,
    gain: 1,
    echo: 0.8,
    make: (r) =>
      // All voices it has ever had, one after the other, and each of them is let go
      drive(
        blend(
          3.8,
          [hollowBeat(1, 56), 1.2],
          [legion(r, 1.4, (t) => 620 - t * 260, 'a', 0.06, 0.9), 1.2],
          [dirge(r, 1.3, (t) => 440 - t * 70, 'e', 0.3), 0.55, 0.9],
          [dirge(r, 1.3, (t) => 330 - t * 40, 'o', 0.3), 0.5, 1.5],
          [
            swell(
              dirge(r, 1.6, (t) => 247 - t * 14, 'u', 0.35),
              0.2,
              1.2,
            ),
            0.7,
            2.1,
          ],
        ),
        1.3,
      ),
  },

  // ---- The four seals
  ritualBegins: {
    variants: 1,
    gain: 0.85,
    echo: 0.8,
    make: (r) =>
      // Four stones begin to hum
      blend(
        2.6,
        [chime(r, [147, 220, 294, 440], 0.28, 1.4), 1.2],
        [
          swell(
            dirge(r, 2.4, () => 147, 'o', 0.15),
            0.6,
            1,
          ),
          0.6,
        ],
      ),
  },
  sealTouched: {
    variants: 1,
    gain: 0.7,
    echo: 0.7,
    make: (r) =>
      // It grows as long as the hand stays there
      blend(
        1.5,
        [
          swell(
            dirge(r, 1.45, () => 294, 'o', 0.12),
            0.8,
            1,
          ),
          0.8,
        ],
        [swell(ring(1.45, 588, BELL, 6, r, 0.4), 0.9, 1.3), 0.7],
      ),
  },
  sealLost: {
    variants: 1,
    gain: 0.75,
    echo: 0.5,
    make: (r) =>
      blend(
        0.7,
        [
          swell(
            dirge(r, 0.66, (t) => 294 - t * 190, 'o', 0.4),
            0.06,
            1.1,
          ),
          1,
        ],
        [thud(0.24, 190, 90, 0.2), 0.8],
      ),
  },
  sealSet: {
    variants: 1,
    gain: 1,
    echo: 0.85,
    make: (r) =>
      // Stone closes, and a bell answers that is not cracked
      drive(
        blend(
          3,
          [thud(0.5, 170, 58, 0.44), 1.4],
          [rubble(r, 0.4, 12, 260, 1300), 0.7],
          [pluck(ring(2.9, 294, BELL, 2.7, r, 0.55), 0.002, 2.5), 1.3, 0.05],
          [
            swell(
              dirge(r, 1.8, () => 440, 'o', 0.12),
              0.2,
              1.1,
            ),
            0.4,
            0.1,
          ],
        ),
        1.2,
      ),
  },
  peaceComes: {
    variants: 1,
    gain: 0.9,
    echo: 1,
    make: (r) => {
      // The breath that the mountain has been holding for a year
      const out = silence(6);
      mix(
        out,
        swell(
          filter(whiteNoise(5.4, r), 'band', (t) => 900 * Math.exp(-t * 0.5) + 160, 0.9),
          0.12,
          1.4,
        ),
        0.7,
      );
      for (const [i, f] of [147, 220, 294, 370, 440, 588].entries())
        mix(out, pluck(ring(4.6, f, BELL, 4.4, r, 0.42), 0.02, 3.8), 0.75, 0.25 + i * 0.16);
      mix(
        out,
        swell(
          dirge(r, 5, () => 294, 'o', 0.1),
          0.3,
          1.2,
        ),
        0.35,
        0.4,
      );
      return out;
    },
  },
} as const satisfies Record<string, SoundDef>;
