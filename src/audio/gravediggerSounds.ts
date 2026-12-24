import { drive, filter, mix, pluck, ring, type Signal, silence, swell, whiteNoise } from './dsp.ts';
import { blend, grind } from './fireParts.ts';
import { BELL, click, creak, jingle, knock, rubble, type SoundDef, STEEL, thud, whoosh } from './parts.ts';
import { backwards, bones, dirge, mirrored, slab, whispers } from './tombParts.ts';

type Random = () => number;

/** The small bells on his hat. They were meant to tell people that somebody is being carried past. */
function bells(r: Random, length: number, count: number, pitch = 1): Signal {
  const out = silence(length);
  for (let i = 0; i < count; i++)
    mix(
      out,
      pluck(ring(0.5, (1180 + r() * 420) * pitch, BELL, 0.4, r, 0.42), 0.0008, 0.38),
      0.4 + r() * 0.5,
      ((i + r() * 0.5) / count) * Math.max(0, length - 0.45),
    );
  return out;
}

/** The blade of the spade: dull iron, worn thin by sixty years of stones. */
const spade = (r: Random, pitch: number, tail: number): Signal =>
  mix(pluck(ring(tail * 1.2, pitch, STEEL, tail, r, 0.6), 0.0008, tail), click(r, 1500, 0.02), 0.6);

/** Damp earth. */
function earth(r: Random, length: number, weight: number): Signal {
  const out = rubble(r, length, Math.round(length * 60), 220, 1300);
  mix(out, pluck(filter(whiteNoise(length, r), 'band', 330, 0.9), 0.01, length * 0.7), weight);
  return out;
}

/** The blade goes into the ground. */
const cut = (r: Random, pitch = 1): Signal =>
  blend(
    0.34,
    [filter(pluck(whiteNoise(0.16, r), 0.004, 0.12), 'band', 1500 * pitch, 1), 1.1],
    [spade(r, 610 * pitch, 0.16), 0.35],
    [earth(r, 0.26, 0.9), 1.1, 0.05],
  );

/** He has a cloth over his mouth and has not spoken for a long time. He hums. */
const hum = (r: Random, length: number, pitch: (t: number) => number, peak: number, sharp = 1.1): Signal =>
  drive(
    swell(
      mix(
        filter(dirge(r, length, pitch, 'u', 0.35), 'low', 1300),
        dirge(r, length, (t) => pitch(t) * 2, 'o', 0.2),
        0.35,
      ),
      peak,
      sharp,
    ),
    1.8,
  );

/** The coffin on his back, and the chain that holds it. */
const load = (r: Random, length: number): Signal =>
  blend(length, [creak(r, length, 520, 940), 0.8], [filter(jingle(r, length, 5), 'low', 3600), 0.35]);

