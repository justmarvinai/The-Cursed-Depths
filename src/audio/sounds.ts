import {
  drive,
  filter,
  finish,
  loop,
  makeRandom,
  mix,
  pluck,
  RATE,
  ring,
  type Signal,
  seconds,
  silence,
  swell,
  tone,
  whiteNoise,
} from './dsp.ts';

type Maker = (random: () => number) => Signal;

export interface SoundDef {
  /** How many different versions are made, so nothing sounds repeated. */
  variants: number;
  gain: number;
  /** Share sent into the echo of the cave. */
  echo: number;
  make: Maker;
}

const STEEL = [1, 1.83, 2.71, 3.62, 4.96, 6.3, 7.9];
const GLASS = [1, 2.32, 4.25, 6.63, 9.38];
const BELL = [0.5, 1, 1.19, 1.56, 2, 2.66, 3.01, 4.1];

/** Air pushed aside by something fast. */
function whoosh(
  random: () => number,
  length: number,
  from: number,
  to: number,
  peak: number,
  body: number,
): Signal {
  const noise = whiteNoise(length, random);
  const sweep = (t: number): number => {
    const u = t / length;
    const k = u < peak ? u / peak : 1 - ((u - peak) / (1 - peak)) * 0.75;
    return from + (to - from) * k * k;
  };
  const air = filter(filter(noise, 'band', sweep, 1.5), 'high', 160);
  const low = filter(noise, 'band', (t) => sweep(t) * 0.35, 1.2);
  return swell(mix(air, low, body), peak, 2.1);
}

function thud(length: number, from: number, to: number, tail: number): Signal {
  return pluck(
    tone(length, (t) => to + (from - to) * Math.exp(-t * 42)),
    0.001,
    tail,
  );
}

function click(random: () => number, frequency: number, tail: number): Signal {
  return pluck(filter(whiteNoise(tail * 1.4, random), 'high', frequency, 0.8), 0, tail);
}

/** Many small stones falling. */
function rubble(random: () => number, length: number, grains: number, low: number, high: number): Signal {
  const out = silence(length);
  for (let i = 0; i < grains; i++) {
    const when = random() ** 1.7 * (length - 0.06);
    const f = low + random() * (high - low);
    mix(
      out,
      pluck(filter(whiteNoise(0.05, random), 'band', f, 3), 0.0005, 0.02 + random() * 0.03),
      (0.3 + random() * 0.7) * (1 - when / length),
      when,
    );
  }
  return out;
}

/** A rough voice: a buzzing source shaped by two moving resonances, like a throat. */
function voice(
  random: () => number,
  length: number,
  pitch: (t: number) => number,
  a: number,
  b: number,
  rough: number,
): Signal {
  let wander = 0;
  const source = tone(
    length,
    (t) => {
      wander += (random() - 0.5) * rough;
      wander *= 0.997;
      return pitch(t) * (1 + wander);
    },
    'saw',
  );
  mix(source, whiteNoise(length, random), 0.35);
  const out = filter(source, 'band', a, 4);
  mix(out, filter(source, 'band', b, 5), 0.7);
  mix(out, filter(source, 'low', a * 0.6, 0.8), 0.35);
  return out;
}

