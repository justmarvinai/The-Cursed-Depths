import {
  drive,
  filter,
  mix,
  pluck,
  ring,
  type Signal,
  seconds,
  silence,
  swell,
  tone,
  whiteNoise,
} from './dsp.ts';
import {
  BELL,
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

/** A burning fuse: hissing with crackles. */
function fuse(r: Random, length: number, rise: number): Signal {
  const out = filter(whiteNoise(length, r), 'high', 3800, 0.8);
  for (let i = 0; i < out.length; i++) out[i] *= 0.35 + rise * 0.65 * (i / out.length) ** 2;
  for (let i = 0; i < length * 38; i++)
    mix(out, click(r, 2500 + r() * 3000, 0.008), 0.35 + r() * 0.6, r() * (length - 0.02));
  return out;
}

function explosion(r: Random, length: number, deep: number): Signal {
  const out = silence(length);
  mix(out, click(r, 900, 0.05), 1.2);
  mix(
    out,
    pluck(
      filter(whiteNoise(length, r), 'low', (t) => 190 + 5200 * Math.exp(-t * 9), 0.9),
      0.001,
      length * 0.8,
    ),
    1.7,
  );
  mix(out, thud(length * 0.9, 150, deep, length * 0.75), 2);
  mix(out, rubble(r, length, 60, 400, 3800), 0.6, 0.12);
  return drive(out, 2.6);
}

/** Voices of the new enemies, traps, explosions, lasting effects and potions. */
export const DANGER_SOUNDS = {
  // ---- Warnings. Every attack is recognisable with closed eyes.
  warnSwoop: {
    variants: 3,
    gain: 0.5,
    echo: 0.3,
    make: (r) => {
      // A screech that climbs in steps, with beating wings below it
      const out = silence(0.62);
      mix(
        out,
        swell(
          voice(r, 0.6, (t) => 1900 + Math.floor(t * 9) * 170 + Math.sin(t * 240) * 160, 3100, 5200, 0.006),
          0.82,
          1.2,
        ),
        0.9,
      );
      for (let i = 0; i < 5; i++)
        mix(out, pluck(filter(whiteNoise(0.07, r), 'low', 620, 1.4), 0.012, 0.06), 0.9, i * 0.11);
      return out;
    },
  },
  warnThrow: {
    variants: 3,
    gain: 0.6,
    echo: 0.28,
    make: (r) => {
      // The match, then a low chuckle over the hissing fuse
      const out = silence(0.74);
      mix(
        out,
        swell(
          filter(whiteNoise(0.2, r), 'band', (t) => 1800 + t * 14000, 1.4),
          0.5,
          1.4,
        ),
        0.9,
      );
      mix(out, fuse(r, 0.64, 0.6), 0.42, 0.09);
      for (let i = 0; i < 3; i++)
        mix(
          out,
          swell(
            voice(r, 0.12, (t) => 175 - i * 14 - t * 190, 620, 1350, 0.004),
            0.3,
            1.2,
          ),
          0.95,
          0.16 + i * 0.165,
        );
      return drive(out, 1.4);
    },
  },
  warnBash: {
    variants: 3,
    gain: 0.76,
    echo: 0.42,
    make: (r) => {
      // A big man breathing in behind groaning planks
      const out = silence(0.86);
      mix(out, creak(r, 0.82, 340, 820), 1.1);
      mix(
        out,
        swell(
          voice(r, 0.82, (t) => 50 + t * 44 + r(), 240, 610, 0.003),
          0.86,
          1.5,
        ),
        1.2,
      );
      mix(
        out,
        swell(
          filter(whiteNoise(0.82, r), 'low', (t) => 120 + t * 260, 1.3),
          0.9,
          2,
        ),
        0.9,
      );
      return drive(out, 1.7);
    },
  },
  warnShove: {
    variants: 3,
    gain: 0.62,
    echo: 0.3,
    make: (r) => {
      const out = silence(0.5);
      mix(out, creak(r, 0.42, 700, 1200), 0.8);
      mix(
        out,
        swell(
          voice(r, 0.44, (t) => 74 + t * 62, 330, 820, 0.004),
          0.6,
          1.4,
        ),
        1.1,
      );
      return drive(out, 1.6);
    },
  },
  warnBurst: {
    variants: 2,
    gain: 0.62,
    echo: 0.75,
    make: (r) => {
      // A choir that is sung backwards: soft, then suddenly close
      const out = silence(0.84);
      for (const [f, g] of [
        [220, 1],
        [233, 0.8],
        [330, 0.6],
        [466, 0.45],
      ])
        mix(
          out,
          swell(
            voice(r, 0.82, (t) => f * (1 + t * 0.22), 700, 1150, 0.0012),
            0.94,
            2.4,
          ),
          g,
        );
      mix(out, swell(ring(0.82, 880, GLASS, 3, r, 0.6), 0.94, 2.6), 0.5);
      return out;
    },
  },
  // ---- Blows
  swoop: {
    variants: 3,
    gain: 0.42,
    echo: 0.2,
    make: (r) => {
      const out = whoosh(r, 0.42, 700, 2900, 0.4, 0.6);
      for (let i = 0; i < 4; i++)
        mix(out, pluck(filter(whiteNoise(0.05, r), 'low', 800, 1.2), 0.006, 0.045), 0.6, 0.04 + i * 0.075);
      return out;
    },
  },
  slamWood: {
    variants: 3,
    gain: 0.9,
    echo: 0.45,
    make: (r) => {
      const out = silence(0.9);
      mix(out, knock(r, 150 + r() * 20, 0.4), 1.3);
      mix(out, knock(r, 262 + r() * 40, 0.22), 0.7, 0.012);
      mix(out, thud(0.7, 150, 36, 0.55), 1.7);
      mix(out, rubble(r, 0.8, 26, 380, 2600), 0.6, 0.04);
      return drive(out, 1.9);
    },
  },
  cursedBlast: {
    variants: 2,
    gain: 0.85,
    echo: 0.7,
    make: (r) => {
      const out = silence(1.3);
      mix(out, thud(1.1, 210, 40, 0.8), 1.6);
      mix(out, pluck(ring(1.2, 392, BELL, 1.1, r, 0.6), 0.001, 1.1), 0.7);
      mix(out, whoosh(r, 0.6, 2600, 300, 0.1, 1.2), 1.1);
      mix(out, pluck(filter(whiteNoise(0.5, r), 'low', 1600, 1), 0.001, 0.4), 0.8);
      return drive(out, 1.7);
    },
  },
  block: {
    variants: 4,
    gain: 0.72,
    echo: 0.25,
    make: (r) => {
      // Dull and hard: clearly no flesh
      const out = silence(0.36);
      mix(out, knock(r, 330 + r() * 60, 0.13), 1.2);
      mix(out, knock(r, 520 + r() * 80, 0.08), 0.6, 0.006);
      mix(out, ring(0.34, 1150 + r() * 200, STEEL, 0.2, r, 0.7), 0.3);
      return drive(out, 1.5);
    },
  },
  guardBreak: {
    variants: 2,
    gain: 0.95,
    echo: 0.45,
    make: (r) => {
      const out = silence(1.1);
      for (let i = 0; i < 6; i++)
        mix(out, knock(r, 200 + r() * 420, 0.1 + r() * 0.12), 0.9, i * 0.028 * (1 + r()));
      mix(out, thud(0.6, 170, 42, 0.45), 1.4);
      mix(out, rubble(r, 1, 34, 700, 3000), 0.8, 0.08);
      mix(
        out,
        swell(
          voice(r, 0.5, (t) => 120 - t * 70, 380, 900, 0.004),
          0.15,
          1.3,
        ),
        0.7,
        0.12,
      );
      return drive(out, 1.8);
    },
  },
  wallSlam: {
    variants: 3,
    gain: 0.75,
    echo: 0.35,
    make: (r) => {
      const out = silence(0.7);
      mix(out, thud(0.5, 160, 46, 0.32), 1.5);
      mix(out, pluck(filter(whiteNoise(0.2, r), 'low', 900, 1), 0.001, 0.16), 1.1);
      mix(out, rubble(r, 0.65, 26, 500, 3200), 0.9, 0.03);
      return drive(out, 1.7);
    },
  },
  // ---- Explosives
  fuse: { variants: 2, gain: 0.3, echo: 0.12, make: (r) => fuse(r, 1.4, 1) },
  ticking: {
    variants: 1,
    gain: 1.1,
    echo: 0.2,
    make: (r) => {
      // Five beats, each closer to the next
      const out = silence(1.3);
      for (const [i, at] of [0, 0.36, 0.66, 0.9, 1.06, 1.17].entries())
        mix(out, pluck(ring(0.16, 1240 + i * 60, GLASS, 0.14, r, 0.5), 0.001, 0.14), 0.8 + i * 0.06, at);
      return out;
    },
  },
  bombReturn: {
    variants: 2,
    gain: 0.7,
    echo: 0.3,
    make: (r) => {
      const out = silence(0.6);
      mix(out, knock(r, 640, 0.1), 1.1);
      mix(out, pluck(ring(0.55, 1720 + r() * 90, STEEL, 0.5, r, 0.7), 0.001, 0.5), 0.7);
      mix(out, whoosh(r, 0.34, 700, 3000, 0.25, 0.5), 0.9);
      return out;
    },
  },
  blast: { variants: 3, gain: 0.9, echo: 0.5, make: (r) => explosion(r, 1.7, 30 + r() * 4) },
  // ---- Traps
  spikesClick: {
    variants: 2,
    gain: 1.1,
    echo: 0.3,
    make: (r) => {
      // The plate gives way, then the spring is wound
      const out = silence(0.58);
      mix(out, ring(0.2, 460, STEEL, 0.12, r, 0.72), 1);
      mix(out, thud(0.12, 160, 80, 0.09), 1);
      for (let i = 0; i < 8; i++)
        mix(
          out,
          ring(0.05, 1500 + i * 120, STEEL, 0.035, r, 0.6),
          0.5 + i * 0.05,
          0.14 + i * 0.052 - i * i * 0.0012,
        );
      return out;
    },
  },
  spikesStrike: {
    variants: 2,
    gain: 0.75,
    echo: 0.35,
    make: (r) => {
      const out = silence(0.8);
      mix(out, whoosh(r, 0.16, 1500, 5200, 0.6, 0.1), 0.9);
      mix(out, pluck(ring(0.75, 1480 + r() * 80, STEEL, 0.6, r, 0.78), 0.001, 0.6), 0.9, 0.03);
      mix(out, thud(0.3, 190, 60, 0.2), 1.1, 0.03);
      return drive(out, 1.5);
    },
  },
  cart: {
    variants: 1,
    gain: 0.85,
    echo: 0.4,
    make: (r) => {
      // The rails begin to sing, a bell, and after 1.6 seconds the cart thunders past.
      const out = silence(3.7);
      const near = (t: number): number => (t < 1.6 ? (t / 1.6) ** 1.6 : Math.max(0, 1 - (t - 2.5) / 1.2));
      const shape = (s: Signal, power: number): Signal => {
        for (let i = 0; i < s.length; i++) s[i] *= Math.min(1, near(i / 44100)) ** power;
        return s;
      };
      mix(out, shape(ring(3.7, 610, [1, 1.006, 2.01, 3.02, 4.1], 40, r, 0.6), 1.2), 0.4);
      for (let i = 0; i < 4; i++)
        mix(out, pluck(ring(0.5, 1320, BELL, 0.4, r, 0.6), 0.001, 0.4), 0.3 + i * 0.1, 0.05 + i * 0.4);
      const roll = filter(whiteNoise(2.1, r), 'low', 320, 1.2);
      mix(roll, filter(whiteNoise(2.1, r), 'band', 1700, 1.4), 0.4);
      for (let i = 0; i < roll.length; i++) {
        const t = i / 44100;
        roll[i] *= Math.min(1, t / 0.18) * Math.max(0, 1 - Math.max(0, t - 0.8) / 1.25) ** 1.5;
      }
      mix(out, roll, 1.8, 1.55);
      for (let i = 0; i < 17; i++)
        mix(out, thud(0.12, 210, 90, 0.08), 0.8 * (1 - i / 20), 1.58 + i * 0.062 + (i % 2) * 0.018);
      return drive(out, 1.5);
    },
  },
  cartHit: {
    variants: 2,
    gain: 0.95,
    echo: 0.4,
    make: (r) => {
      const out = silence(0.9);
      mix(out, thud(0.6, 180, 38, 0.45), 1.6);
      mix(out, ring(0.85, 330 + r() * 40, STEEL, 0.6, r, 0.75), 0.8);
      mix(out, click(r, 1500, 0.04), 1);
      return drive(out, 2);
    },
  },
  /** Somebody has pushed a cart: iron wheels on stone, faster and faster. */
  cartRolls: {
    variants: 2,
    gain: 0.6,
    echo: 0.35,
    make: (r) => {
      const out = silence(2.2);
      mix(out, creak(r, 0.4, 210, 330), 0.5);
      const roll = filter(whiteNoise(2.1, r), 'low', 380, 1.1);
      mix(roll, filter(whiteNoise(2.1, r), 'band', 1500, 1.3), 0.35);
      for (let i = 0; i < roll.length; i++) {
        const t = i / 44100;
        roll[i] *= Math.min(1, t / 0.5) * Math.max(0, 1 - Math.max(0, t - 1) / 1.1) ** 1.3;
      }
      mix(out, roll, 1.5, 0.08);
      // Joints and stones under the wheels, closer and closer together.
      for (let i = 0, t = 0.1; t < 1.9; i++, t += Math.max(0.075, 0.24 - i * 0.022))
        mix(
          out,
          thud(0.11, 230, 95, 0.07),
          0.75 * Math.min(1, 0.4 + t) * Math.max(0.15, 1 - t / 2.1),
          t + (i % 2) * 0.02,
        );
      return drive(out, 1.4);
    },
  },
  /** It has met something harder: a bowl of iron that bursts, and all the ore that was in it. */
  cartBreaks: {
    variants: 2,
    gain: 0.8,
    echo: 0.4,
    make: (r) => {
      const out = silence(1.8);
      mix(out, thud(0.7, 170, 36, 0.5), 1.5);
      mix(out, ring(1.1, 250 + r() * 30, STEEL, 0.7, r, 0.78), 0.75);
      mix(out, ring(0.7, 410 + r() * 40, STEEL, 0.4, r, 0.7), 0.4, 0.09);
      mix(out, click(r, 1400, 0.05), 1);
      mix(out, rubble(r, 1.5, 46, 300, 3000), 1, 0.06);
      // A wheel falls over, long after everything else.
      for (const [i, at] of [0.8, 1, 1.13, 1.22, 1.28].entries())
        mix(out, pluck(ring(0.3, 520 + i * 18, STEEL, 0.2, r, 0.6), 0.001, 0.14), 0.3 - i * 0.04, at);
      return drive(out, 1.7);
    },
  },
  rockWarn: {
    variants: 3,
    gain: 1.15,
    echo: 0.5,
    make: (r) => {
      const out = silence(1.25);
      mix(out, rubble(r, 1.2, 44, 1400, 5200), 0.8);
      for (let i = 0; i < 3; i++) mix(out, knock(r, 120 + r() * 60, 0.12), 0.9, i * 0.36 + r() * 0.05);
      mix(out, swell(filter(whiteNoise(1.2, r), 'low', 150, 1.6), 0.9, 1.5), 1.8);
      return out;
    },
  },
  rockFall: {
    variants: 3,
    gain: 0.95,
    echo: 0.5,
    make: (r) => {
      const out = silence(1.3);
      mix(out, thud(0.9, 130, 33, 0.7), 1.9);
      mix(out, pluck(filter(whiteNoise(0.4, r), 'low', 1300, 0.9), 0.001, 0.32), 1.4);
      mix(out, rubble(r, 1.25, 70, 300, 2800), 1, 0.02);
      return drive(out, 2);
    },
  },
  mire: {
    variants: 3,
    gain: 0.26,
    echo: 0.35,
    make: (r) => {
      const out = silence(0.7);
      for (let i = 0; i < 7; i++) {
        const f = 150 + r() * 240;
        mix(
          out,
          pluck(
            tone(0.09, (t) => f * (1 + t * 9)),
            0.006,
            0.07,
          ),
          0.5 + r() * 0.5,
          r() * 0.58,
        );
      }
      return mix(out, swell(filter(whiteNoise(0.7, r), 'low', 420, 2), 0.3, 1.4), 0.6);
    },
  },
  // ---- Elites
  eliteSpawn: {
    variants: 2,
    gain: 0.8,
    echo: 0.75,
    make: (r) => {
      // A horn made of bone
      const out = silence(1.9);
      for (const [f, g] of [
        [73, 1],
        [110, 0.7],
        [77.5, 0.6],
      ])
        mix(
          out,
          swell(
            voice(r, 1.7, (t) => f * (1 + Math.min(0.06, t * 0.12)), 340, 780, 0.0012),
            0.35,
            1.2,
          ),
          g,
        );
      mix(out, thud(1, 100, 34, 0.9), 1.1);
      return drive(out, 1.7);
    },
  },
  enrage: {
    variants: 2,
    gain: 0.9,
    echo: 0.55,
    make: (r) => {
      const out = silence(1.1);
      mix(
        out,
        swell(
          voice(r, 1.05, (t) => 96 + Math.sin(t * 3.2) * 46, 520, 1180, 0.006),
          0.3,
          1.1,
        ),
        1.2,
      );
      mix(
        out,
        swell(
          voice(r, 1.05, (t) => 63 + Math.sin(t * 3) * 26, 300, 900, 0.006),
          0.3,
          1.1,
        ),
        0.9,
      );
      return drive(out, 2.4);
    },
  },
  shieldHit: {
    variants: 3,
    gain: 0.42,
    echo: 0.4,
    make: (r) => pluck(ring(0.4, 1500 + r() * 260, GLASS, 0.34, r, 0.66), 0.001, 0.34),
  },
  shieldBreak: {
    variants: 2,
    gain: 0.72,
    echo: 0.55,
    make: (r) => {
      const out = silence(1.1);
      for (let i = 0; i < 16; i++)
        mix(
          out,
          pluck(ring(0.3, 1700 + r() * 3200, GLASS, 0.24, r, 0.6), 0.001, 0.22),
          0.6 * (1 - i / 22),
          r() ** 1.6 * 0.6,
        );
      mix(out, click(r, 2400, 0.04), 1);
      return mix(out, thud(0.4, 180, 60, 0.3), 0.9);
    },
  },
  shieldUp: {
    variants: 1,
    gain: 0.42,
    echo: 0.6,
    make: (r) => {
      const out = silence(0.9);
      for (const [i, f] of [660, 990, 1320].entries())
        mix(out, swell(ring(0.7, f, GLASS, 2, r, 0.5), 0.7, 1.5), 0.7, i * 0.08);
      return out;
    },
  },
  split: {
    variants: 2,
    gain: 0.6,
    echo: 0.45,
    make: (r) => {
      const out = silence(0.8);
      mix(
        out,
        swell(
          filter(whiteNoise(0.7, r), 'band', (t) => 500 + t * 2600, 2.4),
          0.5,
          1.4,
        ),
        1.2,
      );
      for (const p of [140, 176])
        mix(
          out,
          swell(
            voice(r, 0.7, (t) => p + t * p * 0.8, 600, 1500, 0.006),
            0.5,
            1.3,
          ),
          0.7,
        );
      return drive(out, 1.6);
    },
  },
  // ---- Lasting effects
  freeze: {
    variants: 2,
    gain: 0.6,
    echo: 0.5,
    make: (r) => {
      const out = silence(0.9);
      for (let i = 0; i < 22; i++)
        mix(
          out,
          pluck(ring(0.14, 2300 + r() * 3600, GLASS, 0.1, r, 0.5), 0.001, 0.1),
          0.5 * (1 - i / 34),
          (i / 22) ** 1.6 * 0.5,
        );
      return mix(out, swell(filter(whiteNoise(0.7, r), 'high', 5200, 1), 0.2, 1.8), 0.4);
    },
  },
  chill: {
    variants: 2,
    gain: 0.2,
    echo: 0.4,
    make: (r) => pluck(ring(0.3, 3100 + r() * 500, GLASS, 0.24, r, 0.4), 0.002, 0.24),
  },
  ignite: {
    variants: 3,
    gain: 0.34,
    echo: 0.2,
    make: (r) => {
      const out = whoosh(r, 0.5, 260, 1500, 0.25, 1.1);
      for (let i = 0; i < 9; i++) mix(out, click(r, 2200, 0.008), 0.35, 0.08 + r() * 0.36);
      return out;
    },
  },
  venom: {
    variants: 2,
    gain: 0.22,
    echo: 0.2,
    make: (r) => {
      const out = silence(0.4);
      for (let i = 0; i < 5; i++) {
        const f = 420 + r() * 500;
        mix(
          out,
          pluck(
            tone(0.06, (t) => f * (1 + t * 14)),
            0.004,
            0.045,
          ),
          0.7,
          i * 0.05 + r() * 0.03,
        );
      }
      return mix(out, swell(filter(whiteNoise(0.36, r), 'high', 4200, 0.9), 0.3, 1.8), 0.35);
    },
  },
  shadowMark: {
    variants: 2,
    gain: 0.34,
    echo: 0.7,
    make: (r) =>
      swell(
        filter(whiteNoise(0.6, r), 'band', (t) => 1500 - t * 1400, 5),
        0.65,
        2,
      ),
  },
  // ---- Potions and rooms
  drink: {
    variants: 2,
    gain: 0.5,
    echo: 0.12,
    make: (r) => {
      const out = silence(0.92);
      // The cork, then three swallows
      mix(
        out,
        pluck(
          tone(0.07, (t) => 520 + t * 5200),
          0.001,
          0.05,
        ),
        0.9,
        0.03,
      );
      for (let i = 0; i < 3; i++) {
        const f = 175 + r() * 26;
        mix(
          out,
          pluck(
            tone(0.14, (t) => f + Math.sin(t * 40) * 95),
            0.012,
            0.11,
          ),
          1,
          0.3 + i * 0.175,
        );
        mix(out, pluck(filter(whiteNoise(0.09, r), 'band', 780, 3), 0.004, 0.06), 0.5, 0.33 + i * 0.175);
      }
      return out;
    },
  },
  // The heavy attack: a dull grip while it is not ready, and a soft edge of steel when it is.
  tooEarly: {
    variants: 1,
    gain: 0.3,
    echo: 0.05,
    make: (r) => {
      const out = silence(0.2);
      mix(out, knock(r, 190, 0.07), 0.8);
      return mix(out, knock(r, 150, 0.08), 0.6, 0.07);
    },
  },
  blowReady: {
    variants: 1,
    gain: 0.2,
    echo: 0.25,
    make: (r) => {
      const out = silence(0.6);
      mix(out, whoosh(r, 0.22, 900, 3200, 0.8, 0), 0.25);
      return mix(out, ring(0.5, 880, STEEL, 0.3, r, 0.35), 0.4, 0.12);
    },
  },
  emptyBottle: {
    variants: 1,
    gain: 0.36,
    echo: 0.15,
    make: (r) => {
      const out = silence(0.3);
      mix(out, knock(r, 480, 0.08), 0.8);
      return mix(out, ring(0.26, 1250, GLASS, 0.12, r, 0.4), 0.5, 0.05);
    },
  },
  bottle: {
    variants: 2,
    gain: 0.4,
    echo: 0.4,
    make: (r) => {
      const out = silence(0.7);
      mix(out, pluck(ring(0.6, 1890 + r() * 60, GLASS, 0.5, r, 0.5), 0.001, 0.5), 1);
      return mix(out, pluck(ring(0.5, 2520, GLASS, 0.4, r, 0.4), 0.001, 0.4), 0.7, 0.085);
    },
  },
  gate: {
    variants: 1,
    gain: 0.7,
    echo: 0.7,
    make: (r) => {
      const out = silence(2.2);
      mix(out, knock(r, 130, 0.3), 1.1);
      mix(out, creak(r, 1.7, 260, 560), 1, 0.2);
      mix(out, swell(filter(whiteNoise(1.7, r), 'low', 170, 1.3), 0.6, 1.3), 1.4, 0.2);
      return mix(out, thud(0.5, 120, 40, 0.4), 1.2, seconds(1.6) / 44100);
    },
  },
} satisfies Record<string, SoundDef>;
