import {
  drive,
  filter,
  finish,
  loop,
  makeRandom,
  mix,
  pluck,
  ring,
  type Signal,
  silence,
  swell,
  tone,
  whiteNoise,
} from './dsp.ts';
import { GLASS, knock, rubble, type SoundDef, STEEL, thud } from './parts.ts';
import { dirge, whispers } from './tombParts.ts';

type Random = () => number;

/** One whistle that slides. A bird never stays on a note. */
function whistle(length: number, from: number, to: number, bend = 0): Signal {
  return swell(
    tone(length, (t) => from + (to - from) * (t / length) + Math.sin((t / length) * Math.PI) * bend),
    0.35,
    0.8,
  );
}

/** A blackbird: three or four slow round notes, and a scratchy end as if it had forgotten the rest. */
function phrase(r: Random): Signal {
  const out = silence(2.5);
  const home = 1750 + r() * 350;
  let at = 0;
  const notes = 3 + Math.floor(r() * 2);
  for (let i = 0; i < notes; i++) {
    const f = home * [1, 1.122, 1.26, 1.335, 1.498][Math.floor(r() * 5)];
    const long = 0.16 + r() * 0.16;
    mix(out, whistle(long, f, f * (0.92 + r() * 0.2), f * (r() - 0.4) * 0.12), 0.9, at);
    at += long + 0.03 + r() * 0.06;
  }
  for (let i = 0; i < 7; i++) {
    const f = 3300 + r() * 2300;
    mix(out, whistle(0.035 + r() * 0.03, f, f * (0.75 + r() * 0.5)), 0.3 - i * 0.025, at + 0.03 + i * 0.052);
  }
  return out;
}

/** A small one that only knows one word, and says it five times. */
function chatter(r: Random): Signal {
  const out = silence(1.7);
  const f = 3900 + r() * 900;
  const count = 4 + Math.floor(r() * 3);
  for (let i = 0; i < count; i++) {
    mix(out, whistle(0.07, f * 1.18, f), 0.8, i * 0.21);
    mix(out, whistle(0.09, f * 0.84, f * 0.8), 0.6, 0.085 + i * 0.21);
  }
  return out;
}

