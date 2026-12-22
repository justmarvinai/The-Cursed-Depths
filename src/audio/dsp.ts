/** Small building blocks for making sounds out of numbers. Everything works on plain arrays. */
export const RATE = 44100;

export type Signal = Float32Array;

export const seconds = (s: number): number => Math.max(1, Math.round(s * RATE));
export const silence = (s: number): Signal => new Float32Array(seconds(s));

/** Repeatable noise, so a sound is the same on every computer. */
export function makeRandom(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const whiteNoise = (length: number, random: () => number): Signal => {
  const out = silence(length);
  for (let i = 0; i < out.length; i++) out[i] = random() * 2 - 1;
  return out;
};

/** Attack in seconds, then an exponential fall. `tail` is the time to drop by 60 dB. */
export function pluck(signal: Signal, attack: number, tail: number, hold = 0): Signal {
  const k = 6.9 / tail;
  for (let i = 0; i < signal.length; i++) {
    const t = i / RATE;
    const up = attack > 0 ? Math.min(1, t / attack) : 1;
    signal[i] *= up * Math.exp(-Math.max(0, t - attack - hold) * k);
  }
  return signal;
}

/** Rises to the peak and falls again. Good for air and movement. */
export function swell(signal: Signal, peakAt: number, sharpness = 2): Signal {
  const n = signal.length;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const e = t < peakAt ? t / peakAt : (1 - t) / (1 - peakAt);
    signal[i] *= Math.max(0, e) ** sharpness;
  }
  return signal;
}

type Curve = number | ((t: number) => number);
const at = (c: Curve, t: number): number => (typeof c === 'number' ? c : c(t));

/** Resonant filter whose frequency may move while it runs. */
export function filter(input: Signal, mode: 'low' | 'high' | 'band', frequency: Curve, q = 0.7): Signal {
  const out = new Float32Array(input.length);
  let ic1 = 0;
  let ic2 = 0;
  const k = 1 / q;
  let g = 0;
  for (let i = 0; i < input.length; i++) {
    if (i % 16 === 0)
      g = Math.tan((Math.PI * Math.min(RATE * 0.45, Math.max(10, at(frequency, i / RATE)))) / RATE);
    const a1 = 1 / (1 + g * (g + k));
    const v3 = input[i] - ic2;
    const v1 = a1 * ic1 + g * a1 * v3;
    const v2 = ic2 + g * v1;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    out[i] = mode === 'low' ? v2 : mode === 'band' ? v1 * k : input[i] - k * v1 - v2;
  }
  return out;
}

export function tone(
  length: number,
  frequency: Curve,
  shape: 'sine' | 'saw' | 'square' = 'sine',
  phase = 0,
): Signal {
  const out = silence(length);
  let p = phase;
  for (let i = 0; i < out.length; i++) {
    const step = at(frequency, i / RATE) / RATE;
    p += step;
    const f = p - Math.floor(p);
    if (shape === 'sine') out[i] = Math.sin(f * Math.PI * 2);
    else {
      // Softened corners keep the harsh digital edge away.
      const soft = (x: number): number =>
        x < step
          ? 2 * (x / step) - (x / step) ** 2 - 1
          : x > 1 - step
            ? ((x - 1) / step) ** 2 + 2 * ((x - 1) / step) + 1
            : 0;
      out[i] = shape === 'saw' ? 2 * f - 1 - soft(f) : (f < 0.5 ? 1 : -1) + soft(f) - soft((f + 0.5) % 1);
    }
  }
  return out;
}

/** Ringing metal or glass: many tones that do not fit together, each fading at its own speed. */
export function ring(
  length: number,
  base: number,
  ratios: readonly number[],
  tail: number,
  random: () => number,
  bright = 0.6,
): Signal {
  const out = silence(length);
  ratios.forEach((ratio, n) => {
    const f = base * ratio * (1 + (random() - 0.5) * 0.012);
    const gain = (bright ** n * (0.7 + random() * 0.6)) / Math.sqrt(ratios.length);
    const k = (6.9 / tail) * (1 + n * 0.32);
    const w = (Math.PI * 2 * f) / RATE;
    const start = random() * 6.28;
    // A second, slightly detuned tone makes the ring shimmer.
    const w2 = w * (1 + 0.0016 * (random() + 0.3));
    for (let i = 0; i < out.length; i++)
      out[i] += (Math.sin(i * w + start) + Math.sin(i * w2) * 0.6) * gain * Math.exp((-i / RATE) * k);
  });
  return out;
}

export function mix(target: Signal, source: Signal, gain = 1, delay = 0): Signal {
  const offset = Math.round(delay * RATE);
  const end = Math.min(source.length, target.length - offset);
  for (let i = 0; i < end; i++) target[i + offset] += source[i] * gain;
  return target;
}

/** Warm distortion. Makes a sound thicker and louder without a hard edge. */
export function drive(signal: Signal, amount: number): Signal {
  const norm = Math.tanh(amount);
  for (let i = 0; i < signal.length; i++) signal[i] = Math.tanh(signal[i] * amount) / norm;
  return signal;
}

/** Brings the loudest point to `peak` and softens both ends, so nothing clicks. */
export function finish(signal: Signal, peak = 0.9): Signal {
  let max = 1e-6;
  let mean = 0;
  for (const v of signal) mean += v;
  mean /= signal.length;
  for (let i = 0; i < signal.length; i++) {
    signal[i] -= mean;
    max = Math.max(max, Math.abs(signal[i]));
  }
  const fadeIn = 24;
  const fadeOut = Math.min(signal.length / 4, RATE * 0.012);
  const n = signal.length;
  for (let i = 0; i < n; i++) {
    const edge = Math.min(1, i / fadeIn, (n - 1 - i) / fadeOut);
    signal[i] = (signal[i] / max) * peak * edge;
  }
  return signal;
}

/** Turns a signal into a seamless loop by blending its end into its beginning. */
export function loop(signal: Signal, blend: number): Signal {
  const b = seconds(blend);
  const n = signal.length - b;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (i < b) {
      const t = i / b;
      out[i] = signal[i] * Math.sin((t * Math.PI) / 2) + signal[n + i] * Math.cos((t * Math.PI) / 2);
    } else out[i] = signal[i];
  }
  return out;
}