export const SOUNDS = {
  swing: {
    variants: 5,
    gain: 0.42,
    echo: 0.12,
    make: (r) => whoosh(r, 0.24 + r() * 0.04, 420, 2300 + r() * 700, 0.42, 0.7),
  },
  swingBig: {
    variants: 4,
    gain: 0.62,
    echo: 0.2,
    make: (r) => {
      const out = whoosh(r, 0.38, 240, 1700 + r() * 400, 0.45, 1.2);
      return mix(
        out,
        swell(
          tone(0.38, (t) => 92 - t * 90),
          0.4,
          2,
        ),
        0.35,
      );
    },
  },
  charge: {
    variants: 2,
    gain: 0.3,
    echo: 0.3,
    make: (r) => {
      const out = swell(ring(0.46, 640 + r() * 40, STEEL, 2, r, 0.75), 0.86, 1.6);
      return mix(
        out,
        swell(
          filter(whiteNoise(0.46, r), 'band', (t) => 700 + t * 4200, 4),
          0.86,
          2,
        ),
        0.5,
      );
    },
  },
  dash: {
    variants: 4,
    gain: 0.5,
    echo: 0.12,
    make: (r) => {
      const out = whoosh(r, 0.3, 300, 1300 + r() * 300, 0.25, 1);
      // The flap of the cape
      for (let i = 0; i < 3; i++)
        mix(
          out,
          pluck(filter(whiteNoise(0.05, r), 'low', 900, 1.2), 0.004, 0.045),
          0.5 - i * 0.12,
          0.05 + i * 0.05 + r() * 0.01,
        );
      return out;
    },
  },
  dodge: {
    variants: 2,
    gain: 0.36,
    echo: 0.6,
    make: (r) => {
      const out = pluck(ring(1, 1180 + r() * 60, GLASS, 1.3, r, 0.5), 0.01, 1);
      return mix(out, whoosh(r, 0.4, 900, 4200, 0.2, 0.1), 0.35);
    },
  },
  hit: {
    variants: 6,
    gain: 0.72,
    echo: 0.16,
    make: (r) => {
      const out = silence(0.34);
      mix(out, click(r, 2600, 0.02), 0.75);
      mix(out, thud(0.26, 210 + r() * 40, 62 + r() * 10, 0.2), 1);
      // Cloth and flesh giving way
      mix(out, pluck(filter(whiteNoise(0.13, r), 'band', 620 + r() * 260, 1.1), 0.001, 0.11), 1.1);
      mix(out, ring(0.34, 1750 + r() * 500, STEEL, 0.28, r, 0.6), 0.22);
      return drive(out, 1.7);
    },
  },
  hitBig: {
    variants: 5,
    gain: 0.95,
    echo: 0.3,
    make: (r) => {
      const out = silence(0.6);
      mix(out, click(r, 1900, 0.03), 0.9);
      mix(out, thud(0.55, 190, 41 + r() * 5, 0.44), 1.35);
      mix(out, pluck(filter(whiteNoise(0.22, r), 'low', 1400 + r() * 300, 0.9), 0.001, 0.2), 1.1);
      mix(out, ring(0.6, 820 + r() * 160, STEEL, 0.6, r, 0.62), 0.32);
      mix(out, rubble(r, 0.4, 12, 1200, 4200), 0.35, 0.05);
      return drive(out, 2.1);
    },
  },
  critical: {
    variants: 2,
    gain: 0.34,
    echo: 0.45,
    make: (r) => pluck(ring(0.8, 2100 + r() * 120, STEEL, 0.8, r, 0.7), 0.001, 0.8),
  },
  crumble: {
    variants: 4,
    gain: 0.62,
    echo: 0.42,
    make: (r) => {
      const out = silence(1.25);
      mix(out, rubble(r, 1.2, 46, 500, 3600), 0.8);
      mix(
        out,
        pluck(
          filter(whiteNoise(1.1, r), 'band', (t) => 1500 - t * 1000, 0.8),
          0.05,
          0.9,
        ),
        0.3,
      );
      // The curse leaving the body: glass breaking, a breath going out
      mix(out, ring(0.9, 980 + r() * 300, GLASS, 0.7, r, 0.7), 0.24, 0.02);
      mix(
        out,
        swell(
          voice(r, 0.95, (t) => 150 - t * 85, 480, 1050, 0.002),
          0.2,
          1.4,
        ),
        0.3,
        0.06,
      );
      return out;
    },
  },
  ratDeath: {
    variants: 4,
    gain: 0.5,
    echo: 0.3,
    make: (r) => {
      const out = silence(0.6);
      mix(
        out,
        swell(
          voice(r, 0.26, (t) => 1500 - t * 3000 + r() * 60, 2300, 3900, 0.004),
          0.12,
          1.2,
        ),
        0.75,
      );
      mix(out, rubble(r, 0.55, 16, 1200, 5000), 0.6, 0.05);
      mix(out, ring(0.5, 1900 + r() * 300, GLASS, 0.4, r, 0.6), 0.2);
      return out;
    },
  },
  hurt: {
    variants: 4,
    gain: 0.85,
    echo: 0.15,
    make: (r) => {
      const out = silence(0.42);
      mix(out, thud(0.36, 150, 48, 0.3), 1.3);
      mix(out, pluck(filter(whiteNoise(0.16, r), 'low', 1100, 1), 0.001, 0.14), 1);
      mix(out, ring(0.3, 520 + r() * 90, STEEL, 0.22, r, 0.6), 0.35);
      mix(
        out,
        swell(
          voice(r, 0.28, (t) => 128 - t * 120 + r() * 2, 560, 1150, 0.003),
          0.16,
          1.2,
        ),
        0.55,
        0.02,
      );
      return drive(out, 1.8);
    },
  },
  fallen: {
    variants: 1,
    gain: 0.8,
    echo: 0.7,
    make: (r) => {
      const out = silence(3.4);
      mix(out, pluck(ring(3.4, 98, BELL, 3.6, r, 0.74), 0.004, 3.4), 1);
      mix(out, thud(1, 120, 34, 0.9), 1.1);
      mix(
        out,
        swell(
          filter(whiteNoise(2.6, r), 'low', (t) => 900 - t * 280, 1),
          0.16,
          1.6,
        ),
        0.4,
      );
      return out;
    },
  },
  heal: {
    variants: 1,
    gain: 0.34,
    echo: 0.6,
    make: (r) => {
      const out = silence(1.5);
      for (const [i, f] of [523, 659, 784, 1046].entries())
        mix(out, pluck(ring(1.1, f, [1, 2, 3.01], 1.1, r, 0.4), 0.012, 1.1), 0.7, i * 0.075);
      return out;
    },
  },
  dig: {
    variants: 4,
    gain: 0.5,
    echo: 0.4,
    make: (r) => {
      const out = silence(1.15);
      mix(out, rubble(r, 1.1, 60, 260, 1900), 0.8);
      mix(out, swell(filter(whiteNoise(1.1, r), 'low', 170, 1.4), 0.4, 1.3), 1.5);
      mix(
        out,
        swell(
          voice(r, 1, (t) => 64 + t * 26, 300, 760, 0.003),
          0.66,
          1.8,
        ),
        0.42,
        0.1,
      );
      return out;
    },
  },
  digSmall: {
    variants: 4,
    gain: 0.3,
    echo: 0.3,
    make: (r) => {
      const out = silence(0.6);
      mix(out, rubble(r, 0.55, 30, 700, 3600), 0.8);
      return mix(
        out,
        swell(
          voice(r, 0.22, (t) => 1050 + t * 900, 2100, 3600, 0.005),
          0.4,
          1.6,
        ),
        0.3,
        0.26,
      );
    },
  },
  // ---- Warnings. Each attack has its own voice.
  warnOverhead: {
    variants: 3,
    gain: 0.68,
    echo: 0.4,
    make: (r) => {
      const out = silence(0.8);
      // A rising groan and the creak of a raised pick
      mix(
        out,
        swell(
          voice(r, 0.76, (t) => 72 + t * 92 + r() * 1.5, 420, 980, 0.003),
          0.8,
          1.5,
        ),
        1,
      );
      mix(
        out,
        swell(
          filter(
            tone(0.7, (t) => 210 + t * 160 + Math.sin(t * 70) * 26, 'saw'),
            'band',
            1500,
            5,
          ),
          0.8,
          2,
        ),
        0.5,
      );
      return drive(out, 1.5);
    },
  },
  warnSwing: {
    variants: 3,
    gain: 0.6,
    echo: 0.3,
    make: (r) => {
      const out = silence(0.42);
      mix(
        out,
        swell(
          voice(r, 0.4, (t) => 118 + t * 60, 540, 1250, 0.004),
          0.45,
          1.4,
        ),
        1,
      );
      mix(out, pluck(ring(0.4, 900 + r() * 80, STEEL, 0.4, r, 0.7), 0.05, 0.36), 0.22);
      return drive(out, 1.6);
    },
  },
  warnLeap: {
    variants: 4,
    gain: 0.46,
    echo: 0.24,
    make: (r) => {
      const out = silence(0.44);
      mix(
        out,
        swell(
          voice(r, 0.42, (t) => 880 + t * 1650 + Math.sin(t * 160) * 110, 2000, 3700, 0.005),
          0.75,
          1.3,
        ),
        1,
      );
      return mix(out, swell(filter(whiteNoise(0.42, r), 'band', 5200, 2.5), 0.7, 2), 0.35);
    },
  },
  strikeGround: {
    variants: 4,
    gain: 0.8,
    echo: 0.45,
    make: (r) => {
      const out = silence(0.8);
      mix(out, click(r, 2100, 0.025), 1);
      mix(out, ring(0.7, 1280 + r() * 200, STEEL, 0.5, r, 0.66), 0.4);
      mix(out, thud(0.5, 170, 44, 0.36), 1.25);
      mix(out, rubble(r, 0.75, 34, 500, 3400), 0.7, 0.03);
      return drive(out, 1.6);
    },
  },
  leap: {
    variants: 3,
    gain: 0.3,
    echo: 0.15,
    make: (r) => whoosh(r, 0.26, 600, 2100, 0.35, 0.4),
  },
  stagger: {
    variants: 3,
    gain: 0.42,
    echo: 0.35,
    make: (r) => {
      const out = silence(0.45);
      mix(out, ring(0.42, 1340 + r() * 160, STEEL, 0.36, r, 0.7), 0.6);
      return mix(
        out,
        swell(
          voice(r, 0.32, (t) => 190 - t * 190, 620, 1300, 0.004),
          0.12,
          1.3,
        ),
        0.7,
      );
    },
  },
  step: {
    variants: 6,
    gain: 0.14,
    echo: 0.12,
    make: (r) => {
      const out = silence(0.13);
      mix(out, thud(0.1, 140 + r() * 30, 70, 0.06), 0.8);
      mix(out, pluck(filter(whiteNoise(0.09, r), 'band', 1500 + r() * 900, 1), 0.002, 0.06), 0.9);
      mix(out, rubble(r, 0.12, 4, 2200, 5200), 0.5);
      return mix(out, ring(0.1, 3400 + r() * 600, STEEL, 0.05, r, 0.7), 0.1);
    },
  },
  waveStart: {
    variants: 1,
    gain: 0.62,
    echo: 0.8,
    make: (r) => {
      const out = silence(2.8);
      mix(out, pluck(ring(2.8, 131, BELL, 2.8, r, 0.7), 0.003, 2.6), 0.8);
      mix(
        out,
        swell(
          voice(r, 1.7, (t) => 49 + t * 5, 190, 420, 0.002),
          0.35,
          1.5,
        ),
        0.5,
      );
      return mix(out, thud(0.9, 90, 36, 0.8), 0.9);
    },
  },
  waveCleared: {
    variants: 1,
    gain: 0.42,
    echo: 0.8,
    make: (r) => {
      const out = silence(2.8);
      for (const [i, f] of [196, 294, 392].entries())
        mix(out, pluck(ring(2.3, f, BELL, 2.2, r, 0.5), 0.01, 2.2), 0.7, i * 0.12);
      return out;
    },
  },
  ui: {
    variants: 2,
    gain: 0.2,
    echo: 0.1,
    make: (r) => {
      const out = silence(0.09);
      mix(out, click(r, 1800, 0.012), 0.6);
      return mix(out, ring(0.09, 620 + r() * 40, STEEL, 0.07, r, 0.5), 0.7);
    },
  },
} satisfies Record<string, SoundDef>;

