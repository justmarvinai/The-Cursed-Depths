import { drive, filter, mix, pluck, ring, type Signal, silence, swell, tone, whiteNoise } from './dsp.ts';
import {
  BELL,
  chime,
  click,
  creak,
  GLASS,
  knock,
  rubble,
  type SoundDef,
  STEEL,
  thud,
  voice,
  whoosh,
} from './parts.ts';

type Random = () => number;

/** The voice of the Foreman: a giant of a man, with the hum of the crystals behind every breath. */
function giant(r: Random, length: number, pitch: (t: number) => number, peak: number, hard = 1.3): Signal {
  const out = silence(length);
  mix(
    out,
    swell(
      voice(r, length, (t) => pitch(t) + r() * 1.2, 230, 640, 0.004),
      peak,
      hard,
    ),
    1.2,
  );
  mix(
    out,
    swell(
      voice(r, length, (t) => pitch(t) * 0.5 + r(), 150, 390, 0.005),
      peak,
      hard,
    ),
    1,
  );
  mix(
    out,
    swell(
      filter(
        tone(length, (t) => pitch(t) * 3.02, 'saw'),
        'band',
        1500,
        6,
      ),
      peak,
      2,
    ),
    0.16,
  );
  return out;
}

/** The chain around the shaft of his hammer. */
function chain(r: Random, length: number, links: number): Signal {
  const out = silence(length);
  for (let i = 0; i < links; i++)
    mix(
      out,
      pluck(ring(0.12, 1500 + r() * 1700, STEEL, 0.09, r, 0.6), 0.0005, 0.08),
      0.25 + r() * 0.35,
      (i / links) * (length - 0.13) + r() * 0.02,
    );
  return out;
}

function handBell(r: Random, length: number, strokes: number, gap: number): Signal {
  const out = silence(length);
  for (let i = 0; i < strokes; i++) {
    const tail = Math.min(1.6, length - i * gap);
    mix(out, pluck(ring(tail, 640 * (i % 2 ? 0.985 : 1), BELL, tail, r, 0.72), 0.0006, tail), 0.8, i * gap);
    mix(out, click(r, 3200, 0.02), 0.6, i * gap);
  }
  return out;
}

/** An iron head of a hundred pounds meets rock. */
function impact(r: Random, length: number, size: number): Signal {
  const out = silence(length);
  mix(out, thud(length, 130 / size, 34 / size, length * 0.7), 2.2);
  mix(
    out,
    pluck(
      filter(whiteNoise(length, r), 'low', (t) => 260 + 3000 * Math.exp(-t * 14), 0.9),
      0.001,
      0.3 * size,
    ),
    1.5,
  );
  mix(out, pluck(ring(length, 172 / size, STEEL, length * 0.8, r, 0.62), 0.001, length * 0.7), 0.5);
  mix(out, rubble(r, length, 34, 300, 2600), 0.6, 0.05);
  return drive(out, 2.2);
}