/** Every sound of the Gravedigger: iron, earth, wood, small bells, and one voice that only hums. */
export const GRAVEDIGGER_SOUNDS = {
  // ---- Warnings
  warnSpade: {
    variants: 3,
    gain: 0.75,
    echo: 0.35,
    make: (r) =>
      blend(
        0.6,
        [load(r, 0.5), 0.7],
        [swell(grind(r, 0.55, 900, 2100), 0.92, 1.4), 1],
        [hum(r, 0.54, (t) => 118 + t * 90, 0.92), 0.8],
      ),
  },
  warnSpadeBack: {
    variants: 3,
    gain: 0.72,
    echo: 0.3,
    make: (r) =>
      blend(
        0.44,
        [swell(grind(r, 0.4, 1200, 2600), 0.92, 1.4), 1],
        [hum(r, 0.4, (t) => 146 + t * 130, 0.92), 0.8],
      ),
  },
  warnSpadeChop: {
    variants: 2,
    gain: 0.95,
    echo: 0.45,
    make: (r) =>
      // The spade goes up, the bells slide back, and he breathes in for a long time
      blend(
        1.04,
        [bells(r, 0.7, 4), 0.5],
        [load(r, 0.8), 0.8],
        [hum(r, 1, (t) => 88 + t * t * 130, 0.95, 1.2), 1.2],
        [mirrored(r, 1, 330, STEEL), 0.7],
      ),
  },
  warnSpadePat: {
    variants: 3,
    gain: 0.7,
    echo: 0.25,
    make: (r) =>
      blend(
        0.42,
        [spade(r, 720, 0.2), 0.5],
        [hum(r, 0.38, (t) => 190 + t * 150, 0.9), 0.9],
        [bells(r, 0.4, 2), 0.35],
      ),
  },
  warnSpadeReap: {
    variants: 2,
    gain: 0.9,
    echo: 0.4,
    make: (r) =>
      blend(
        0.8,
        [backwards(whoosh(r, 0.36, 260, 1200, 0.2, 1)), 0.8],
        [backwards(whoosh(r, 0.36, 330, 1700, 0.2, 1)), 1, 0.4],
        [hum(r, 0.78, (t) => 104 + (t > 0.4 ? 52 : 0) + t * 60, 0.93), 1],
        [bells(r, 0.75, 6), 0.4],
      ),
  },
  warnGraveLeap: {
    variants: 2,
    gain: 0.92,
    echo: 0.4,
    make: (r) =>
      // He goes down on his knees with everything he carries
      drive(
        blend(
          0.8,
          [load(r, 0.6), 1.1],
          [hum(r, 0.78, (t) => 150 - t * 90 + t * t * 290, 0.94, 1.2), 1.2],
          [thud(0.24, 170, 82, 0.2), 0.7, 0.08],
        ),
        1.3,
      ),
  },
  warnGraveLeapAgain: {
    variants: 2,
    gain: 0.9,
    echo: 0.35,
    make: (r) =>
      drive(
        blend(
          0.7,
          [load(r, 0.4), 0.9],
          [hum(r, 0.68, (t) => 185 - t * 70 + t * t * 420, 0.94, 1.2), 1.2],
          [spade(r, 440, 0.2), 0.4, 0.05],
        ),
        1.3,
      ),
  },
  warnGravePlough: {
    variants: 2,
    gain: 0.95,
    echo: 0.4,
    make: (r) =>
      // The blade scrapes over the stones, twice, like the hoof of a bull
      blend(
        0.95,
        [pluck(grind(r, 0.34, 700, 1500), 0.02, 0.3), 1.2, 0.04],
        [pluck(grind(r, 0.42, 850, 2000), 0.02, 0.4), 1.4, 0.44],
        [hum(r, 0.92, (t) => 96 + t * 110, 0.94, 1.1), 1],
      ),
  },
  warnGravePloughAgain: {
    variants: 2,
    gain: 0.92,
    echo: 0.35,
    make: (r) =>
      // He turns round on his heel, and the blade never leaves the floor
      blend(
        0.72,
        [swell(grind(r, 0.7, 900, 2500), 0.9, 1), 1.4],
        [hum(r, 0.7, (t) => 130 + t * 170, 0.94, 1.1), 1],
      ),
  },
  warnGraveStep: {
    variants: 3,
    gain: 0.55,
    echo: 0.25,
    make: (r) => blend(0.36, [bells(r, 0.34, 3), 0.6], [thud(0.16, 210, 110, 0.13), 0.7]),
  },
  warnGraveDig: {
    variants: 2,
    gain: 0.85,
    echo: 0.4,
    make: (r) =>
      blend(
        0.62,
        [cut(r, 0.9), 1.2, 0.02],
        [hum(r, 0.6, (t) => 131 - t * 24, 0.5, 0.9), 0.8],
        [earth(r, 0.3, 0.7), 0.8, 0.3],
      ),
  },
  warnGraveRows: {
    variants: 2,
    gain: 0.9,
    echo: 0.5,
    make: (r) =>
      blend(
        0.85,
        [slab(r, 0.8, 240, 620), 0.9],
        [hum(r, 0.82, (t) => (t < 0.28 ? 110 : t < 0.56 ? 131 : 165), 0.93, 0.9), 1],
        [mirrored(r, 0.8, 294, BELL), 0.6],
      ),
  },
  warnGraveKnock: {
    variants: 1,
    gain: 0.9,
    echo: 0.6,
    make: (r) =>
      // He bends down and listens at the floor
      blend(
        1,
        [load(r, 0.6), 0.6],
        [swell(whispers(r, 0.95, 13), 0.7, 0.9), 1.1],
        [hum(r, 0.95, (t) => 123 - t * 20, 0.6, 0.9), 0.7],
      ),
  },
  warnGraveHush: {
    variants: 1,
    gain: 0.85,
    echo: 0.6,
    make: (r) =>
      blend(
        0.62,
        [filter(jingle(r, 0.4, 3), 'low', 4200), 0.7],
        [backwards(pluck(filter(whiteNoise(0.58, r), 'band', 1900, 1.4), 0.002, 0.5)), 0.6],
        [hum(r, 0.6, (t) => 175 - t * 90, 0.8, 1), 0.9],
      ),
  },
  warnGraveAmen: {
    variants: 1,
    gain: 0.95,
    echo: 0.6,
    make: (r) =>
      drive(
        blend(0.9, [hum(r, 0.88, (t) => 82 + t * 60, 0.95, 1.2), 1.4], [mirrored(r, 0.88, 220, BELL), 0.9]),
        1.3,
      ),
  },

  // ---- Blows
  spadeSwings: {
    variants: 4,
    gain: 0.75,
    echo: 0.25,
    make: (r) =>
      blend(
        0.42,
        [whoosh(r, 0.36, 230, 1500 + r() * 300, 0.4, 1.3), 1.2],
        [pluck(ring(0.34, 470 + r() * 40, STEEL, 0.26, r, 0.4), 0.05, 0.24), 0.28, 0.06],
      ),
  },
  spadeChops: {
    variants: 2,
    gain: 1,
    echo: 0.45,
    make: (r) =>
      // The edge is stuck in the stone and hums on for a while
      drive(
        blend(
          1.1,
          [whoosh(r, 0.2, 300, 1900, 0.8, 1), 0.7],
          [thud(0.45, 230, 78, 0.38), 1.5, 0.1],
          [spade(r, 392, 0.8), 0.9, 0.1],
          [rubble(r, 0.7, 34, 380, 2100), 0.9, 0.12],
        ),
        1.5,
      ),
  },
  spadePats: {
    variants: 3,
    gain: 0.9,
    echo: 0.3,
    make: (r) =>
      // Flat iron
      blend(
        0.7,
        [whoosh(r, 0.16, 400, 1700, 0.8, 0.8), 0.7],
        [pluck(ring(0.6, 545 + r() * 30, BELL, 0.5, r, 0.7), 0.0008, 0.44), 1, 0.07],
        [thud(0.2, 250, 120, 0.16), 0.9, 0.07],
      ),
  },
  spadeReaps: {
    variants: 1,
    gain: 0.85,
    echo: 0.35,
    make: (r) => {
      const out = silence(2);
      for (let i = 0; i < 5; i++) {
        const f = 1150 + i * 130;
        mix(out, whoosh(r, 0.42, 210, f, 0.45, 1.4), 1.1 - i * 0.05, i * 0.37);
        mix(out, bells(r, 0.6, 2, 1 + i * 0.03), 0.22, i * 0.37);
      }
      return mix(out, filter(jingle(r, 1.9, 16), 'low', 4200), 0.25);
    },
  },
  graveJumps: {
    variants: 2,
    gain: 0.85,
    echo: 0.3,
    make: (r) =>
      blend(
        0.6,
        [thud(0.2, 190, 90, 0.17), 1],
        [whoosh(r, 0.5, 240, 1300, 0.35, 1.2), 1.2, 0.02],
        [load(r, 0.4), 0.7, 0.05],
      ),
  },
  graveLands: {
    variants: 2,
    gain: 1,
    echo: 0.45,
    make: (r) =>
      drive(
        blend(
          1,
          [thud(0.5, 210, 66, 0.44), 1.6],
          [spade(r, 350, 0.5), 0.6],
          [earth(r, 0.85, 0.6), 1.2, 0.02],
          [knock(r, 170, 0.16), 0.9, 0.05],
          [bells(r, 0.8, 5), 0.3, 0.04],
        ),
        1.5,
      ),
  },
  gravePloughs: {
    variants: 1,
    gain: 0.9,
    echo: 0.35,
    make: (r) =>
      // Iron through stone, and heavy boots behind it
      {
        const out = swell(grind(r, 1.5, 620, 1500), 0.3, 0.7);
        mix(out, rubble(r, 1.5, 90, 420, 2200), 0.9);
        for (let i = 0; i < 6; i++) mix(out, thud(0.18, 180, 92, 0.15), 0.8, 0.02 + i * 0.22);
        return mix(out, load(r, 1.4), 0.4);
      },
  },
  spadeDigs: {
    variants: 4,
    gain: 0.75,
    echo: 0.35,
    make: (r) =>
      // Into the earth, and over the shoulder
      blend(0.95, [cut(r, 0.95 + r() * 0.1), 1.2], [earth(r, 0.42, 0.5), 0.9, 0.46]),
  },
  graveRowsRise: {
    variants: 2,
    gain: 0.95,
    echo: 0.5,
    make: (r) => {
      const out = silence(1.3);
      for (let i = 0; i < 6; i++) {
        mix(out, thud(0.2, 220 + i * 16, 100, 0.16), 0.9 - i * 0.07, i * 0.12);
        mix(out, slab(r, 0.24, 420 + i * 40, 900), 0.8 - i * 0.06, i * 0.12);
      }
      return drive(mix(out, rubble(r, 1.2, 40, 500, 2300), 0.7, 0.05), 1.3);
    },
  },
  graveAmens: {
    variants: 1,
    gain: 1,
    echo: 0.7,
    make: (r) =>
      // The bell of a church that is not there
      drive(
        blend(
          2,
          [pluck(ring(1.95, 220, BELL, 1.7, r, 0.55), 0.001, 1.7), 1.2],
          [hum(r, 1.2, (t) => 110 - t * 12, 0.1, 0.9), 1.4],
          [thud(0.5, 180, 70, 0.44), 1.1],
        ),
        1.4,
      ),
  },

  // ---- Graves
  graveSags: {
    variants: 3,
    gain: 1.15,
    echo: 0.35,
    make: (r) =>
      // The floor gives way, slowly at first
      blend(
        0.95,
        [swell(rubble(r, 0.9, 40, 260, 1500), 0.8, 1), 1.3],
        [creak(r, 0.8, 380, 760), 0.6],
        [swell(slab(r, 0.9, 200, 430), 0.85, 1.2), 0.7],
      ),
  },
  graveOpens: {
    variants: 3,
    gain: 0.95,
    echo: 0.5,
    make: (r) =>
      drive(
        blend(
          1.05,
          [thud(0.42, 200, 72, 0.36), 1.3],
          [earth(r, 1, 0.8), 1.5],
          [knock(r, 150, 0.14), 0.6, 0.16],
          [bones(r, 0.4, 4, 380, 900), 0.4, 0.3],
        ),
        1.3,
      ),
  },
  graveCloses: {
    variants: 2,
    gain: 0.6,
    echo: 0.35,
    make: (r) => blend(1.2, [swell(rubble(r, 1.15, 90, 240, 1200), 0.4, 0.8), 1.3], [earth(r, 1, 0.5), 0.8]),
  },
  graveKnocks: {
    variants: 1,
    gain: 0.95,
    echo: 0.7,
    make: (r) =>
      blend(0.6, [knock(r, 148, 0.22), 1.3], [thud(0.3, 200, 96, 0.26), 1.1], [bells(r, 0.5, 1), 0.2]),
  },
  graveAnswers: {
    variants: 1,
    gain: 0.95,
    echo: 0.7,
    make: (r) =>
      // Somebody knocks back from below
      drive(
        blend(
          1.5,
          [knock(r, 128, 0.24), 1.4],
          [thud(0.36, 200, 80, 0.3), 1.2],
          [filter(knock(r, 250, 0.12), 'low', 1300), 0.8, 0.34],
          [filter(knock(r, 262, 0.12), 'low', 1300), 0.9, 0.5],
          [dirge(r, 0.9, (t) => 196 - t * 60, 'o', 0.5), 0.7, 0.55],
        ),
        1.3,
      ),
  },
  coffinFalls: {
    variants: 1,
    gain: 1,
    echo: 0.6,
    make: (r) => {
      // The chain runs out, sixty years of oak hit the floor, and the lid stays shut
      const out = filter(jingle(r, 0.7, 14), 'low', 4600);
      const whole = silence(2.2);
      mix(whole, out, 0.7);
      mix(whole, thud(0.6, 190, 62, 0.5), 1.6, 0.52);
      mix(whole, knock(r, 132, 0.3), 1.4, 0.52);
      mix(whole, knock(r, 171, 0.24), 1, 0.74);
      mix(whole, creak(r, 0.8, 700, 330), 0.8, 0.86);
      mix(whole, rubble(r, 0.9, 30, 300, 1500), 0.8, 0.54);
      return drive(whole, 1.3);
    },
  },
  lampCovered: {
    variants: 1,
    gain: 0.8,
    echo: 0.6,
    make: (r) =>
      blend(
        0.8,
        [
          pluck(
            filter(whiteNoise(0.5, r), 'band', (t) => 2300 - t * 3600, 1.2),
            0.01,
            0.4,
          ),
          0.9,
        ],
        [spade(r, 1240, 0.18), 0.4],
        [thud(0.3, 170, 84, 0.26), 0.7, 0.04],
      ),
  },
  lampShown: {
    variants: 1,
    gain: 0.75,
    echo: 0.5,
    make: (r) =>
      blend(
        0.7,
        [spade(r, 1420, 0.2), 0.4],
        [
          swell(
            filter(whiteNoise(0.6, r), 'band', (t) => 700 + t * 2100, 1.2),
            0.35,
            1,
          ),
          0.8,
          0.03,
        ],
      ),
  },

  // ---- The course of the fight
  diggerStart: {
    variants: 1,
    gain: 1,
    echo: 0.7,
    make: (r) =>
      // One last shovel, he puts the spade down, and the bells turn round
      drive(
        blend(
          3,
          [cut(r), 1.2],
          [earth(r, 0.4, 0.5), 0.9, 0.44],
          [spade(r, 392, 0.7), 0.8, 1.05],
          [bells(r, 1.1, 7), 0.6, 1.2],
          [hum(r, 1.7, (t) => (t < 0.5 ? 110 : t < 0.95 ? 131 : 98), 0.25, 0.8), 1.5, 1.25],
        ),
        1.4,
      ),
  },
  diggerPhase: {
    variants: 1,
    gain: 1,
    echo: 0.7,
    make: (r) =>
      drive(
        blend(
          2.2,
          [pluck(ring(2.1, 185, BELL, 1.8, r, 0.55), 0.001, 1.8), 1.1],
          [hum(r, 2, (t) => 208 - t * 46 + Math.sin(t * 26) * 7, 0.12, 0.8), 1.5],
          [bells(r, 1.2, 8, 0.9), 0.4, 0.1],
        ),
        1.5,
      ),
  },
  diggerFalls: {
    variants: 1,
    gain: 1,
    echo: 0.5,
    make: (r) =>
      // Into his own hole. The bells and the lantern come after him
      drive(
        blend(
          1.6,
          [hum(r, 0.4, (t) => 260 - t * 330, 0.2, 0.8), 1.1],
          [thud(0.5, 210, 64, 0.44), 1.6, 0.24],
          [earth(r, 1.1, 0.7), 1.3, 0.26],
          [bells(r, 1, 8, 1.1), 0.6, 0.28],
          [knock(r, 140, 0.2), 1, 0.3],
        ),
        1.4,
      ),
  },
  diggerDazed: {
    variants: 1,
    gain: 0.85,
    echo: 0.45,
    make: (r) =>
      blend(
        1.3,
        [bells(r, 1.2, 8), 0.7],
        [hum(r, 1.2, (t) => 165 - t * 55 + Math.sin(t * 34) * 12, 0.12, 0.8), 1.2],
        [spade(r, 330, 0.3), 0.6, 0.12],
      ),
  },
  diggerRests: {
    variants: 1,
    gain: 1,
    echo: 0.8,
    make: (r) =>
      // He hums his song to the end for once. Then it is his turn, and somebody else fills it in
      drive(
        blend(
          5,
          [thud(0.5, 200, 66, 0.44), 1.2],
          [hum(r, 0.75, () => 110, 0.2, 0.8), 1.1, 0.3],
          [hum(r, 0.6, () => 131, 0.2, 0.8), 1.05, 1],
          [hum(r, 0.6, () => 123.5, 0.2, 0.8), 1, 1.55],
          [hum(r, 1.4, (t) => 110 - t * 3, 0.15, 0.8), 1, 2.1],
          [bells(r, 1.6, 6, 0.95), 0.4, 1.6],
          [earth(r, 1.7, 0.5), 1.1, 3],
          [pluck(ring(1.6, 220, BELL, 1.4, r, 0.5), 0.001, 1.4), 0.7, 3.3],
        ),
        1.3,
      ),
  },
  interred: {
    variants: 2,
    gain: 0.85,
    echo: 0.45,
    make: (r) =>
      blend(
        1.2,
        [thud(0.36, 200, 78, 0.3), 1.2],
        [earth(r, 1.1, 0.7), 1.3, 0.04],
        [pluck(ring(1, 294, BELL, 0.8, r, 0.4), 0.001, 0.8), 0.6, 0.1],
      ),
  },
} satisfies Record<string, SoundDef>;
