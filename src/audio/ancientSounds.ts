import { drive, filter, mix, pluck, ring, silence, swell, tone, whiteNoise } from './dsp.ts';
import { blend, bubbles, giant, grind, steam } from './fireParts.ts';
import { groan, rustle, squelch, tear } from './jungleParts.ts';
import { BELL, chime, creak, knock, rubble, type SoundDef, thud, whoosh } from './parts.ts';

type Random = () => number;

/** A tree of five metres speaks: a deep throat, and wood that groans along with it. */
function trunk(r: Random, length: number, pitch: (t: number) => number, peak: number): Float32Array {
  return blend(
    length,
    [giant(r, length, pitch, peak, 1.3), 1],
    [
      swell(
        groan(r, length, (u) => pitch(u * length) * 1.5, 0.08),
        peak,
        1.1,
      ),
      0.8,
    ],
  );
}

/** Its heart beats twice. */
function beats(length: number, at: readonly number[], pitch: number): Float32Array {
  const out = silence(length);
  for (const [i, t] of at.entries()) mix(out, thud(0.26, pitch * 2.4, pitch, 0.22), i % 2 ? 0.75 : 1.1, t);
  return out;
}

/** The voice, the arms and the heart of the Ancient Root. */
export const ANCIENT_SOUNDS = {
  // ---- Warnings
  warnAncientLines: {
    variants: 2,
    gain: 0.9,
    echo: 0.4,
    make: (r) =>
      drive(
        blend(
          0.6,
          [trunk(r, 0.56, (t) => 92 + t * 90, 0.9), 1],
          [swell(grind(r, 0.56, 300, 1100), 0.9, 1.3), 1],
        ),
        1.3,
      ),
  },
  warnAncientRings: {
    variants: 2,
    gain: 0.95,
    echo: 0.45,
    make: (r) =>
      drive(
        blend(
          0.62,
          [trunk(r, 0.58, (t) => 150 - t * 110, 0.75), 1.1],
          [beats(0.6, [0.02, 0.24, 0.42], 72), 1.1],
        ),
        1.3,
      ),
  },
  warnAncientSweep: {
    variants: 2,
    gain: 0.95,
    echo: 0.5,
    make: (r) =>
      // A long arm is pulled out of the trunk and laid on the ground
      drive(
        blend(
          1.15,
          [swell(tear(r, 0.9, 260, 1400), 0.8, 0.9), 1.5],
          [trunk(r, 1.1, (t) => 58 + t * 52, 0.92), 1],
          [whoosh(r, 0.4, 160, 900, 0.85, 1.4), 1.2, 0.74],
        ),
        1.3,
      ),
  },
  warnAncientFall: {
    variants: 2,
    gain: 0.95,
    echo: 0.45,
    make: (r) =>
      // The ground opens, and something rises high into the air
      drive(
        blend(
          0.96,
          [rubble(r, 0.5, 40, 220, 1500), 1.4],
          [thud(0.36, 130, 50, 0.3), 1.2],
          [
            swell(
              groan(r, 0.9, (u) => 70 + u * u * 150),
              0.92,
              1,
            ),
            1.4,
          ],
        ),
        1.3,
      ),
  },
  warnAncientFallAgain: {
    variants: 2,
    gain: 0.9,
    echo: 0.4,
    make: (r) =>
      drive(
        blend(
          0.72,
          [rubble(r, 0.36, 30, 300, 1900), 1.3],
          [
            swell(
              groan(r, 0.68, (u) => 105 + u * u * 190),
              0.92,
              1,
            ),
            1.4,
          ],
        ),
        1.3,
      ),
  },
  warnAncientGrip: {
    variants: 2,
    gain: 0.85,
    echo: 0.4,
    make: (r) =>
      blend(
        0.9,
        [swell(grind(r, 0.86, 180, 620), 0.92, 1.2), 1.2],
        [swell(squelch(r, 0.8, 200, 700), 0.9, 1.4), 0.8],
        [swell(tear(r, 0.86, 420, 1800), 0.94, 1.7), 0.8],
      ),
  },
  warnAncientWalls: {
    variants: 1,
    gain: 0.95,
    echo: 0.5,
    make: (r) =>
      drive(
        blend(
          0.56,
          [trunk(r, 0.54, () => 62, 0.5), 1.2],
          [knock(r, 84, 0.4), 1.2, 0.02],
          [creak(r, 0.5, 400, 200), 0.8],
        ),
        1.3,
      ),
  },
  warnAncientSpit: {
    variants: 2,
    gain: 0.85,
    echo: 0.35,
    make: (r) =>
      blend(
        0.76,
        [swell(squelch(r, 0.72, 160, 600), 0.88, 1.1), 1.3],
        [bubbles(r, 0.72, 12, 110, 420), 1.1],
        [giant(r, 0.7, (t) => 74 + t * 60, 0.9, 1.4), 0.8],
      ),
  },
  warnAncientPetals: {
    variants: 2,
    gain: 0.8,
    echo: 0.55,
    make: (r) =>
      // The blossom begins to turn, and every edge of it sings
      blend(
        0.86,
        [swell(ring(0.84, 988, BELL, 4, r, 0.62), 0.94, 1.6), 1],
        [
          swell(
            filter(whiteNoise(0.84, r), 'band', (t) => 900 + t * 5200, 3),
            0.95,
            1.6,
          ),
          0.9,
        ],
        [swell(rustle(r, 0.8, 90, 2600, 8000), 0.9, 1.3), 0.5],
      ),
  },
  warnAncientSeeds: {
    variants: 2,
    gain: 0.8,
    echo: 0.4,
    make: (r) =>
      blend(
        0.8,
        [swell(rubble(r, 0.78, 70, 1100, 3400), 0.9, 1), 1.6],
        [
          swell(
            groan(r, 0.74, (u) => 170 + u * 130),
            0.9,
            1.2,
          ),
          0.9,
        ],
      ),
  },
  warnAncientMire: {
    variants: 1,
    gain: 0.95,
    echo: 0.5,
    make: (r) =>
      // It drinks from far below
      drive(
        blend(
          0.82,
          [bubbles(r, 0.78, 26, 70, 340), 1.4],
          [giant(r, 0.78, (t) => 110 - t * 66, 0.6, 1.2), 1],
          [swell(squelch(r, 0.76, 130, 380), 0.8, 1), 1],
        ),
        1.2,
      ),
  },
  warnAncientCry: {
    variants: 1,
    gain: 0.95,
    echo: 0.6,
    make: (r) =>
      drive(
        blend(
          0.92,
          [
            swell(
              filter(whiteNoise(0.9, r), 'band', (t) => 260 + t * 900, 1),
              0.95,
              1.4,
            ),
            1.4,
          ],
          [trunk(r, 0.88, (t) => 46 + t * 38, 0.94), 1.1],
          [beats(0.9, [0.04, 0.22, 0.52, 0.68], 60), 0.9],
        ),
        1.3,
      ),
  },

  // ---- What it does
  ancientCries: {
    variants: 2,
    gain: 1,
    echo: 0.7,
    make: (r) =>
      drive(
        blend(
          1.9,
          [giant(r, 1.8, (t) => 118 + Math.sin(t * 5) * 16 - t * 30, 0.2, 1), 1.3],
          [giant(r, 1.7, (t) => 236 + Math.sin(t * 7 + 1) * 30 - t * 70, 0.16, 1.2), 0.6, 0.04],
          [
            swell(
              groan(r, 1.7, (u) => 190 - u * 80, 0.12),
              0.2,
              1,
            ),
            0.9,
          ],
          [rustle(r, 1.7, 80), 0.5],
          [thud(0.6, 120, 46, 0.5), 1],
        ),
        1.7,
      ),
  },
  armSweeps: {
    variants: 1,
    gain: 0.95,
    echo: 0.45,
    make: (r) =>
      // Eleven metres of wood wipe over the ground
      drive(
        blend(
          2.6,
          [swell(grind(r, 2.5, 260, 520), 0.45, 0.7), 1.5],
          [
            swell(
              filter(whiteNoise(2.5, r), 'band', (t) => 260 + Math.sin((t / 2.5) * Math.PI) * 900, 1),
              0.5,
              1,
            ),
            1.5,
          ],
          [rustle(r, 2.4, 50), 0.6],
          [
            swell(
              groan(r, 2.4, (u) => 74 + Math.sin(u * 3.1) * 34),
              0.5,
              0.8,
            ),
            0.9,
          ],
        ),
        1.2,
      ),
  },
  clubFalls: {
    variants: 2,
    gain: 0.75,
    echo: 0.3,
    make: (r) => whoosh(r, 0.34, 140, 1300, 0.7, 1.5),
  },
  clubLands: {
    variants: 3,
    gain: 1,
    echo: 0.5,
    make: (r) =>
      drive(
        blend(
          1,
          [thud(0.7, 210, 42, 0.55), 1.7],
          [knock(r, 92, 0.34), 1.3],
          [knock(r, 310, 0.16), 1.5],
          [rubble(r, 0.9, 60, 350, 2400), 2.4, 0.02],
          [tear(r, 0.4, 700, 260), 0.6, 0.04],
        ),
        1.7,
      ),
  },
  clubLifts: {
    variants: 2,
    gain: 0.6,
    echo: 0.35,
    make: (r) =>
      blend(
        0.7,
        [
          swell(
            groan(r, 0.66, (u) => 90 + u * 60),
            0.6,
            1,
          ),
          1.1,
        ],
        [rubble(r, 0.6, 24, 300, 1600), 0.8],
      ),
  },
  petalCut: {
    variants: 4,
    gain: 0.85,
    echo: 0.25,
    make: (r) =>
      blend(
        0.3,
        [pluck(ring(0.28, 1480 + r() * 300, BELL, 0.24, r, 0.5), 0.001, 0.2), 0.8],
        [pluck(filter(whiteNoise(0.12, r), 'high', 2600), 0, 0.08), 0.9],
        [rustle(r, 0.24, 40, 3000, 8000), 0.5, 0.02],
      ),
  },
  petalsFly: {
    variants: 1,
    gain: 0.7,
    echo: 0.4,
    make: (r) => {
      // One after the other leaves the blossom
      const out = silence(2.7);
      for (let i = 0; i < 20; i++) mix(out, whoosh(r, 0.2, 900, 4200 + r() * 900, 0.4, 0.2), 0.8, i * 0.128);
      return mix(out, swell(ring(2.6, 740, BELL, 6, r, 0.5), 0.4, 0.8), 0.5);
    },
  },
  heartCloses: {
    variants: 1,
    gain: 0.95,
    echo: 0.5,
    make: (r) => {
      // Six shutters of bark fall shut
      const out = silence(1);
      for (let i = 0; i < 6; i++) mix(out, knock(r, 330 - i * 22, 0.18), 1.1, 0.1 + i * 0.07);
      mix(
        out,
        swell(
          groan(r, 0.6, (u) => 150 - u * 70),
          0.6,
          1,
        ),
        1,
      );
      return mix(out, beats(1, [0.6, 0.78], 70), 0.6);
    },
  },
  heartOpens: {
    variants: 1,
    gain: 1,
    echo: 0.7,
    make: (r) =>
      // Bark splits, and light comes out
      drive(
        blend(
          1.8,
          [knock(r, 110, 0.4), 1.6],
          [tear(r, 0.7, 1500, 300), 1.3],
          [chime(r, [440, 554, 659, 880], 0.06, 1.2), 0.9, 0.12],
          [giant(r, 1.2, (t) => 210 - t * 120, 0.12, 1.2), 0.9, 0.08],
          [beats(1.7, [0.5, 0.68, 1.1, 1.28], 66), 0.9],
        ),
        1.4,
      ),
  },
  nodeDies: {
    variants: 2,
    gain: 0.95,
    echo: 0.5,
    make: (r) =>
      drive(
        blend(
          1.1,
          [pluck(squelch(r, 0.4, 900, 200), 0.002, 0.34), 1.5],
          [thud(0.5, 190, 48, 0.42), 1.3],
          [tear(r, 0.5, 1100, 260), 0.8, 0.03],
          [pluck(ring(1, 311, BELL, 0.9, r, 0.55), 0.004, 0.9), 0.8],
          [giant(r, 0.8, (t) => 240 - t * 150, 0.15, 1.3), 0.6, 0.12],
        ),
        1.4,
      ),
  },
  poisonRises: {
    variants: 1,
    gain: 0.9,
    echo: 0.4,
    make: (r) =>
      blend(
        2.2,
        [swell(bubbles(r, 2.1, 60, 90, 520), 0.5, 0.8), 1.4],
        [swell(steam(r, 2.1, 1400, 2800), 0.55, 1), 0.5],
        [swell(squelch(r, 2, 140, 420), 0.5, 0.9), 1],
      ),
  },
  ancientWakes: {
    variants: 1,
    gain: 1,
    echo: 0.7,
    make: (r) =>
      // First only wood that moves, then two eyes, then its voice
      drive(
        blend(
          4,
          [
            swell(
              groan(r, 1.9, (u) => 44 + u * 40, 0.1),
              0.8,
              0.9,
            ),
            1.4,
          ],
          [creak(r, 1.6, 260, 900), 0.8, 0.2],
          [rubble(r, 1.7, 60, 200, 1300), 0.9, 0.3],
          [beats(2.2, [0.9, 1.08, 1.6, 1.78], 58), 1],
          [giant(r, 1.8, (t) => 104 + Math.sin(t * 5) * 14 - t * 24, 0.2, 1), 1.5, 2.05],
          [
            swell(
              groan(r, 1.8, (u) => 170 - u * 80, 0.12),
              0.2,
              1,
            ),
            1,
            2.05,
          ],
          [rustle(r, 1.8, 90), 0.6, 2.05],
        ),
        1.6,
      ),
  },
  ancientFalls: {
    variants: 1,
    gain: 1,
    echo: 0.8,
    make: (r) =>
      // A last cry, five metres of wood break, and then only leaves
      drive(
        blend(
          5,
          [giant(r, 2.2, (t) => 190 - t * 62 + Math.sin(t * 9) * 12, 0.1, 1), 1.4],
          [tear(r, 2.4, 1200, 220), 1.1, 0.5],
          [knock(r, 78, 0.5), 1.5, 1.4],
          [knock(r, 64, 0.6), 1.6, 2.3],
          [thud(0.9, 130, 36, 0.8), 1.7, 2.3],
          [rubble(r, 1.6, 60, 180, 1500), 1.1, 2.32],
          [swell(rustle(r, 2.4, 60), 0.3, 0.9), 0.8, 2.4],
          [
            swell(
              tone(1.4, (t) => 330 + t * 8),
              0.3,
              1.4,
            ),
            0.25,
            3.4,
          ],
          [chime(r, [659, 784, 988], 0.16, 1.1), 0.4, 3.4],
        ),
        1.4,
      ),
  },
} as const satisfies Record<string, SoundDef>;
