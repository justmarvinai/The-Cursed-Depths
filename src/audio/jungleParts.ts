import { filter, mix, pluck, RATE, type Signal, silence, swell, tone, whiteNoise } from './dsp.ts';
import { creak, knock } from './parts.ts';

type Random = () => number;

/** Leaves and small twigs that move against each other. `rate` is how many of them in a second. */
export function rustle(r: Random, length: number, rate: number, low = 1500, high = 6500): Signal {
  const out = silence(length);
  const count = Math.round(length * rate);
  for (let i = 0; i < count; i++) {
    const long = 0.02 + r() * 0.05;
    const f = low + r() * (high - low);
    mix(
      out,
      swell(
        filter(whiteNoise(long, r), 'band', (t) => f * (1 + (t / long - 0.5) * 0.5), 1.1),
        0.2 + r() * 0.4,
        1.3,
      ),
      0.3 + r() * 0.7,
      r() * Math.max(0, length - long),
    );
  }
  return out;
}

/** Something wet is pressed together or pulled apart. */
export function squelch(r: Random, length: number, from: number, to: number): Signal {
  const noise = whiteNoise(length, r);
  let wobble = 1;
  const out = filter(
    noise,
    'band',
    (t) => {
      wobble += (0.7 + r() * 0.6 - wobble) * 0.03;
      return (from + (to - from) * (t / length)) * wobble;
    },
    5,
  );
  mix(
    out,
    filter(noise, 'low', (t) => (from + (to - from) * (t / length)) * 0.5, 1.4),
    0.7,
  );
  // Small bubbles make it stick.
  for (let i = 0; i < length * 26; i++) {
    const f = from * (0.7 + r() * 1.3);
    mix(
      out,
      pluck(
        tone(0.05, (t) => f * (1 + t * 14)),
        0.002,
        0.035,
      ),
      0.5 * r(),
      r() * Math.max(0, length - 0.06),
    );
  }
  return out;
}

/** Fibres of wood that tear one after the other, faster and faster. */
export function tear(r: Random, length: number, from: number, to: number): Signal {
  const out = creak(r, length, from, to);
  for (let i = 0; i < length * 16; i++)
    mix(
      out,
      knock(r, 180 + r() * 420, 0.035 + r() * 0.05),
      0.35 + r() * 0.5,
      r() ** 0.8 * Math.max(0, length - 0.1),
    );
  return out;
}

/** Thick wood that is bent: a groan with a pitch that slips. */
export function groan(r: Random, length: number, pitch: (u: number) => number, rough = 0.05): Signal {
  let slip = 1;
  let hold = 0;
  const source = tone(
    length,
    (t) => {
      if (hold-- <= 0) {
        slip = 1 + (r() - 0.5) * rough * 2;
        hold = RATE * (0.01 + r() * 0.03);
      }
      return pitch(t / length) * slip;
    },
    'saw',
  );
  const out = filter(source, 'band', (t) => pitch(t / length) * 4.2, 3);
  mix(
    out,
    filter(source, 'band', (t) => pitch(t / length) * 9, 4),
    0.7,
  );
  mix(
    out,
    filter(source, 'low', (t) => pitch(t / length) * 2.2, 0.8),
    0.5,
  );
  return mix(out, creak(r, length, pitch(0) * 6, pitch(1) * 8), 0.5);
}

/** An insect rubs its legs: a hard high tone that is switched on and off. */
export function chitter(
  r: Random,
  length: number,
  pitch: number,
  rate: (u: number) => number,
  hard = 9,
): Signal {
  const out = tone(length, () => pitch * (1 + (r() - 0.5) * 0.12), 'square');
  mix(out, whiteNoise(length, r), 0.5);
  const body = filter(out, 'band', pitch * 1.4, 2.4);
  let p = 0;
  for (let i = 0; i < body.length; i++) {
    p += rate(i / body.length) / RATE;
    const f = p - Math.floor(p);
    body[i] *= Math.exp(-f * hard);
  }
  return body;
}

/** Air through a narrow opening full of dust. */
export function puffOfAir(r: Random, length: number, from: number, to: number): Signal {
  const out = filter(
    whiteNoise(length, r),
    'band',
    (t) => to + (from - to) * Math.exp((-t / length) * 5),
    0.8,
  );
  return pluck(out, 0.006, length * 0.9);
}
