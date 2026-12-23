import { drive, filter, mix, pluck, RATE, type Signal, silence, swell, tone, whiteNoise } from './dsp.ts';
import { voice } from './parts.ts';

type Random = () => number;

/** Fire that breathes: air that flutters, with a deep body below. `u` runs from 0 to 1. */
export function blaze(r: Random, length: number, band: (u: number) => number, body = 0.8): Signal {
  const noise = whiteNoise(length, r);
  const out = filter(noise, 'band', (t) => band(t / length), 0.9);
  mix(
    out,
    filter(noise, 'low', (t) => band(t / length) * 0.24, 0.9),
    body,
  );
  let flutter = 0.7;
  let goal = 0.7;
  for (let i = 0; i < out.length; i++) {
    if (i % 1400 === 0) goal = 0.45 + r() * 0.75;
    flutter += (goal - flutter) * 0.003;
    out[i] *= flutter;
  }
  return out;
}

/** Sparks and small coals that jump. */
export function crackle(r: Random, length: number, count: number, low = 900, high = 5200): Signal {
  const out = silence(length);
  for (let i = 0; i < count; i++)
    mix(
      out,
      pluck(
        filter(whiteNoise(0.024, r), 'band', low + r() ** 1.6 * (high - low), 2.2),
        0.0004,
        0.008 + r() * 0.014,
      ),
      0.25 + r() ** 2,
      r() * Math.max(0, length - 0.03),
    );
  return out;
}

/** Thick bubbles that rise and burst. Every bubble climbs in pitch, that is what makes it wet. */
export function bubbles(r: Random, length: number, count: number, low: number, high: number): Signal {
  const out = silence(length);
  for (let i = 0; i < count; i++) {
    const f = low + r() ** 1.5 * (high - low);
    const life = 0.06 + r() * 0.12;
    mix(
      out,
      pluck(
        tone(life * 1.5, (t) => f * (1 + (t / life) * 1.3)),
        0.006,
        life,
      ),
      0.4 + r() * 0.6,
      (i / count) * (length - life * 1.6) * (0.75 + r() * 0.25),
    );
  }
  return out;
}

/** Stone that is pushed over stone. */
export function grind(r: Random, length: number, from: number, to: number): Signal {
  const out = filter(whiteNoise(length, r), 'band', (t) => from + (to - from) * (t / length), 1.1);
  let edge = 0;
  let next = 0;
  for (let i = 0; i < out.length; i++) {
    if (i >= next) {
      edge = 0.5 + r() * 0.9;
      next = i + RATE * (0.012 + r() * 0.034);
    }
    edge *= 0.99955;
    out[i] *= edge;
  }
  return out;
}

/** Steam under pressure. */
export const steam = (r: Random, length: number, from: number, to: number): Signal =>
  filter(whiteNoise(length, r), 'high', (t) => from + (to - from) * (t / length), 0.9);

/** An animal's throat: a voice that flutters so quickly that it becomes a growl. */
export function growl(
  r: Random,
  length: number,
  pitch: (t: number) => number,
  a: number,
  b: number,
  rate: number,
): Signal {
  const out = voice(r, length, pitch, a, b, 0.02);
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    out[i] *= 0.55 + 0.45 * Math.sin(t * rate * 6.283 + Math.sin(t * 9) * 0.8);
  }
  return out;
}

/** Something as large as a house opens its mouth. The overtones carry it on small speakers. */
export function giant(
  r: Random,
  length: number,
  pitch: (t: number) => number,
  peak: number,
  sharp = 1.6,
): Signal {
  const out = voice(r, length, pitch, 230, 620, 0.012);
  mix(
    out,
    voice(r, length, (t) => pitch(t) * 1.503, 340, 980, 0.02),
    0.4,
  );
  mix(out, filter(whiteNoise(length, r), 'band', 420, 1.1), 0.3);
  return drive(swell(out, peak, sharp), 2);
}

type Part = readonly [sound: Signal, gain: number, at?: number];

/** Several sounds as one. */
export function blend(length: number, ...parts: readonly Part[]): Signal {
  const out = silence(length);
  for (const [sound, gain, at] of parts) mix(out, sound, gain, at ?? 0);
  return out;
}