/** Everything the Foreman and his hall can be heard with. */
export const BOSS_SOUNDS = {
  // ---- Warnings. Each attack has its own, so a player who listens knows what comes.
  warnHammerRight: {
    variants: 2,
    gain: 0.8,
    echo: 0.4,
    make: (r) => {
      const out = silence(0.76);
      mix(
        out,
        giant(r, 0.7, (t) => 58 + t * 46, 0.72),
        1,
      );
      mix(out, chain(r, 0.5, 8), 0.55, 0.04);
      return drive(out, 1.7);
    },
  },
  warnHammerLeft: {
    variants: 2,
    gain: 0.8,
    echo: 0.36,
    make: (r) => {
      // Short: he is already in motion
      const out = silence(0.54);
      mix(
        out,
        giant(r, 0.46, (t) => 96 - t * 34, 0.35),
        1,
      );
      mix(out, chain(r, 0.36, 9), 0.7);
      return drive(out, 1.8);
    },
  },
  warnHammerSlam: {
    variants: 2,
    gain: 0.95,
    echo: 0.5,
    make: (r) => {
      // One long breath that climbs and climbs, and stops just before the blow
      const out = silence(1.24);
      mix(
        out,
        giant(r, 1.16, (t) => 44 + t * t * 70, 0.9, 1.5),
        1.1,
      );
      mix(out, creak(r, 1.1, 260, 900), 0.5);
      mix(
        out,
        swell(
          filter(whiteNoise(1.16, r), 'band', (t) => 260 + t * 900, 1.4),
          0.93,
          2.4,
        ),
        0.8,
      );
      return drive(out, 1.8);
    },
  },
  warnGroundLine: {
    variants: 2,
    gain: 0.9,
    echo: 0.45,
    make: (r) => {
      // Iron dragged over stone, then up into the air
      const out = silence(1.02);
      const drag = filter(whiteNoise(0.95, r), 'band', (t) => 900 + t * 2600, 3);
      for (let i = 0; i < drag.length; i++) drag[i] *= 0.45 + 0.55 * Math.abs(Math.sin(i * 0.0044));
      mix(out, swell(drag, 0.8, 1.2), 1.1);
      mix(out, swell(ring(0.95, 340, STEEL, 3, r, 0.8), 0.86, 1.6), 0.5);
      mix(
        out,
        giant(r, 0.95, (t) => 62 + t * 30, 0.86),
        0.7,
      );
      return drive(out, 1.6);
    },
  },
  warnStomp: {
    variants: 2,
    gain: 0.8,
    echo: 0.36,
    make: (r) => {
      const out = silence(0.64);
      mix(
        out,
        giant(r, 0.3, (t) => 120 - t * 60, 0.25),
        0.9,
      );
      mix(
        out,
        giant(r, 0.3, (t) => 104 - t * 50, 0.25),
        1,
        0.28,
      );
      mix(out, creak(r, 0.5, 500, 300), 0.5);
      return drive(out, 1.8);
    },
  },
  warnBell: {
    variants: 1,
    gain: 0.75,
    echo: 0.5,
    make: (r) => {
      // Leather, a chain, and the bell stirring at his belt
      const out = silence(0.9);
      mix(out, chain(r, 0.7, 12), 0.6);
      mix(out, pluck(ring(0.8, 640, BELL, 0.7, r, 0.5), 0.04, 0.7), 0.35, 0.1);
      mix(
        out,
        giant(r, 0.8, (t) => 70 + Math.sin(t * 24) * 6, 0.5),
        0.8,
      );
      return drive(out, 1.4);
    },
  },
  warnCharge: {
    variants: 1,
    gain: 1,
    echo: 0.55,
    make: (r) => {
      // Scraping his feet three times like a bull, snorting, then the roar begins
      const out = silence(1.5);
      for (let i = 0; i < 3; i++) {
        mix(
          out,
          swell(
            filter(whiteNoise(0.24, r), 'band', (t) => 600 + t * 2200, 1.6),
            0.6,
            1.4,
          ),
          1.1,
          0.04 + i * 0.36,
        );
        mix(out, thud(0.2, 90, 44, 0.16), 1.2, 0.22 + i * 0.36);
        mix(out, swell(filter(whiteNoise(0.2, r), 'low', 520, 1.6), 0.3, 1.5), 1.3, 0.24 + i * 0.36);
      }
      mix(
        out,
        giant(r, 0.62, (t) => 56 + t * 130, 0.85),
        1.3,
        0.86,
      );
      return drive(out, 1.9);
    },
  },
  warnHaft: {
    variants: 2,
    gain: 0.8,
    echo: 0.35,
    make: (r) => {
      // A short bark, and both hands close around the wood
      const out = silence(0.46);
      mix(
        out,
        giant(r, 0.34, (t) => 132 - t * 70, 0.2),
        1.1,
      );
      mix(out, creak(r, 0.34, 420, 620), 0.6, 0.06);
      mix(out, chain(r, 0.24, 4), 0.5);
      return drive(out, 1.8);
    },
  },
  warnBossLeap: {
    variants: 2,
    gain: 0.95,
    echo: 0.5,
    make: (r) => {
      // Leather and joints under a terrible load, and a growl that climbs away
      const out = silence(0.82);
      mix(out, creak(r, 0.7, 200, 760), 0.8);
      mix(
        out,
        giant(r, 0.78, (t) => 50 + t * t * 190, 0.92, 1.6),
        1.2,
      );
      mix(
        out,
        swell(
          filter(whiteNoise(0.78, r), 'low', (t) => 260 + t * 900, 1),
          0.9,
          2,
        ),
        0.7,
      );
      return drive(out, 1.9);
    },
  },
  warnWhirl: {
    variants: 1,
    gain: 0.9,
    echo: 0.45,
    make: (r) => {
      // The hammer begins to circle: whoosh, whoosh, faster each time
      const out = silence(0.95);
      let at = 0;
      for (const gap of [0.3, 0.24, 0.18, 0.13]) {
        mix(out, whoosh(r, gap + 0.1, 120, 700, 0.5, 1.4), 1.5, at);
        at += gap;
      }
      mix(out, chain(r, 0.85, 16), 0.65);
      mix(
        out,
        giant(r, 0.86, (t) => 66 + t * 44, 0.85),
        0.8,
      );
      return drive(out, 1.7);
    },
  },
  warnHurl: {
    variants: 1,
    gain: 0.8,
    echo: 0.4,
    make: (r) => {
      // Something burns at his belt, and he laughs about it
      const out = silence(0.76);
      mix(out, swell(filter(whiteNoise(0.72, r), 'high', 3400, 0.8), 0.4, 1), 0.5);
      for (let i = 0; i < 3; i++)
        mix(
          out,
          giant(r, 0.18, (t) => 108 - i * 9 - t * 60, 0.25),
          1.1,
          0.08 + i * 0.19,
        );
      return drive(out, 1.6);
    },
  },
  warnHop: {
    variants: 2,
    gain: 0.6,
    echo: 0.3,
    make: (r) => {
      const out = silence(0.36);
      mix(
        out,
        giant(r, 0.3, (t) => 90 + t * 120, 0.6),
        1,
      );
      mix(out, chain(r, 0.28, 5), 0.6);
      return drive(out, 1.5);
    },
  },
  warnGroundSlam: {
    variants: 2,
    gain: 0.95,
    echo: 0.5,
    make: (r) => {
      // The same breath as before the big blow, in half the time
      const out = silence(0.78);
      mix(
        out,
        giant(r, 0.7, (t) => 60 + t * t * 150, 0.88, 1.5),
        1.2,
      );
      mix(out, swell(ring(0.7, 340, STEEL, 2, r, 0.8), 0.8, 1.6), 0.5);
      return drive(out, 1.8);
    },
  },
  warnChargeAgain: {
    variants: 1,
    gain: 1,
    echo: 0.5,
    make: (r) => {
      const out = silence(0.84);
      mix(out, swell(filter(whiteNoise(0.24, r), 'low', 560, 1.6), 0.3, 1.5), 1.5);
      mix(
        out,
        swell(
          filter(whiteNoise(0.24, r), 'band', (t) => 600 + t * 2200, 1.6),
          0.6,
          1.4,
        ),
        1.1,
        0.2,
      );
      mix(out, thud(0.2, 90, 44, 0.16), 1.2, 0.34);
      mix(
        out,
        giant(r, 0.46, (t) => 70 + t * 170, 0.85),
        1.3,
        0.36,
      );
      return drive(out, 1.9);
    },
  },
  warnRoar: {
    variants: 1,
    gain: 0.9,
    echo: 0.5,
    make: (r) => {
      // Air is sucked in and the crystals start to sing
      const out = silence(0.82);
      mix(
        out,
        swell(
          filter(whiteNoise(0.8, r), 'band', (t) => 300 + t * 2400, 1.2),
          0.92,
          2,
        ),
        1.2,
      );
      mix(out, swell(ring(0.8, 520, GLASS, 4, r, 0.8), 0.94, 1.8), 0.9);
      return out;
    },
  },

  // ---- Blows
  bossSwing: {
    variants: 3,
    gain: 0.95,
    echo: 0.4,
    make: (r) => {
      const out = silence(0.6);
      mix(out, whoosh(r, 0.52, 90, 900, 0.34, 1.8), 2);
      mix(
        out,
        giant(r, 0.36, (t) => 116 - t * 90, 0.2),
        0.7,
      );
      mix(out, chain(r, 0.4, 6), 0.4, 0.08);
      return drive(out, 1.6);
    },
  },
  bossHaft: {
    variants: 2,
    gain: 0.85,
    echo: 0.35,
    make: (r) => {
      const out = silence(0.5);
      mix(out, whoosh(r, 0.24, 200, 900, 0.4, 1.6), 1.4);
      mix(out, knock(r, 150, 0.3), 1.3, 0.06);
      mix(out, thud(0.36, 120, 50, 0.3), 1.8, 0.05);
      return drive(out, 1.8);
    },
  },
  /** He leaves the ground. What follows is much louder. */
  bossJump: {
    variants: 2,
    gain: 0.8,
    echo: 0.4,
    make: (r) => {
      const out = silence(0.8);
      mix(out, thud(0.4, 110, 38, 0.34), 1.8);
      mix(out, rubble(r, 0.5, 14, 300, 2200), 0.6);
      mix(out, whoosh(r, 0.7, 90, 620, 0.45, 1.5), 1.6, 0.06);
      mix(
        out,
        giant(r, 0.5, (t) => 150 - t * 40, 0.25),
        0.8,
      );
      return drive(out, 1.6);
    },
  },
  /** Four turns, each one a blow of its own. */
  bossWhirl: {
    variants: 1,
    gain: 0.9,
    echo: 0.4,
    make: (r) => {
      const out = silence(2.6);
      for (let i = 0; i < 4; i++) {
        mix(out, whoosh(r, 0.6, 80, 860, 0.45, 1.5), 1.9, i * 0.6);
        mix(out, chain(r, 0.5, 9), 0.35, i * 0.6);
        mix(out, thud(0.3, 92, 48, 0.2), 0.8, i * 0.6 + 0.24);
      }
      mix(
        out,
        giant(r, 2.3, (t) => 104 + Math.sin(t * 10.5) * 22 - t * 8, 0.3, 1.1),
        0.9,
      );
      return drive(out, 1.8);
    },
  },
  bossThrow: {
    variants: 2,
    gain: 0.7,
    echo: 0.3,
    make: (r) => {
      const out = silence(0.5);
      mix(out, whoosh(r, 0.4, 240, 1200, 0.35, 1.6), 1.6);
      mix(
        out,
        giant(r, 0.26, (t) => 128 - t * 60, 0.2),
        0.8,
      );
      return drive(out, 1.5);
    },
  },
  /** The wave runs away in all directions, so it has no beginning and no end. */
  ringRuns: {
    variants: 1,
    gain: 0.7,
    echo: 0.45,
    make: (r) => {
      const out = silence(1.7);
      mix(
        out,
        swell(
          filter(whiteNoise(1.6, r), 'low', (t) => 640 - t * 300, 1),
          0.16,
          1.1,
        ),
        1.6,
      );
      mix(out, rubble(r, 1.6, 110, 300, 2800), 1);
      return drive(out, 1.6);
    },
  },
  bossSlam: { variants: 2, gain: 1, echo: 0.6, make: (r) => impact(r, 1.5, 1.15) },
  bossStomp: { variants: 2, gain: 0.85, echo: 0.5, make: (r) => impact(r, 0.9, 0.85) },
  bossBell: { variants: 1, gain: 0.95, echo: 0.6, make: (r) => handBell(r, 2.3, 5, 0.105) },
  bossRun: {
    variants: 1,
    gain: 0.95,
    echo: 0.4,
    make: (r) => {
      const out = silence(1.7);
      for (let i = 0; i < 11; i++) mix(out, thud(0.24, 120, 42, 0.2), 1.6 * (1 - i / 15), i * 0.145);
      mix(
        out,
        giant(r, 1.3, (t) => 150 - t * 38 + Math.sin(t * 60) * 7, 0.2, 1.1),
        1.2,
      );
      return drive(out, 1.9);
    },
  },
  bossRoar: {
    variants: 1,
    gain: 1,
    echo: 0.7,
    make: (r) => {
      const out = silence(2.4);
      const pitch = (t: number): number => 92 + 60 * Math.exp(-t * 2.2) + Math.sin(t * 74) * 9 - t * 12;
      mix(out, giant(r, 2.2, pitch, 0.12, 1.2), 1.6);
      mix(
        out,
        swell(
          voice(r, 2.2, (t) => pitch(t) * 1.5, 900, 1900, 0.006),
          0.15,
          1.5,
        ),
        0.5,
      );
      mix(out, thud(1.4, 80, 30, 1.2), 1.4);
      mix(out, swell(ring(2.3, 390, GLASS, 2.4, r, 0.8), 0.1, 1.3), 0.45);
      return drive(out, 2.4);
    },
  },
  shockwave: {
    variants: 2,
    gain: 0.75,
    echo: 0.4,
    make: (r) => {
      const out = silence(1.3);
      mix(
        out,
        swell(
          filter(whiteNoise(1.2, r), 'low', (t) => 480 - t * 190, 1),
          0.18,
          1.2,
        ),
        1.7,
      );
      mix(out, rubble(r, 1.3, 90, 240, 2400), 1.1);
      for (let i = 0; i < 12; i++) mix(out, thud(0.16, 130, 60, 0.12), 0.9 * (1 - i / 14), i * 0.085);
      return drive(out, 1.8);
    },
  },
  pillarBreak: {
    variants: 1,
    gain: 1,
    echo: 0.7,
    make: (r) => {
      // Timber as thick as a man: cracks, leans, falls
      const out = silence(2.7);
      for (const [t, f] of [
        [0, 150],
        [0.07, 210],
        [0.19, 128],
      ])
        mix(out, knock(r, f, 0.4), 1.8, t);
      mix(out, creak(r, 0.8, 700, 260), 1.1, 0.12);
      mix(out, impact(r, 1.7, 1.3), 1.6, 0.72);
      for (let i = 0; i < 9; i++)
        mix(out, knock(r, 180 + r() * 420, 0.16), 0.5 + r() * 0.4, 0.75 + r() * 1.2);
      mix(out, rubble(r, 1.9, 90, 260, 3000), 0.9, 0.7);
      return drive(out, 1.9);
    },
  },
  bossDazed: {
    variants: 1,
    gain: 0.9,
    echo: 0.5,
    make: (r) => {
      const out = silence(1.7);
      mix(out, pluck(ring(1.6, 236, STEEL, 1.4, r, 0.7), 0.001, 1.4), 1);
      mix(
        out,
        giant(r, 1.1, (t) => 128 - t * 62 + Math.sin(t * 13) * 10, 0.2),
        1.2,
        0.08,
      );
      return drive(out, 1.6);
    },
  },
  bossStart: {
    variants: 1,
    gain: 1,
    echo: 0.7,
    make: (r) => {
      // The hammer stops. A breath. Then he turns around.
      const out = silence(3);
      mix(out, impact(r, 1.4, 1.2), 1.3);
      mix(out, handBell(r, 2.2, 1, 1), 0.5, 0.25);
      mix(
        out,
        giant(r, 1.5, (t) => 48 + t * 34, 0.7),
        1.3,
        1,
      );
      mix(out, swell(tone(2.6, 41, 'saw'), 0.7, 1.4), 0.35, 0.3);
      return drive(out, 1.7);
    },
  },
  bossPhase: {
    variants: 1,
    gain: 0.9,
    echo: 0.6,
    make: (r) => {
      const out = silence(2);
      mix(out, swell(ring(2, 262, GLASS, 3, r, 0.85), 0.25, 1.3), 1);
      for (let i = 0; i < 14; i++)
        mix(out, pluck(ring(0.3, 900 + r() * 2600, GLASS, 0.25, r, 0.7), 0.001, 0.25), 0.35, r() * 0.9);
      mix(out, thud(1.4, 100, 32, 1.2), 1.6);
      return drive(out, 1.5);
    },
  },
  bossFalls: {
    variants: 1,
    gain: 1,
    echo: 0.8,
    make: (r) => {
      // The last breath, the hammer, the body, and the curse leaving through the crystals
      const out = silence(5.4);
      mix(
        out,
        giant(r, 2.1, (t) => 126 - t * 42 + Math.sin(t * 19) * 7, 0.12),
        1.5,
      );
      mix(out, impact(r, 1.4, 1), 1.1, 1.35);
      mix(out, impact(r, 2, 1.45), 1.7, 2.3);
      mix(out, swell(ring(3.6, 294, GLASS, 4, r, 0.85), 0.3, 1.4), 0.9, 1.8);
      mix(out, handBell(r, 2.6, 1, 1), 0.55, 2.8);
      return drive(out, 1.5);
    },
  },
  graveSeal: {
    variants: 1,
    gain: 0.75,
    echo: 0.7,
    make: (r) => {
      const out = chime(r, [146.8, 220, 293.7, 440, 587.3], 0.3, 3.6);
      mix(
        out,
        swell(
          voice(r, 3.4, (t) => 73 + Math.sin(t * 5) * 0.6, 420, 980, 0.002),
          0.4,
          1.4,
        ),
        0.35,
      );
      return out;
    },
  },
  /** He swings at the vein while nobody disturbs him. */
  bossWork: {
    variants: 3,
    gain: 0.6,
    echo: 0.7,
    make: (r) => {
      const out = silence(1.5);
      mix(out, pluck(ring(1.4, 410 + r() * 24, STEEL, 1.1, r, 0.72), 0.0008, 1.1), 1);
      mix(out, pluck(ring(1.4, 1240, GLASS, 0.9, r, 0.6), 0.001, 0.9), 0.4);
      mix(out, thud(0.4, 140, 60, 0.3), 1);
      mix(out, rubble(r, 0.8, 16, 500, 3000), 0.4, 0.05);
      return out;
    },
  },
  bossStep: {
    variants: 3,
    gain: 0.5,
    echo: 0.35,
    make: (r) => {
      const out = silence(0.42);
      mix(out, thud(0.4, 96, 40, 0.3), 1.6);
      mix(out, pluck(filter(whiteNoise(0.24, r), 'low', 900, 1), 0.002, 0.16), 0.6);
      mix(out, chain(r, 0.24, 3), 0.18, 0.05);
      return out;
    },
  },
} satisfies Record<string, SoundDef>;