export type SoundName = keyof typeof SOUNDS;

/** Deep mine: slow air, a low hum, far drops and creaking timber. Two different sides, 24 seconds, seamless. */
export function makeAmbience(side: 0 | 1): Signal {
  const r = makeRandom(900 + side * 31);
  const length = 26;
  const out = silence(length);
  const wind = whiteNoise(length, r);
  const breathe = (t: number): number =>
    210 + Math.sin(t * 0.52 + side * 1.4) * 70 + Math.sin(t * 0.23 + side) * 60;
  mix(out, filter(filter(wind, 'low', breathe, 1.1), 'high', 40), 0.55);
  mix(
    out,
    filter(wind, 'band', (t) => 620 + Math.sin(t * 0.36 + side * 2) * 210, 6),
    0.05,
  );
  for (const [f, g] of [
    [41.2, 0.1],
    [61.9 + side * 0.24, 0.05],
    [82.6 - side * 0.3, 0.028],
  ])
    mix(
      out,
      tone(length, (t) => f * (1 + Math.sin(t * 0.19 + f) * 0.0025)),
      g,
    );
  for (let i = 0; i < 9; i++) {
    // Drops falling into deep water
    const f = 900 + r() * 1300;
    const drop = pluck(
      tone(0.16, (t) => f * (1 + t * 3.2)),
      0.002,
      0.11,
    );
    const when = r() * (length - 3);
    for (let e = 0; e < 5; e++)
      mix(out, drop, 0.055 * 0.55 ** e * (0.5 + r()), when + e * (0.17 + r() * 0.03));
  }
  for (let i = 0; i < 3; i++) {
    const base = 120 + r() * 90;
    const creak = swell(
      filter(
        tone(0.9, (t) => base + Math.sin(t * 9) * 20 + (r() - 0.5) * 40, 'saw'),
        'band',
        760 + r() * 300,
        6,
      ),
      0.5,
      1.7,
    );
    mix(out, creak, 0.06, r() * (length - 3));
  }
  return finish(loop(out, 2), 0.8);
}

/** The echo of a large cave, as a fingerprint that every sound is multiplied with. */
export function makeCave(side: 0 | 1): Signal {
  const r = makeRandom(50 + side);
  const length = 2.1;
  const noise = whiteNoise(length, r);
  const out = filter(
    filter(noise, 'low', (t) => 4600 * Math.exp(-t * 1.9) + 260, 0.7),
    'high',
    130,
  );
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    out[i] *= Math.exp(-t * 3.4) * Math.min(1, t / 0.012);
  }
  // First reflections from nearby walls
  for (let i = 0; i < 9; i++) out[seconds(0.009 + r() * 0.075)] += (r() - 0.5) * 5;
  let energy = 0;
  for (const v of out) energy += v * v;
  const k = 1 / Math.sqrt(energy);
  for (let i = 0; i < out.length; i++) out[i] *= k;
  return out;
}

export function makeSound(name: SoundName, variant: number): Signal {
  let seed = 7 + variant * 101;
  for (let i = 0; i < name.length; i++) seed = (seed * 31 + name.charCodeAt(i)) >>> 0;
  return finish((SOUNDS[name] as SoundDef).make(makeRandom(seed)));
}
