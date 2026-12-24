import { drive, filter, mix, pluck, ring, silence, swell, tone, whiteNoise } from './dsp.ts';
import { blaze, blend, crackle } from './fireParts.ts';
import { BELL, chime, GLASS, knock, rubble, type SoundDef, STEEL, thud, whoosh } from './parts.ts';
import {
  backwards,
  bone,
  bones,
  dirge,
  hollowBeat,
  maw,
  mirrored,
  slab,
  splinters,
  whispers,
} from './tombParts.ts';

/**
 * Everything that is heard in the Origin of the Curse and nowhere else. Its voices are dry:
 * bone, slabs and breath. What the curse does itself is heard backwards, it swells and is cut off.
 */
export const TOMB_SOUNDS = {
  // ---- Warnings
  warnHandGrab: {
    variants: 3,
    gain: 0.85,
    echo: 0.25,
    make: (r) =>
      // Five fingers run over the floor
      blend(
        0.5,
        [swell(bones(r, 0.46, 11, 700, 1900), 0.85, 1.1), 1],
        [
          swell(
            filter(whiteNoise(0.44, r), 'band', (t) => 1400 + t * 3000, 3),
            0.9,
            1.8,
          ),
          0.5,
        ],
      ),
  },
  warnMirrorCut: {
    variants: 3,
    gain: 0.62,
    echo: 0.25,
    make: (r) =>
      // A blade is drawn, but from its end to its beginning
      blend(0.5, [mirrored(r, 0.48, 640, STEEL), 1], [backwards(whoosh(r, 0.44, 300, 1500, 0.2, 0.7)), 0.9]),
  },
  warnMirrorBack: {
    variants: 3,
    gain: 0.6,
    echo: 0.25,
    make: (r) =>
      blend(0.36, [mirrored(r, 0.34, 860, STEEL), 1], [backwards(whoosh(r, 0.32, 420, 2100, 0.2, 0.6)), 0.9]),
  },
  warnMirrorLeap: {
    variants: 2,
    gain: 0.75,
    echo: 0.3,
    make: (r) =>
      // It breathes in where others breathe out
      blend(
        0.85,
        [
          swell(
            dirge(r, 0.82, (t) => 120 + t * t * 260, 'a', 0.7),
            0.94,
            1.8,
          ),
          1.1,
        ],
        [mirrored(r, 0.8, 430, STEEL), 0.7],
      ),
  },
  warnMirrorEnd: {
    variants: 2,
    gain: 0.78,
    echo: 0.3,
    make: (r) =>
      blend(
        0.72,
        [mirrored(r, 0.7, 300, STEEL), 1.1],
        [backwards(thud(0.6, 210, 70, 0.5)), 0.9, 0.08],
        [swell(bones(r, 0.66, 9), 0.9, 1.4), 0.6],
      ),
  },
  warnShadeStep: {
    variants: 3,
    gain: 0.62,
    echo: 0.4,
    make: (r) =>
      // Something is said behind the player
      blend(
        0.56,
        [swell(whispers(r, 0.54, 15, 1.15), 0.7, 0.9), 1.2],
        [swell(maw(r, 0.52, 260, 620), 0.95, 1.8), 0.6],
      ),
  },
  warnShadeRise: {
    variants: 2,
    gain: 0.75,
    echo: 0.4,
    make: (r) =>
      // A shadow gets up from the floor
      blend(
        0.74,
        [
          swell(
            dirge(r, 0.72, (t) => 170 + t * 430, 'u', 0.6),
            0.95,
            1.4,
          ),
          1,
        ],
        [swell(maw(r, 0.72, 150, 900), 0.95, 1.4), 0.9],
        [swell(whispers(r, 0.7, 12), 0.8, 1), 0.7],
      ),
  },
  warnShardVolley: {
    variants: 2,
    gain: 0.62,
    echo: 0.4,
    make: (r) => {
      // Three splinters of glass begin to sing, one above the other
      const out = silence(0.8);
      for (const [i, f] of [880, 1174, 1396].entries())
        mix(out, swell(ring(0.76 - i * 0.2, f, GLASS, 1.6, r, 0.4), 0.92, 1.5), 0.8, i * 0.2);
      return out;
    },
  },
  warnShardBloom: {
    variants: 2,
    gain: 0.75,
    echo: 0.4,
    make: (r) =>
      // Glass grows out of the ground around it
      blend(
        0.85,
        [swell(splinters(r, 0.82, 34, 900, 2600), 0.92, 1.3), 1.2],
        [backwards(thud(0.7, 180, 90, 0.6)), 0.8, 0.12],
        [mirrored(r, 0.82, 523, GLASS), 0.8],
      ),
  },
  warnGraveSweep: {
    variants: 2,
    gain: 0.95,
    echo: 0.35,
    make: (r) =>
      // Somebody who has been standing for a hundred years moves
      drive(
        blend(
          1.05,
          [swell(slab(r, 0.9, 380, 900), 0.6, 0.8), 1.2],
          [whoosh(r, 0.42, 130, 820, 0.85, 1.4), 1.2, 0.62],
        ),
        1.3,
      ),
  },
  warnGravePierce: {
    variants: 2,
    gain: 0.92,
    echo: 0.35,
    make: (r) =>
      // The spear is drawn back over stone, then it is quiet for a moment
      drive(
        blend(
          0.95,
          [swell(slab(r, 0.62, 900, 340), 0.35, 0.8), 1.1],
          [swell(ring(0.86, 370, STEEL, 1.4, r, 0.5), 0.9, 2), 0.6, 0.06],
          [knock(r, 170, 0.12), 1.1, 0.68],
        ),
        1.3,
      ),
  },
  warnRiposte: {
    variants: 2,
    gain: 0.85,
    echo: 0.3,
    make: (r) =>
      // Iron on stone: now it is his turn
      blend(
        0.46,
        [pluck(ring(0.44, 520, STEEL, 0.4, r, 0.7), 0.001, 0.36), 1.1],
        [swell(slab(r, 0.42, 500, 1100), 0.85, 1.2), 1],
      ),
  },
  warnBond: {
    variants: 2,
    gain: 0.6,
    echo: 0.5,
    make: (r) =>
      // She sings two notes that belong together
      blend(
        1,
        [
          swell(
            dirge(r, 0.98, (t) => (t < 0.45 ? 311 : 392), 'o'),
            0.75,
            1.1,
          ),
          1,
        ],
        [
          swell(
            dirge(r, 0.9, () => 233, 'u'),
            0.8,
            1.3,
          ),
          0.7,
          0.06,
        ],
      ),
  },
  warnWail: {
    variants: 2,
    gain: 0.75,
    echo: 0.45,
    make: (r) =>
      // She takes a deep breath, and her voice climbs
      blend(
        0.9,
        [
          swell(
            dirge(r, 0.88, (t) => 290 + t * t * 520, 'a', 0.5),
            0.96,
            1.3,
          ),
          1.2,
        ],
        [
          swell(
            filter(whiteNoise(0.7, r), 'band', (t) => 600 + t * 2400, 1.4),
            0.9,
            1.8,
          ),
          0.7,
        ],
      ),
  },

  // ---- What they do
  handSnaps: {
    variants: 3,
    gain: 0.65,
    echo: 0.2,
    make: (r) =>
      blend(
        0.3,
        [bones(r, 0.1, 6, 380, 900), 1.2],
        [thud(0.2, 220, 110, 0.14), 0.8],
        [whoosh(r, 0.18, 500, 2100, 0.4, 0.5), 0.7],
      ),
  },
  mirrorSlash: {
    variants: 4,
    gain: 0.66,
    echo: 0.25,
    make: (r) =>
      blend(
        0.42,
        [whoosh(r, 0.3, 300, 2300 + r() * 500, 0.35, 1), 1.1],
        // The ring of the blade comes back
        [mirrored(r, 0.24, 1180, STEEL), 0.4, 0.14],
      ),
  },
  shadeSlides: {
    variants: 3,
    gain: 0.6,
    echo: 0.45,
    make: (r) =>
      blend(1.1, [swell(maw(r, 1.05, 420, 210), 0.12, 0.9), 0.8], [swell(whispers(r, 1, 11), 0.3, 0.8), 1]),
  },
  shadeBites: {
    variants: 3,
    gain: 0.8,
    echo: 0.35,
    make: (r) =>
      drive(
        blend(
          0.5,
          [thud(0.32, 260, 80, 0.26), 1],
          [whoosh(r, 0.3, 380, 2400, 0.25, 1), 1],
          [
            swell(
              dirge(r, 0.46, (t) => 520 - t * 640, 'a', 0.8),
              0.12,
              1,
            ),
            0.9,
          ],
        ),
        1.5,
      ),
  },
  shardsFly: {
    variants: 4,
    gain: 0.5,
    echo: 0.35,
    make: (r) =>
      blend(
        0.42,
        [pluck(ring(0.38, 1240 + r() * 260, GLASS, 0.3, r, 0.55), 0.001, 0.26), 0.9],
        [whoosh(r, 0.3, 700, 3200, 0.2, 0.4), 1],
      ),
  },
  shardEnds: {
    variants: 4,
    gain: 0.42,
    echo: 0.3,
    make: (r) => splinters(r, 0.34, 9, 1500, 3600),
  },
  shardRing: {
    variants: 2,
    gain: 0.85,
    echo: 0.4,
    make: (r) =>
      drive(
        blend(
          0.9,
          [splinters(r, 0.7, 30, 800, 2900), 1.2],
          [thud(0.4, 240, 70, 0.34), 1],
          [pluck(ring(0.86, 523, GLASS, 0.8, r, 0.5), 0.001, 0.7), 0.7],
        ),
        1.4,
      ),
  },
  graveBlade: {
    variants: 3,
    gain: 0.95,
    echo: 0.35,
    make: (r) =>
      drive(
        blend(
          0.75,
          [whoosh(r, 0.44, 150, 1300, 0.4, 1.8), 1.3],
          [slab(r, 0.4, 700, 300), 0.7, 0.16],
          [thud(0.4, 170, 60, 0.34), 0.9, 0.16],
        ),
        1.5,
      ),
  },
  graveThrust: {
    variants: 2,
    gain: 0.95,
    echo: 0.35,
    make: (r) =>
      drive(
        blend(
          0.7,
          [whoosh(r, 0.32, 260, 2200, 0.25, 1.6), 1.2],
          [thud(0.36, 230, 75, 0.3), 1.1, 0.06],
          [pluck(ring(0.6, 410, STEEL, 0.5, r, 0.6), 0.001, 0.4), 0.6, 0.08],
          [rubble(r, 0.5, 18, 400, 2200), 0.6, 0.1],
        ),
        1.5,
      ),
  },
  parry: {
    variants: 3,
    gain: 0.85,
    echo: 0.35,
    make: (r) =>
      // The hero's blade slides off stone and iron
      blend(
        0.6,
        [pluck(ring(0.56, 760 + r() * 90, STEEL, 0.5, r, 0.78), 0.0008, 0.42), 1.2],
        [slab(r, 0.2, 1200, 700), 0.6],
        [knock(r, 210, 0.1), 1],
      ),
  },
  wailBlast: {
    variants: 2,
    gain: 0.9,
    echo: 0.55,
    make: (r) =>
      drive(
        blend(
          1.1,
          [
            swell(
              dirge(r, 1.05, (t) => 780 - t * 330, 'a', 0.35),
              0.1,
              0.9,
            ),
            1.3,
          ],
          [
            swell(
              dirge(r, 1, (t) => 588 - t * 260, 'e', 0.35),
              0.12,
              1,
            ),
            0.8,
          ],
          [thud(0.34, 240, 90, 0.28), 0.8],
        ),
        1.5,
      ),
  },
  bondTies: {
    variants: 2,
    gain: 0.5,
    echo: 0.5,
    make: (r) =>
      blend(
        0.9,
        [mirrored(r, 0.4, 466, BELL), 0.9],
        [pluck(ring(0.55, 466, BELL, 0.5, r, 0.4), 0.002, 0.45), 0.8, 0.34],
      ),
  },
  bondBreaks: {
    variants: 2,
    gain: 0.6,
    echo: 0.45,
    make: (r) =>
      blend(
        0.6,
        [splinters(r, 0.3, 10, 900, 2400), 0.9],
        [
          pluck(
            tone(0.5, (t) => 466 - t * 330),
            0.002,
            0.4,
          ),
          0.7,
        ],
      ),
  },
  shadeSinks: {
    variants: 2,
    gain: 0.5,
    echo: 0.4,
    make: (r) =>
      blend(
        0.6,
        [
          swell(
            dirge(r, 0.56, (t) => 330 - t * 330, 'u', 0.8),
            0.1,
            1.1,
          ),
          0.9,
        ],
        [swell(maw(r, 0.54, 620, 160), 0.1, 1), 0.8],
      ),
  },

  // ---- The void, darkness and light
  heroPlunges: {
    variants: 1,
    gain: 0.95,
    echo: 0.7,
    make: (r) =>
      // The ground is gone. The wind rushes past, and it becomes silent
      drive(
        blend(
          1.3,
          [
            swell(
              filter(whiteNoise(1.25, r), 'band', (t) => 1900 * Math.exp(-t * 2.1) + 150, 1.6),
              0.12,
              0.9,
            ),
            1.4,
          ],
          [
            swell(
              tone(1.1, (t) => 420 * Math.exp(-t * 1.8) + 60, 'saw'),
              0.08,
              1.2,
            ),
            0.35,
          ],
          [rubble(r, 0.5, 20, 500, 2400), 0.8],
        ),
        1.2,
      ),
  },
  heroReturns: {
    variants: 1,
    gain: 0.75,
    echo: 0.4,
    make: (r) =>
      blend(
        0.8,
        [backwards(pluck(ring(0.42, 392, BELL, 0.5, r, 0.4), 0.001, 0.4)), 0.8],
        [thud(0.3, 200, 80, 0.24), 1, 0.42],
        [rubble(r, 0.34, 10, 600, 2200), 0.5, 0.44],
      ),
  },
  plunge: {
    variants: 2,
    gain: 0.8,
    echo: 0.7,
    make: (r) =>
      blend(
        1.1,
        [
          swell(
            dirge(r, 1.05, (t) => 380 * Math.exp(-t * 1.5) + 70, 'a', 0.5),
            0.08,
            1.1,
          ),
          1.1,
        ],
        [
          swell(
            filter(whiteNoise(0.9, r), 'band', (t) => 1500 * Math.exp(-t * 2.4) + 140, 1.8),
            0.1,
            1,
          ),
          0.9,
        ],
      ),
  },
  riftWarn: {
    variants: 2,
    gain: 0.95,
    echo: 0.4,
    make: (r) =>
      // The floor cracks and light falls the wrong way
      blend(
        0.8,
        [rubble(r, 0.7, 26, 500, 2800), 1],
        [swell(maw(r, 0.78, 180, 640), 0.96, 1.4), 1.3],
        [knock(r, 260, 0.1), 0.9],
      ),
  },
  riftOpen: {
    variants: 2,
    gain: 0.85,
    echo: 0.5,
    make: (r) =>
      drive(
        blend(
          0.9,
          [thud(0.4, 200, 62, 0.34), 1.1],
          [swell(maw(r, 0.86, 520, 190), 0.08, 1.1), 1.1],
          [rubble(r, 0.6, 24, 260, 1700), 1],
        ),
        1.4,
      ),
  },
  riftShut: {
    variants: 2,
    gain: 0.6,
    echo: 0.35,
    make: (r) =>
      blend(0.5, [swell(slab(r, 0.34, 420, 800), 0.8, 1), 0.9], [thud(0.24, 190, 90, 0.18), 1, 0.27]),
  },
  wellWarn: {
    variants: 2,
    gain: 0.7,
    echo: 0.5,
    make: (r) =>
      blend(0.9, [swell(maw(r, 0.86, 130, 480), 0.95, 1.5), 1.1], [mirrored(r, 0.86, 196, BELL), 0.7]),
  },
  wellPull: {
    variants: 2,
    gain: 0.6,
    echo: 0.5,
    make: (r) => swell(maw(r, 2.2, 210, 560), 0.85, 0.8),
  },
  wellBurst: {
    variants: 2,
    gain: 0.9,
    echo: 0.5,
    make: (r) =>
      drive(
        blend(
          0.8,
          [hollowBeat(0.6, 72), 1.2],
          [whoosh(r, 0.44, 300, 2200, 0.12, 1.3), 1.1],
          [splinters(r, 0.5, 10, 900, 2200), 0.4],
        ),
        1.4,
      ),
  },
  candleLit: {
    variants: 2,
    gain: 0.6,
    echo: 0.35,
    make: (r) =>
      // Fire catches, and a small bell answers from far away
      blend(
        0.9,
        [
          swell(
            blaze(r, 0.4, (u) => 700 + u * 900, 0.5),
            0.25,
            1.1,
          ),
          1,
        ],
        [crackle(r, 0.4, 8), 0.4],
        [chime(r, [784, 1046], 0.09, 0.6), 0.35, 0.08],
      ),
  },
  candleOut: {
    variants: 2,
    gain: 0.65,
    echo: 0.45,
    make: (r) =>
      blend(
        0.6,
        [
          swell(
            filter(whiteNoise(0.4, r), 'band', (t) => 1500 - t * 2600, 1.3),
            0.15,
            1,
          ),
          1.1,
        ],
        [mirrored(r, 0.5, 330, BELL), 0.35],
      ),
  },
  wispFlies: {
    variants: 3,
    gain: 0.55,
    echo: 0.5,
    make: (r) =>
      // The curse leaves a body and looks around
      blend(
        0.9,
        [
          swell(
            dirge(r, 0.86, (t) => 620 + Math.sin(t * 15) * 90 + t * 160, 'u', 0.6),
            0.35,
            1,
          ),
          0.9,
        ],
        [swell(whispers(r, 0.8, 9, 1.3), 0.4, 1), 0.7],
      ),
  },
  wispCut: {
    variants: 3,
    gain: 0.65,
    echo: 0.4,
    make: (r) =>
      blend(
        0.6,
        [splinters(r, 0.4, 12, 1300, 3200), 0.9],
        [
          swell(
            dirge(r, 0.5, (t) => 900 - t * 900, 'e', 0.5),
            0.06,
            1.2,
          ),
          0.9,
        ],
      ),
  },
  wispFades: {
    variants: 2,
    gain: 0.35,
    echo: 0.5,
    make: (r) =>
      swell(
        dirge(r, 0.7, (t) => 640 - t * 380, 'u', 0.9),
        0.1,
        1.4,
      ),
  },
  lanternLow: {
    variants: 2,
    gain: 0.55,
    echo: 0.3,
    make: (r) =>
      // The flame gasps for air, and the glass rattles
      blend(
        0.8,
        [
          swell(
            blaze(r, 0.7, (u) => 900 - u * 500 + Math.sin(u * 40) * 200, 0.4),
            0.2,
            1,
          ),
          0.9,
        ],
        [chime(r, [1244, 932], 0.12, 0.35), 0.4, 0.05],
      ),
  },
  lanternOut: {
    variants: 1,
    gain: 0.85,
    echo: 0.5,
    make: (r) =>
      // Out. And then something in the dark takes a breath.
      blend(
        1.5,
        [
          swell(
            filter(whiteNoise(0.3, r), 'band', (t) => 1700 - t * 4000, 1.2),
            0.1,
            1,
          ),
          0.8,
        ],
        [hollowBeat(0.6, 92), 0.9, 0.18],
        [swell(whispers(r, 1.1, 16), 0.6, 1), 1, 0.3],
        [
          backwards(
            swell(
              filter(whiteNoise(0.9, r), 'band', (t) => 420 + t * 500, 1.5),
              0.1,
              1.6,
            ),
          ),
          0.5,
          0.3,
        ],
      ),
  },
  lanternBack: {
    variants: 1,
    gain: 0.6,
    echo: 0.35,
    make: (r) =>
      blend(
        0.8,
        [
          swell(
            blaze(r, 0.5, (u) => 500 + u * 1100, 0.5),
            0.3,
            1.1,
          ),
          1,
        ],
        [chime(r, [932, 1244], 0.08, 0.5), 0.35, 0.12],
      ),
  },
  shadowBites: {
    variants: 3,
    gain: 0.8,
    echo: 0.35,
    make: (r) =>
      // Teeth without a mouth
      blend(
        0.55,
        [hollowBeat(0.35, 118), 1],
        [splinters(r, 0.25, 9, 900, 2600), 0.6],
        [backwards(whoosh(r, 0.3, 260, 1300, 0.2, 0.7)), 0.8],
      ),
  },
  dawn: {
    variants: 1,
    gain: 0.95,
    echo: 0.6,
    make: (r) =>
      // One candle after the other, and the hall breathes out
      blend(
        3.2,
        [
          swell(
            blaze(r, 1.6, (u) => 300 + u * 1500, 0.6),
            0.35,
            1.4,
          ),
          0.8,
        ],
        [chime(r, [392, 493.9, 587.3, 784, 987.8, 1174.7], 0.13, 1.5), 0.7, 0.05],
        [
          swell(
            dirge(r, 1.8, (t) => 390 - t * 90, 'a', 0.3),
            0.2,
            1.6,
          ),
          0.5,
          0.2,
        ],
      ),
  },
  dreadMarks: {
    variants: 2,
    gain: 0.8,
    echo: 0.45,
    make: (r) =>
      // A cold hand on the neck
      blend(
        0.9,
        [hollowBeat(0.5, 98), 1],
        [swell(whispers(r, 0.8, 14), 0.3, 1), 0.9, 0.05],
        [mirrored(r, 0.7, 277, BELL), 0.5],
      ),
  },
  dreadBurst: {
    variants: 2,
    gain: 0.95,
    echo: 0.45,
    make: (r) =>
      drive(
        blend(
          0.8,
          [hollowBeat(0.6, 84), 1.2],
          [
            swell(
              dirge(r, 0.7, (t) => 460 - t * 420, 'a', 0.5),
              0.06,
              1.1,
            ),
            1.1,
          ],
          [splinters(r, 0.4, 12, 700, 2100), 0.5],
        ),
        1.5,
      ),
  },
  dreadFades: {
    variants: 1,
    gain: 0.4,
    echo: 0.4,
    make: (r) =>
      swell(
        filter(whiteNoise(0.6, r), 'band', (t) => 700 + t * 1400, 1.4),
        0.3,
        1.6,
      ),
  },

  // ---- The six pieces from the tomb
  secondBlade: {
    variants: 3,
    gain: 0.6,
    echo: 0.35,
    make: (r) =>
      blend(
        0.4,
        [whoosh(r, 0.26, 460, 2900, 0.3, 0.8), 1],
        [pluck(ring(0.36, 980, GLASS, 0.3, r, 0.5), 0.001, 0.24), 0.5, 0.04],
      ),
  },
  heroBlink: {
    variants: 3,
    gain: 0.6,
    echo: 0.35,
    make: (r) =>
      blend(
        0.44,
        [backwards(whoosh(r, 0.2, 380, 2600, 0.2, 0.7)), 1],
        [thud(0.2, 230, 110, 0.16), 0.8, 0.18],
        [whoosh(r, 0.22, 700, 1800, 0.15, 0.5), 0.6, 0.18],
      ),
  },
  shadowStands: {
    variants: 1,
    gain: 0.45,
    echo: 0.45,
    make: (r) => blend(0.4, [mirrored(r, 0.36, 587, BELL), 0.9], [whispers(r, 0.3, 12), 0.4]),
  },
  shadowStrikes: {
    variants: 3,
    gain: 0.62,
    echo: 0.45,
    make: (r) =>
      blend(
        0.5,
        [whoosh(r, 0.32, 260, 1700, 0.35, 1.1), 1.1],
        [pluck(ring(0.46, 587, BELL, 0.4, r, 0.4), 0.002, 0.34), 0.5, 0.08],
      ),
  },
  minersRise: {
    variants: 1,
    gain: 0.75,
    echo: 0.4,
    make: (r) =>
      // Three friends come up, and one of them hums
      blend(
        1.2,
        [rubble(r, 0.6, 26, 300, 1600), 1],
        [
          swell(
            dirge(r, 1.1, () => 196, 'o', 0.2),
            0.5,
            1,
          ),
          0.8,
          0.08,
        ],
        [
          swell(
            dirge(r, 1.05, () => 294, 'o', 0.2),
            0.5,
            1,
          ),
          0.6,
          0.12,
        ],
      ),
  },
  minerStrikes: {
    variants: 3,
    gain: 0.6,
    echo: 0.25,
    make: (r) =>
      blend(
        0.4,
        [whoosh(r, 0.22, 340, 1700, 0.5, 0.9), 0.9],
        [knock(r, 240, 0.12), 1, 0.12],
        [pluck(ring(0.24, 1300, STEEL, 0.2, r, 0.5), 0.001, 0.16), 0.4, 0.12],
      ),
  },
  minersRest: {
    variants: 1,
    gain: 0.5,
    echo: 0.5,
    make: (r) =>
      swell(
        dirge(r, 1.1, (t) => 294 - Math.min(1, t * 2) * 98, 'o', 0.3),
        0.25,
        1.2,
      ),
  },
  graceFlares: {
    variants: 1,
    gain: 0.95,
    echo: 0.6,
    make: (r) =>
      // The flame gives itself for the hero
      drive(
        blend(
          1.9,
          [thud(0.4, 220, 80, 0.34), 1],
          [
            swell(
              blaze(r, 1, (u) => 1400 - u * 900),
              0.08,
              1.1,
            ),
            1.2,
          ],
          [chime(r, [523, 659, 784, 1046], 0.07, 1.5), 1],
        ),
        1.2,
      ),
  },
  pickGrows: {
    variants: 1,
    gain: 0.6,
    echo: 0.45,
    make: (r) =>
      // One more grave is dug: a spade in the earth, a bell for the dead
      blend(
        1.3,
        [rubble(r, 0.3, 14, 400, 2000), 0.9],
        [knock(r, 190, 0.12), 0.9],
        [pluck(ring(1.1, 392, BELL, 1, r, 0.45), 0.004, 0.9), 0.8, 0.14],
      ),
  },

  // ---- Far away
  farHum: {
    variants: 2,
    gain: 0.13,
    echo: 1,
    make: (r) => {
      // Somebody hums a song while he looks after his lamps. He never gets to the end
      const out = silence(3.6);
      const pitch = 1 + (r() - 0.5) * 0.02;
      for (const [f, at, long] of [
        [294, 0, 1.3],
        [220, 1.25, 0.55],
        [233, 1.75, 0.9],
        [220, 2.6, 0.95],
      ])
        mix(
          out,
          swell(
            dirge(r, long, () => f * pitch, 'u', 0.12),
            0.3,
            0.7,
          ),
          1,
          at,
        );
      return out;
    },
  },
  farWhispers: {
    variants: 3,
    gain: 0.16,
    echo: 0.9,
    make: (r) => swell(whispers(r, 1.8, 7, 0.9), 0.5, 1),
  },
  farSlab: {
    variants: 2,
    gain: 0.18,
    echo: 0.9,
    make: (r) =>
      filter(
        blend(1.9, [swell(slab(r, 1.5, 240, 420), 0.6, 1), 1], [thud(0.4, 130, 62, 0.34), 1.2, 1.46]),
        'low',
        1500,
        0.7,
      ),
  },
  farKnell: {
    variants: 2,
    gain: 0.16,
    echo: 1,
    make: (r) =>
      // A cracked bell, heard backwards
      mirrored(r, 2.4, 174 + r() * 22, BELL),
  },
  farBones: {
    variants: 2,
    gain: 0.15,
    echo: 0.9,
    make: (r) => blend(1, [bones(r, 0.8, 8, 300, 900), 1], [bone(r, 260, 0.14), 0.9, 0.82]),
  },
} as const satisfies Record<string, SoundDef>;