/** The night after the last fight, and the morning after it. */
export const HOME_SOUNDS = {
  /** The purple light goes out: a held note of glass that sinks, and the mountain breathes out for the first time. */
  lightGoes: {
    variants: 1,
    gain: 0.62,
    echo: 0.9,
    make: (r) => {
      const out = silence(4.2);
      for (const [f, at, gain] of [
        [880, 0, 0.5],
        [698.5, 0.42, 0.46],
        [587.3, 0.86, 0.42],
        [440, 1.34, 0.42],
        [293.7, 1.86, 0.5],
      ])
        mix(out, pluck(ring(2.2, f, GLASS, 1.9, r, 0.42), 0.012, 1.8), gain, at);
      mix(
        out,
        swell(
          filter(whiteNoise(4, r), 'low', (t) => 900 - t * 190, 0.8),
          0.16,
          1.5,
        ),
        0.8,
      );
      return mix(out, swell(whispers(r, 2.6, 7, 0.8), 0.2, 1.4), 0.35, 0.3);
    },
  },
  /** Nine men get up. They hum one chord, very quietly, and it is not a sad one. */
  soulsRise: {
    variants: 1,
    gain: 0.4,
    echo: 0.95,
    make: (r) => {
      const out = silence(5);
      for (const [f, at] of [
        [146.8, 0],
        [220, 0.35],
        [293.7, 0.8],
        [349.2, 1.3],
        [440, 1.7],
      ])
        mix(
          out,
          swell(
            dirge(r, 3.2, (t) => f * (1 + Math.sin(t * 5 + at * 9) * 0.004), 'o', 0.25),
            0.4,
            1,
          ),
          0.55,
          at,
        );
      for (let i = 0; i < 9; i++)
        mix(
          out,
          pluck(ring(1.4, 1174 * [1, 1.189, 1.498, 2][i % 4], GLASS, 1.2, r, 0.3), 0.01, 1.1),
          0.07,
          0.3 + i * 0.3,
        );
      return out;
    },
  },
  /** Somebody is where they belong. */
  cameHome: {
    variants: 1,
    gain: 0.3,
    echo: 0.6,
    make: (r) => {
      const out = silence(3.4);
      for (const [f, at] of [
        [587.3, 0],
        [740, 0.3],
        [880, 0.62],
      ])
        mix(out, pluck(ring(2.6, f, [1, 2.01, 3.02], 2.4, r, 0.4), 0.02, 2.2), 0.5, at);
      return mix(out, swell(filter(whiteNoise(1.8, r), 'band', 1100, 1.2), 0.4, 1.8), 0.14);
    },
  },
  /** From inside, against stone, with a pommel. Not from far below: right behind it. */
  stoneKnock: {
    variants: 2,
    gain: 0.75,
    echo: 0.8,
    make: (r) => {
      const out = silence(1.1);
      mix(out, thud(0.6, 210, 68, 0.36), 1);
      mix(out, filter(ring(0.8, 520 + r() * 20, STEEL, 0.5, r, 0.5), 'low', 1500), 0.55);
      mix(out, knock(r, 240 + r() * 20, 0.16), 0.8);
      return mix(out, rubble(r, 0.9, 12, 500, 2200), 0.28, 0.08);
    },
  },
  /** Boulders that let go. They roll until they are tired. */
  stonesGive: {
    variants: 1,
    gain: 0.9,
    echo: 0.45,
    make: (r) => {
      const out = silence(3.6);
      mix(out, thud(0.9, 160, 42, 0.7), 1.5);
      mix(out, swell(filter(whiteNoise(1.3, r), 'low', 620, 0.9), 0.12, 1.6), 1.6);
      for (let i = 0; i < 11; i++) {
        const at = 0.22 + i * 0.13 + r() * 0.14;
        mix(out, thud(0.5, 190 + r() * 90, 60 + r() * 34, 0.26), 1 - i * 0.075, at);
        mix(
          out,
          pluck(filter(whiteNoise(0.2, r), 'band', 500 + r() * 700, 1.4), 0.001, 0.13),
          0.8 - i * 0.05,
          at,
        );
      }
      mix(out, rubble(r, 3.2, 90, 320, 2600), 0.9, 0.05);
      return drive(out, 1.5);
    },
  },
  dawnBird: {
    variants: 4,
    gain: 0.13,
    echo: 0.7,
    make: phrase,
  },
  dawnChatter: {
    variants: 3,
    gain: 0.07,
    echo: 0.5,
    make: chatter,
  },
} satisfies Record<string, SoundDef>;

/** Ashfold in the first sun: air in the firs, a brook that nobody heard at night, and birds from far to near. */
export function morning(side: 0 | 1): Signal {
  const r = makeRandom(1310 + side * 61);
  const length = 21;
  const air = whiteNoise(length, r);
  const out = filter(air, 'low', (t) => 300 + Math.sin(t * 0.6 + side) * 90, 0.8);
  const brook = filter(air, 'band', (t) => 1250 + Math.sin(t * 2.3 + side * 2) * 260, 1.6);
  for (let i = 0; i < out.length; i++) out[i] = out[i] * 0.5 + brook[i] * 0.1;
  for (let i = 0; i < 13; i++) mix(out, phrase(r), 0.045 + r() ** 2 * 0.13, r() * (length - 2.7));
  for (let i = 0; i < 7; i++) mix(out, chatter(r), 0.02 + r() ** 2 * 0.06, r() * (length - 2));
  // A dove, who has the lowest voice in the wood.
  for (const at of [3 + side * 9, 7.5 + side * 6]) {
    let t = at;
    for (const long of [0.34, 0.62, 0.3]) {
      const coo = tone(long, (u) => 452 + Math.sin((u / long) * Math.PI) * 38);
      mix(out, swell(mix(coo, filter(whiteNoise(long, r), 'band', 470, 9), 0.2), 0.4, 1), 0.1, t);
      t += long + 0.12;
    }
  }
  return finish(loop(out, 2), 0.8);
}
