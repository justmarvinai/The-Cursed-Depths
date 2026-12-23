import { drive, filter, mix, pluck, ring, silence, swell, tone, whiteNoise } from './dsp.ts';
import { blend, bubbles, giant, grind, growl, steam } from './fireParts.ts';
import { chitter, groan, puffOfAir, rustle, squelch, tear } from './jungleParts.ts';
import {
  BELL,
  chime,
  click,
  creak,
  GLASS,
  knock,
  rubble,
  type SoundDef,
  thud,
  voice,
  whoosh,
} from './parts.ts';

/** Everything that is heard in the Enchanted Jungle and nowhere else. The Ancient Root has its own file. */
export const JUNGLE_SOUNDS = {
  // ---- Warnings
  warnThornLeap: {
    variants: 3,
    gain: 0.6,
    echo: 0.2,
    make: (r) =>
      // A small bush shakes itself and giggles
      blend(
        0.46,
        [swell(rustle(r, 0.44, 120, 2200, 7000), 0.8, 1.2), 1],
        [
          swell(
            voice(r, 0.4, (t) => 420 + Math.sin(t * 74) * 90 + t * 420, 1500, 2900, 0.02),
            0.8,
            1.5,
          ),
          0.8,
          0.03,
        ],
      ),
  },
  warnRootLash: {
    variants: 2,
    gain: 0.75,
    echo: 0.3,
    make: (r) =>
      // An arm of roots is wound up
      blend(
        0.86,
        [
          swell(
            groan(r, 0.82, (u) => 96 + u * 74),
            0.9,
            1.1,
          ),
          1.2,
        ],
        [swell(rustle(r, 0.8, 60), 0.85, 1.4), 0.6],
        [whoosh(r, 0.36, 220, 1200, 0.8, 0.9), 1, 0.48],
      ),
  },
  warnRootGrasp: {
    variants: 2,
    gain: 0.75,
    echo: 0.35,
    make: (r) =>
      // Fingers dig into the ground, and something runs below it
      blend(
        0.95,
        [swell(grind(r, 0.92, 240, 700), 0.9, 1.3), 1.1],
        [rubble(r, 0.8, 26, 300, 1600), 0.8],
        [swell(tear(r, 0.9, 500, 1500), 0.92, 1.6), 0.7],
      ),
  },
  warnRootStomp: {
    variants: 2,
    gain: 0.95,
    echo: 0.3,
    make: (r) =>
      blend(
        0.76,
        [
          swell(
            groan(r, 0.72, (u) => 150 - u * 50),
            0.6,
            1.1,
          ),
          1.1,
        ],
        [creak(r, 0.66, 500, 1300), 1.6, 0.04],
        [knock(r, 330, 0.12), 0.7, 0.05],
      ),
  },
  warnSpitGlobs: {
    variants: 3,
    gain: 0.7,
    echo: 0.25,
    make: (r) =>
      // It gulps, again and again, and swallows something large
      blend(
        0.8,
        [swell(squelch(r, 0.76, 260, 900), 0.85, 1.2), 1.1],
        [bubbles(r, 0.76, 12, 180, 620), 0.9],
        [
          swell(
            growl(r, 0.72, (t) => 104 + t * 90, 420, 1100, 14),
            0.9,
            1.5,
          ),
          0.7,
        ],
      ),
  },
  warnSporePuff: {
    variants: 2,
    gain: 0.65,
    echo: 0.25,
    make: (r) =>
      // It breathes in through its leaves
      blend(
        0.85,
        [
          swell(
            filter(whiteNoise(0.84, r), 'band', (t) => 500 + t * 2600, 1.6),
            0.95,
            1.6,
          ),
          1.2,
        ],
        [swell(rustle(r, 0.8, 70), 0.9, 1.4), 0.6],
        [
          swell(
            tone(0.82, (t) => 210 + t * t * 420),
            0.95,
            2.2,
          ),
          0.4,
        ],
      ),
  },
  warnScythes: {
    variants: 2,
    gain: 0.75,
    echo: 0.3,
    make: (r) =>
      // Two blades of horn are drawn over each other
      blend(
        0.78,
        [
          swell(
            chitter(r, 0.7, 2100, (u) => 26 + u * 60, 5),
            0.8,
            1.1,
          ),
          0.8,
        ],
        [
          swell(
            filter(whiteNoise(0.4, r), 'band', (t) => 2400 + t * 6200, 6),
            0.75,
            1.2,
          ),
          1,
          0.3,
        ],
        [swell(ring(0.42, 2350, GLASS, 0.5, r, 0.6), 0.6, 1.4), 0.8, 0.34],
      ),
  },
  warnNip: {
    variants: 2,
    gain: 0.95,
    echo: 0.2,
    make: (r) =>
      blend(
        0.42,
        [
          swell(
            chitter(r, 0.38, 2600, (u) => 44 + u * 70, 6),
            0.8,
            1.2,
          ),
          1,
        ],
        [click(r, 2600, 0.03), 0.7, 0.05],
        [click(r, 3000, 0.03), 0.8, 0.17],
      ),
  },
  warnHornCharge: {
    variants: 2,
    gain: 0.85,
    echo: 0.4,
    make: (r) => {
      // Hooves scrape the ground three times, then a snort
      const out = silence(1.05);
      for (let i = 0; i < 3; i++) mix(out, swell(grind(r, 0.24, 300, 900), 0.4, 1.1), 0.9, 0.04 + i * 0.25);
      return blend(
        1.05,
        [out, 1],
        [
          swell(
            growl(r, 1, (t) => 58 + t * 66, 260, 900, 24),
            0.92,
            1.2,
          ),
          1.3,
        ],
        [swell(steam(r, 0.3, 900, 2200), 0.5, 1.4), 0.8, 0.74],
      );
    },
  },
  warnHornToss: {
    variants: 2,
    gain: 0.75,
    echo: 0.3,
    make: (r) =>
      blend(
        0.8,
        [
          swell(
            growl(r, 0.76, (t) => 110 - t * 46, 300, 1000, 20),
            0.6,
            1.2,
          ),
          1.3,
        ],
        [
          swell(
            chitter(r, 0.6, 700, (u) => 18 + u * 20, 6),
            0.7,
            1.2,
          ),
          0.6,
          0.1,
        ],
        [grind(r, 0.3, 700, 300), 0.6, 0.42],
      ),
  },
  warnMend: {
    variants: 2,
    gain: 0.65,
    echo: 0.5,
    make: (r) =>
      // An old voice hums. Green light rises
      blend(
        0.98,
        [
          swell(
            voice(r, 0.94, (t) => 196 + Math.sin(t * 7) * 12 + t * 40, 520, 1250, 0.006),
            0.8,
            1.1,
          ),
          1,
        ],
        [swell(ring(0.96, 392, BELL, 3, r, 0.5), 0.9, 1.8), 0.6],
        [rustle(r, 0.9, 30, 3000, 8000), 0.4],
      ),
  },
  warnSow: {
    variants: 2,
    gain: 0.7,
    echo: 0.4,
    make: (r) =>
      // She laughs into her sleeves, seeds rattle in them
      blend(
        1.05,
        [
          swell(
            voice(r, 0.94, (t) => 250 + Math.sin(t * 40) * 48 - t * 50, 760, 1900, 0.012),
            0.55,
            1,
          ),
          0.9,
        ],
        [swell(rubble(r, 1, 60, 1600, 4200), 0.9, 1.1), 1.3],
      ),
  },
  warnSporeRing: {
    variants: 2,
    gain: 0.7,
    echo: 0.35,
    make: (r) =>
      blend(
        0.9,
        [
          swell(
            voice(r, 0.86, (t) => 150 + t * t * 240, 600, 1500, 0.012),
            0.9,
            1.4,
          ),
          0.9,
        ],
        [
          swell(
            filter(whiteNoise(0.88, r), 'band', (t) => 360 + t * 1500, 1.4),
            0.95,
            1.8,
          ),
          1.1,
        ],
      ),
  },

  // ---- What enemies do
  rootWhip: {
    variants: 3,
    gain: 0.8,
    echo: 0.3,
    make: (r) =>
      blend(
        0.5,
        [whoosh(r, 0.34, 260, 2500, 0.45, 1), 1],
        [pluck(filter(whiteNoise(0.12, r), 'high', 1800), 0, 0.07), 1.1, 0.16],
        [tear(r, 0.3, 900, 400), 0.4, 0.16],
      ),
  },
  rootStamp: {
    variants: 3,
    gain: 0.95,
    echo: 0.4,
    make: (r) =>
      drive(
        blend(
          0.7,
          [thud(0.5, 170, 48, 0.4), 1.4],
          [knock(r, 120, 0.22), 1],
          [knock(r, 370, 0.12), 1.3],
          [rubble(r, 0.6, 34, 400, 2200), 2, 0.02],
          [tear(r, 0.34, 700, 300), 0.5, 0.04],
        ),
        1.4,
      ),
  },
  rootsGrab: {
    variants: 3,
    gain: 0.85,
    echo: 0.3,
    make: (r) =>
      // They come out of the ground and close
      blend(
        0.62,
        [tear(r, 0.42, 420, 1500), 1.1],
        [thud(0.2, 190, 80, 0.16), 1, 0.02],
        [swell(squelch(r, 0.4, 700, 260), 0.4, 1), 0.7, 0.12],
        [knock(r, 260, 0.1), 1, 0.4],
      ),
  },
  rootCut: {
    variants: 4,
    gain: 0.75,
    echo: 0.2,
    make: (r) =>
      blend(
        0.36,
        [knock(r, 330 + r() * 80, 0.12), 1.2],
        [tear(r, 0.2, 1400, 700), 0.8, 0.01],
        [rustle(r, 0.3, 50), 0.5, 0.03],
      ),
  },
  rootsTorn: {
    variants: 3,
    gain: 0.85,
    echo: 0.3,
    make: (r) =>
      blend(
        0.72,
        [knock(r, 190, 0.2), 1.2],
        [tear(r, 0.44, 1200, 380), 1],
        [rustle(r, 0.66, 70), 0.8, 0.05],
        [whoosh(r, 0.3, 300, 1500, 0.3, 0.8), 0.5],
      ),
  },
  globSpit: {
    variants: 3,
    gain: 0.75,
    echo: 0.25,
    make: (r) =>
      blend(
        0.42,
        [pluck(squelch(r, 0.24, 900, 260), 0.004, 0.2), 1.3],
        [
          pluck(
            tone(0.24, (t) => 150 + 420 * Math.exp(-t * 20)),
            0.003,
            0.18,
          ),
          1,
        ],
        [whoosh(r, 0.3, 300, 1200, 0.3, 0.5), 0.5, 0.08],
      ),
  },
  globLands: {
    variants: 4,
    gain: 0.7,
    echo: 0.25,
    make: (r) =>
      // Something soft and wet bursts, and what it touches begins to hiss
      blend(
        0.8,
        [pluck(squelch(r, 0.3, 460, 1300), 0.002, 0.22), 1.4],
        [thud(0.16, 210, 90, 0.12), 0.9],
        [pluck(steam(r, 0.74, 3200, 2200), 0.03, 0.7), 0.35, 0.06],
        [bubbles(r, 0.6, 9, 260, 900), 0.6, 0.1],
      ),
  },
  sporesOut: {
    variants: 3,
    gain: 0.75,
    echo: 0.3,
    make: (r) =>
      blend(
        0.9,
        [puffOfAir(r, 0.86, 2600, 420), 1.4],
        [thud(0.18, 150, 70, 0.14), 0.7],
        [rustle(r, 0.7, 40, 3500, 9000), 0.4, 0.05],
      ),
  },
  hornRun: {
    variants: 2,
    gain: 0.95,
    echo: 0.35,
    make: (r) => {
      // Six hard legs, quicker than the eye
      const out = silence(1);
      for (let i = 0; i < 13; i++) {
        const at = i * 0.071 + r() * 0.012;
        mix(out, thud(0.1, 190 + r() * 60, 74, 0.08), 0.7, at);
        mix(out, click(r, 1300, 0.018), 0.35, at);
      }
      mix(
        out,
        swell(
          growl(r, 0.9, (t) => 96 + t * 30, 340, 1100, 30),
          0.3,
          1,
        ),
        0.8,
      );
      return pluck(out, 0.004, 1.2, 0.5);
    },
  },
  beetleTips: {
    variants: 2,
    gain: 0.9,
    echo: 0.35,
    make: (r) => {
      // A hollow shell on stone, and legs in the air
      const out = blend(
        1.2,
        [knock(r, 245, 0.34), 1.6],
        [thud(0.3, 160, 72, 0.2), 0.8],
        [knock(r, 300, 0.22), 0.9, 0.26],
        [knock(r, 350, 0.16), 0.6, 0.44],
      );
      return mix(
        out,
        swell(
          chitter(r, 0.7, 900, () => 17, 7),
          0.4,
          1,
        ),
        0.5,
        0.42,
      );
    },
  },
  mended: {
    variants: 2,
    gain: 0.6,
    echo: 0.5,
    make: (r) =>
      blend(1.1, [chime(r, [523, 659, 784], 0.07, 0.8), 0.9], [rustle(r, 0.8, 34, 3000, 8000), 0.5, 0.06]),
  },
  seedsThrown: {
    variants: 2,
    gain: 0.7,
    echo: 0.3,
    make: (r) =>
      blend(0.7, [whoosh(r, 0.42, 300, 1900, 0.35, 0.7), 1], [rubble(r, 0.6, 24, 1400, 3600), 1, 0.06]),
  },
  seedLands: {
    variants: 3,
    gain: 0.5,
    echo: 0.2,
    make: (r) =>
      blend(
        0.3,
        [knock(r, 460 + r() * 90, 0.08), 1],
        [knock(r, 520, 0.05), 0.5, 0.09],
        [rustle(r, 0.2, 40), 0.4],
      ),
  },
  seedCrushed: {
    variants: 3,
    gain: 0.75,
    echo: 0.2,
    make: (r) =>
      // A nut under a boot
      blend(
        0.32,
        [knock(r, 620, 0.06), 1.1],
        [tear(r, 0.16, 2400, 1100), 1, 0.005],
        [pluck(squelch(r, 0.2, 800, 400), 0.002, 0.15), 0.8, 0.02],
      ),
  },
  seedHatches: {
    variants: 2,
    gain: 0.75,
    echo: 0.3,
    make: (r) =>
      blend(
        0.6,
        [tear(r, 0.3, 900, 2100), 1],
        [
          swell(
            voice(r, 0.36, (t) => 480 + t * 700, 1500, 3100, 0.02),
            0.5,
            1.3,
          ),
          0.8,
          0.2,
        ],
        [rustle(r, 0.4, 70), 0.6, 0.14],
      ),
  },
  unveil: {
    variants: 2,
    gain: 0.8,
    echo: 0.4,
    make: (r) =>
      // Suddenly somebody stands there
      blend(
        0.7,
        [
          swell(
            chitter(r, 0.5, 2300, (u) => 70 - u * 40, 5),
            0.2,
            1,
          ),
          1,
        ],
        [whoosh(r, 0.3, 600, 3600, 0.35, 0.4), 0.8],
        [pluck(ring(0.6, 1760, GLASS, 0.5, r, 0.5), 0.002, 0.5), 0.5, 0.04],
      ),
  },
  rustle: {
    variants: 4,
    gain: 0.42,
    echo: 0.15,
    make: (r) => swell(rustle(r, 0.34 + r() * 0.1, 80), 0.35, 1.1),
  },
  bushShakes: {
    variants: 2,
    gain: 0.75,
    echo: 0.25,
    make: (r) =>
      blend(
        0.6,
        [swell(rustle(r, 0.56, 150), 0.25, 1), 1.3],
        [creak(r, 0.3, 900, 1900), 0.5, 0.04],
        [
          swell(
            voice(r, 0.26, (t) => 560 - t * 500, 1600, 3000, 0.03),
            0.3,
            1.2,
          ),
          0.6,
          0.1,
        ],
      ),
  },
  burrow: {
    variants: 2,
    gain: 0.75,
    echo: 0.3,
    make: (r) =>
      blend(
        0.9,
        [swell(grind(r, 0.84, 800, 220), 0.35, 1), 1.2],
        [rubble(r, 0.8, 34, 300, 1700), 0.9],
        [swell(squelch(r, 0.6, 500, 180), 0.4, 1), 0.6, 0.1],
      ),
  },

  // ---- The ground
  groundCracks: {
    variants: 3,
    gain: 0.6,
    echo: 0.3,
    make: (r) =>
      blend(0.62, [rubble(r, 0.6, 30, 400, 2200), 1.1], [swell(tear(r, 0.58, 400, 1300), 0.9, 1.4), 0.7]),
  },
  spearsUp: {
    variants: 4,
    gain: 0.8,
    echo: 0.3,
    make: (r) => {
      const out = silence(0.5);
      for (let i = 0; i < 7; i++) {
        const at = i * 0.02 + r() * 0.014;
        mix(out, whoosh(r, 0.12, 700, 3400, 0.4, 0.4), 0.5, at);
        mix(out, knock(r, 260 + r() * 260, 0.08), 0.6, at + 0.03);
      }
      mix(out, thud(0.22, 180, 74, 0.18), 1, 0.02);
      return mix(out, rubble(r, 0.44, 18, 500, 2000), 0.6, 0.06);
    },
  },
  vineWarn: {
    variants: 3,
    gain: 0.6,
    echo: 0.2,
    make: (r) =>
      blend(
        0.6,
        [swell(creak(r, 0.56, 500, 1700), 0.9, 1.1), 1],
        [swell(rustle(r, 0.56, 90), 0.9, 1.4), 0.9],
      ),
  },
  snapperWarn: {
    variants: 2,
    gain: 0.65,
    echo: 0.2,
    make: (r) =>
      // Two large leaves open a little further
      blend(0.55, [swell(squelch(r, 0.5, 300, 620), 0.8, 1.1), 1], [creak(r, 0.46, 700, 1500), 0.7]),
  },
  snapperBites: {
    variants: 3,
    gain: 0.95,
    echo: 0.3,
    make: (r) =>
      drive(
        blend(
          0.5,
          [thud(0.24, 230, 70, 0.2), 1.3],
          [knock(r, 175, 0.16), 1.2],
          [pluck(filter(whiteNoise(0.1, r), 'band', 1500, 1.2), 0, 0.07), 1.1],
          [pluck(squelch(r, 0.34, 420, 200), 0.004, 0.3), 0.8, 0.05],
        ),
        1.3,
      ),
  },
  puffSwells: {
    variants: 3,
    gain: 0.55,
    echo: 0.2,
    make: (r) =>
      blend(
        0.7,
        [
          swell(
            tone(0.68, (t) => 170 + t * t * 700 + Math.sin(t * 120) * 14),
            0.95,
            1.6,
          ),
          0.8,
        ],
        [swell(squelch(r, 0.66, 260, 1000), 0.92, 1.5), 1],
      ),
  },
  puffBursts: {
    variants: 3,
    gain: 0.8,
    echo: 0.3,
    make: (r) =>
      blend(
        0.9,
        [
          pluck(
            tone(0.2, (t) => 90 + 260 * Math.exp(-t * 34)),
            0.001,
            0.15,
          ),
          1.3,
        ],
        [puffOfAir(r, 0.84, 3400, 500), 1.3],
        [pluck(squelch(r, 0.2, 900, 400), 0.002, 0.14), 0.8],
      ),
  },
  dewcup: {
    variants: 3,
    gain: 0.75,
    echo: 0.4,
    make: (r) =>
      // Clear water falls out of a flower
      blend(
        0.9,
        [bubbles(r, 0.6, 18, 700, 2200), 1],
        [
          pluck(
            filter(whiteNoise(0.7, r), 'band', (t) => 2600 - t * 1600, 0.9),
            0.006,
            0.5,
          ),
          1,
        ],
        [chime(r, [1175, 1568], 0.06, 0.5, GLASS), 0.4, 0.04],
      ),
  },
  bogStep: {
    variants: 5,
    gain: 0.45,
    echo: 0.1,
    make: (r) =>
      blend(0.32, [pluck(squelch(r, 0.28, 380, 760), 0.008, 0.24), 1.3], [thud(0.12, 150, 90, 0.08), 0.35]),
  },
  fenceGrows: {
    variants: 2,
    gain: 0.85,
    echo: 0.35,
    make: (r) =>
      blend(
        0.9,
        [swell(tear(r, 0.8, 300, 1200), 0.6, 0.9), 1.3],
        [rubble(r, 0.8, 34, 260, 1500), 0.9],
        [thud(0.4, 130, 62, 0.3), 0.6, 0.02],
      ),
  },

  // ---- Poison, and the hero
  poisoned: {
    variants: 2,
    gain: 0.7,
    echo: 0.25,
    make: (r) =>
      blend(
        0.7,
        [swell(steam(r, 0.6, 4200, 2000), 0.15, 1.2), 0.5],
        [bubbles(r, 0.6, 14, 240, 760), 1],
        [
          swell(
            tone(0.6, (t) => 300 - t * 190 + Math.sin(t * 50) * 20),
            0.2,
            1.3,
          ),
          0.8,
        ],
      ),
  },
  poisonBites: {
    variants: 4,
    gain: 0.34,
    echo: 0.1,
    make: (r) =>
      blend(0.26, [bubbles(r, 0.24, 5, 300, 800), 1], [pluck(steam(r, 0.2, 3600, 2600), 0.01, 0.16), 0.4]),
  },
  cleansed: {
    variants: 2,
    gain: 0.6,
    echo: 0.45,
    make: (r) =>
      blend(
        0.9,
        [chime(r, [880, 1175, 1760], 0.055, 0.6, GLASS), 0.7],
        [
          pluck(
            filter(whiteNoise(0.6, r), 'band', (t) => 3200 - t * 2200, 1),
            0.02,
            0.5,
          ),
          0.6,
        ],
      ),
  },
  fades: {
    variants: 2,
    gain: 0.6,
    echo: 0.5,
    make: (r) =>
      blend(
        0.9,
        [
          swell(
            filter(whiteNoise(0.86, r), 'band', (t) => 3400 * Math.exp(-t * 3), 1.2),
            0.12,
            1.4,
          ),
          1,
        ],
        [swell(ring(0.86, 587, BELL, 1.4, r, 0.4), 0.15, 1.4), 0.5],
      ),
  },
  thorns: {
    variants: 3,
    gain: 0.6,
    echo: 0.2,
    make: (r) => {
      const out = silence(0.3);
      for (let i = 0; i < 6; i++) mix(out, knock(r, 700 + r() * 700, 0.04), 0.7, r() * 0.08);
      return mix(out, whoosh(r, 0.2, 900, 4200, 0.3, 0.2), 0.7);
    },
  },
  thunder: {
    variants: 3,
    gain: 0.95,
    echo: 0.6,
    make: (r) =>
      drive(
        blend(
          1.3,
          [pluck(filter(whiteNoise(0.24, r), 'high', 900), 0, 0.12), 1.4],
          [
            pluck(
              filter(whiteNoise(1.2, r), 'low', (t) => 1200 * Math.exp(-t * 4) + 110, 0.9),
              0.002,
              1.1,
            ),
            2.2,
          ],
          [thud(0.7, 150, 44, 0.6), 1.2],
          [rubble(r, 0.9, 14, 200, 800), 0.7, 0.14],
        ),
        1.6,
      ),
  },
  flowerGrows: {
    variants: 2,
    gain: 0.5,
    echo: 0.5,
    make: (r) =>
      blend(0.9, [chime(r, [659, 988], 0.09, 0.7), 0.8], [swell(creak(r, 0.4, 1400, 2800), 0.8, 1.2), 0.4]),
  },
  beastSpeaks: {
    variants: 2,
    gain: 0.6,
    echo: 0.4,
    make: (r) =>
      // Somebody of leaves and roots has seen you
      blend(
        0.7,
        [giant(r, 0.66, (t) => 120 + Math.sin(t * 9) * 26, 0.35, 1.2), 0.8],
        [swell(rustle(r, 0.66, 80), 0.3, 1), 0.7],
        [creak(r, 0.4, 600, 1300), 0.5, 0.06],
      ),
  },

  // ---- Far away
  farBird: {
    variants: 4,
    gain: 0.3,
    echo: 1,
    make: (r) => {
      // Nobody has ever seen it
      const out = silence(2.2);
      const f = 880 * (1 + r() * 0.5);
      const calls = 2 + Math.floor(r() * 3);
      for (let i = 0; i < calls; i++)
        mix(
          out,
          swell(
            tone(0.34, (t) => f * (1 + Math.sin(t * 9 + i) * 0.22 + (i % 2) * 0.12) * (1 - t * 0.35)),
            0.3,
            1.3,
          ),
          1 - i * 0.16,
          0.05 + i * (0.42 + r() * 0.08),
        );
      return filter(out, 'low', 2600);
    },
  },
  farFrogs: {
    variants: 3,
    gain: 0.58,
    echo: 0.8,
    make: (r) => {
      const out = silence(1.9);
      for (let i = 0; i < 5; i++) {
        const f = 190 + r() * 150;
        mix(
          out,
          pluck(
            filter(
              chitter(r, 0.24, f, () => 38, 4),
              'band',
              f * 3.2,
              1.6,
            ),
            0.02,
            0.2,
          ),
          1,
          i * 0.33 + r() * 0.05,
        );
      }
      return filter(out, 'low', 1900);
    },
  },
  farBranch: {
    variants: 4,
    gain: 0.5,
    echo: 0.95,
    make: (r) =>
      // Somebody steps on wood. Then nothing
      filter(
        blend(
          1.3,
          [knock(r, 330, 0.12), 1.3],
          [tear(r, 0.3, 1100, 500), 0.7, 0.01],
          [rustle(r, 0.8, 26, 1000, 3200), 0.6, 0.3],
        ),
        'low',
        2400,
      ),
  },
  farGroan: {
    variants: 3,
    gain: 0.36,
    echo: 1,
    make: (r) => {
      // Very old wood turns over in its sleep
      const f = 62 + r() * 20;
      return filter(
        swell(
          groan(r, 2.6, (u) => f * (1 + Math.sin(u * 3.1) * 0.5), 0.07),
          0.5,
          1.1,
        ),
        'low',
        1100,
      );
    },
  },
} as const satisfies Record<string, SoundDef>;
