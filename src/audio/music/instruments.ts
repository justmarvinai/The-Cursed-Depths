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
  silence,
  swell,
  tone,
  whiteNoise,
} from '../dsp.ts';
import { BELL, click, GLASS, knock, STEEL, thud } from '../parts.ts';
import { backwards, bone } from '../tombParts.ts';

type Random = () => number;

/** Frequency of a note. 69 is the A that orchestras tune to. */
export const hertz = (note: number): number => 440 * 2 ** ((note - 69) / 12);

interface Instrument {
  /** Notes that are really made. All others are played a little faster or slower. */
  notes: readonly number[];
  variants: number;
  /** A held note runs in a circle until it ends. Everything else rings out by itself. */
  held: boolean;
  gain: number;
  /** Share sent into the echo of the hall. */
  echo: number;
  /** Seconds a held note takes to rise and to fade. */
  rise?: number;
  fall?: number;
  make: (r: Random, note: number) => Signal;
}

/** Several players on the same note. Nobody hits it exactly, and everybody trembles in their own way. */
function section(
  r: Random,
  length: number,
  f: number,
  players: number,
  spread: number,
  tremble: number,
): Signal {
  const out = silence(length);
  for (let i = 0; i < players; i++) {
    const off = 2 ** (((i / (players - 1) - 0.5) * 2 * spread + (r() - 0.5) * 3) / 1200);
    const [speed, start, slow] = [4.7 + r() * 1.1, r() * 6.28, r() * 6.28];
    const deep = (tremble * (0.7 + r() * 0.6)) / 1731;
    mix(
      out,
      tone(
        length,
        (t) => f * off * (1 + Math.sin(t * speed * 6.28 + start) * deep + Math.sin(t * 0.9 + slow) * 0.0009),
        'saw',
        r(),
      ),
      1 / Math.sqrt(players),
    );
  }
  return out;
}

/** The resonances of a mouth. */
function mouth(source: Signal, tones: readonly (readonly [number, number, number])[]): Signal {
  const out = new Float32Array(source.length);
  for (const [f, q, gain] of tones) mix(out, filter(source, 'band', f, q), gain);
  return out;
}

const LOOP = 1.3;
/** Seconds a bell needs from nothing to its stop when it is heard backwards. */
export const KNELL = 2;

export const INSTRUMENTS = {
  /** Celli and basses with long bows. */
  strings: {
    notes: [38, 43, 48, 53, 58, 63, 70],
    variants: 1,
    held: true,
    gain: 0.3,
    echo: 0.5,
    rise: 0.9,
    fall: 1.3,
    make: (r, note) => {
      const f = hertz(note);
      const raw = section(r, 5.2, f, 6, 9, 7);
      mix(raw, filter(whiteNoise(5.2, r), 'band', 2600, 1.2), 0.05);
      const body = filter(raw, 'low', Math.min(3600, 900 + f * 6), 0.6);
      mix(body, filter(raw, 'band', 310, 3), 0.35);
      mix(body, filter(raw, 'band', 1250, 3), 0.3);
      return loop(filter(body, 'high', f * 0.6), LOOP);
    },
  },
  /** People far away who only sing one vowel. */
  choir: {
    notes: [50, 57, 62, 67, 72],
    variants: 1,
    held: true,
    gain: 0.26,
    echo: 0.85,
    rise: 1.4,
    fall: 1.8,
    make: (r, note) => {
      const raw = section(r, 5.4, hertz(note), 7, 13, 16);
      mix(raw, filter(whiteNoise(5.4, r), 'high', 1500), 0.12);
      return loop(
        mouth(raw, [
          [420, 5, 1],
          [780, 6, 0.8],
          [2500, 7, 0.34],
          [3300, 7, 0.16],
        ]),
        LOOP,
      );
    },
  },
  /** The mountain itself. */
  drone: {
    notes: [26, 33],
    variants: 1,
    held: true,
    gain: 0.5,
    echo: 0.25,
    rise: 3,
    fall: 3.5,
    make: (r, note) => {
      const f = hertz(note);
      const out = silence(9);
      // Small speakers cannot play the root, so the ear gets it from the tones above.
      mix(out, tone(9, f), 0.3);
      mix(out, tone(9, f * 1.0045, 'sine', r()), 0.2);
      mix(out, tone(9, f * 2.003, 'sine', r()), 0.5);
      const rough = mix(tone(9, f * 1.002, 'saw'), tone(9, f * 1.497, 'saw', 0.3), 0.6);
      mix(
        out,
        filter(rough, 'low', (t) => 330 + Math.sin(t * 0.7) * 130, 1.4),
        0.75,
      );
      return loop(out, 2);
    },
  },
  /** Short bows that push forward. */
  bows: {
    notes: [38, 43, 48, 53, 58, 65],
    variants: 2,
    held: false,
    gain: 0.42,
    echo: 0.22,
    make: (r, note) => {
      const f = hertz(note);
      const raw = section(r, 0.62, f, 5, 8, 2);
      mix(raw, whiteNoise(0.62, r), 0.3);
      const out = filter(raw, 'low', (t) => 1000 + f * 3 + 4200 * Math.exp(-t * 15), 0.9);
      mix(out, filter(raw, 'band', 300, 3), 0.3);
      return pluck(out, 0.012, 0.46, 0.05);
    },
  },
  /** Low brass, almost a growl. */
  horn: {
    notes: [38, 43, 48, 53],
    variants: 1,
    held: false,
    gain: 0.36,
    echo: 0.5,
    make: (r, note) => {
      const f = hertz(note);
      const raw = section(r, 3.4, f, 4, 7, 3);
      const open = (t: number): number =>
        f * (3 + 9 * Math.min(1, t / 0.16) * Math.exp(-Math.max(0, t - 0.2) * 0.75));
      const out = drive(filter(raw, 'low', open, 1.1), 2.2);
      return pluck(filter(out, 'high', f * 0.7), 0.05, 3.1, 0.5);
    },
  },
  /** One bell in an empty tower. */
  bell: {
    notes: [62, 69, 76],
    variants: 1,
    held: false,
    gain: 0.3,
    echo: 0.8,
    make: (r, note) => {
      const f = hertz(note);
      const out = pluck(ring(5.5, f, BELL, 5, r, 0.68), 0.002, 5);
      return mix(out, click(r, f * 5, 0.02), 0.15);
    },
  },
  bigDrum: {
    notes: [38],
    variants: 3,
    held: false,
    gain: 0.6,
    echo: 0.3,
    make: (r) => {
      const out = silence(1.6);
      mix(out, thud(1.5, 165 + r() * 16, 58, 0.85), 1.4);
      mix(out, pluck(filter(whiteNoise(0.2, r), 'low', 2100 + r() * 400, 0.8), 0.001, 0.12), 1.1);
      mix(out, pluck(tone(0.4, 172 + r() * 8), 0.001, 0.26), 0.35);
      return drive(out, 1.5);
    },
  },
  skin: {
    notes: [50],
    variants: 4,
    held: false,
    gain: 0.5,
    echo: 0.2,
    make: (r) => {
      const out = silence(0.5);
      mix(out, thud(0.45, 260 + r() * 30, 138, 0.26), 1);
      mix(out, pluck(filter(whiteNoise(0.12, r), 'band', 2400 + r() * 700, 0.8), 0.0006, 0.09), 1.4);
      return out;
    },
  },
  /** The ground gives way under a whole army. */
  boom: {
    notes: [26],
    variants: 2,
    held: false,
    gain: 0.95,
    echo: 0.6,
    make: (r) => {
      const out = silence(3);
      mix(out, thud(3, 78, 34, 2.4), 1.6);
      mix(out, pluck(filter(whiteNoise(0.9, r), 'low', 260, 1), 0.002, 0.7), 1);
      return drive(out, 1.7);
    },
  },
  /** A hammer on iron, the heartbeat of the mine. */
  anvil: {
    notes: [74],
    variants: 3,
    held: false,
    gain: 0.42,
    echo: 0.75,
    make: (r) => {
      const out = pluck(ring(1.7, hertz(74), STEEL, 1.5, r, 0.72), 0.0006, 1.5);
      mix(out, click(r, 2600, 0.02), 0.8);
      return mix(out, thud(0.2, 210, 90, 0.12), 0.7);
    },
  },
  /** A pick on stone. */
  pick: {
    notes: [86],
    variants: 4,
    held: false,
    gain: 0.3,
    echo: 0.7,
    make: (r) => {
      const out = pluck(ring(0.4, 1500 + r() * 260, STEEL, 0.24, r, 0.6), 0.0005, 0.26);
      return mix(out, click(r, 1700, 0.03), 1.1);
    },
  },
  timber: {
    notes: [50],
    variants: 4,
    held: false,
    gain: 0.4,
    echo: 0.6,
    make: (r) => knock(r, 170 + r() * 70, 0.16),
  },
  chain: {
    notes: [86],
    variants: 4,
    held: false,
    gain: 0.27,
    echo: 0.3,
    make: (r) => {
      const out = silence(0.2);
      for (let i = 0; i < 3; i++)
        mix(out, pluck(ring(0.12, 2300 + r() * 2200, STEEL, 0.07, r, 0.6), 0.0005, 0.07), 0.6, i * 0.016);
      return mix(out, pluck(filter(whiteNoise(0.1, r), 'high', 5200), 0.001, 0.05), 0.5);
    },
  },
  /** Wet fingers on the rims of glasses. No beginning, no end, and never warm. */
  glass: {
    notes: [62, 69, 76],
    variants: 1,
    held: true,
    gain: 0.2,
    echo: 0.95,
    rise: 1.6,
    fall: 2.2,
    make: (r, note) => {
      const f = hertz(note);
      const out = silence(4.8);
      for (const [k, g] of [
        [1, 1],
        [1.0023, 0.7],
        [2.003, 0.22],
        [3.01, 0.1],
        [4.98, 0.03],
      ]) {
        const [speed, start] = [0.5 + r() * 0.9, r() * 6.28];
        const wave = tone(4.8, (t) => f * k * (1 + Math.sin(t * speed + start) * 0.0008), 'sine', r());
        for (let i = 0; i < wave.length; i++)
          out[i] += wave[i] * g * (0.75 + 0.25 * Math.sin((i / RATE) * (speed * 2.1) + start));
      }
      mix(out, filter(whiteNoise(4.8, r), 'band', f * 2, 9), 0.05);
      return loop(out, LOOP);
    },
  },
  /** Drops of ice that fall on ice. */
  drops: {
    notes: [74, 81, 88],
    variants: 2,
    held: false,
    gain: 0.3,
    echo: 0.8,
    make: (r, note) => {
      const f = hertz(note);
      const out = pluck(ring(2, f, [1, 2.01, 3.03, 5.4], 2, r, 0.42), 0.0012, 1.8);
      mix(out, pluck(ring(0.5, f * 1.003, GLASS, 0.3, r, 0.5), 0.0006, 0.3), 0.3);
      return mix(out, click(r, 5200, 0.008), 0.12);
    },
  },
  /** A crack that runs through the ice, right on the beat. */
  crack: {
    notes: [86],
    variants: 4,
    held: false,
    gain: 0.36,
    echo: 0.5,
    make: (r) => {
      const out = silence(0.5);
      const from = 2300 + r() * 1100;
      mix(
        out,
        pluck(
          tone(0.42, (t) => 190 + from * Math.exp(-t * 26)),
          0.0008,
          0.3,
        ),
        0.8,
      );
      mix(out, click(r, 1900, 0.03), 0.9);
      for (let i = 0; i < 4; i++)
        mix(out, pluck(ring(0.12, 1900 + r() * 2600, GLASS, 0.07, r, 0.5), 0.0005, 0.07), 0.4, r() * 0.07);
      return out;
    },
  },
  /** The wind in the columns of basalt: a church that nobody built. */
  organ: {
    notes: [43, 57, 71],
    variants: 1,
    held: true,
    gain: 0.24,
    echo: 0.8,
    rise: 0.35,
    fall: 0.9,
    make: (r, note) => {
      const f = hertz(note);
      const out = silence(3.2);
      // Rows of pipes, from the long ones to the small ones. No two are tuned alike.
      for (const [k, g] of [
        // Small speakers cannot play the longest pipes, so the low notes get more of the short ones.
        [0.5, note < 50 ? 0.1 : 0.4],
        [1, 1],
        [1.002, 0.55],
        [2.001, note < 50 ? 1 : 0.62],
        [3.003, note < 50 ? 0.62 : 0.3],
        [4.002, note < 50 ? 0.5 : 0.26],
        [5.99, 0.09],
        [8.01, 0.07],
      ]) {
        const [speed, start] = [4.1 + r() * 0.7, r() * 6.28];
        mix(
          out,
          tone(3.2, (t) => f * k * (1 + Math.sin(t * speed + start) * 0.0011), 'sine', r()),
          g,
        );
      }
      // Reeds give the low notes their teeth, wind leaks out of every joint.
      mix(out, filter(tone(3.2, f * 0.9985, 'saw', r()), 'low', Math.min(2600, 900 + f * 3), 0.8), 0.5);
      mix(out, filter(whiteNoise(3.2, r), 'band', Math.min(5200, f * 6), 1.4), 0.05);
      return loop(out, 1.1);
    },
  },
  /** A disc of bronze as large as a gate. It answers late and does not stop. */
  gong: {
    notes: [38],
    variants: 1,
    held: false,
    gain: 0.6,
    echo: 0.7,
    make: (r) => {
      const out = silence(4.2);
      const f = hertz(38);
      for (const [k, g, tail] of [
        [1, 0.6, 4],
        [1.013, 0.4, 3.8],
        [2.42, 0.8, 3.8],
        [3.29, 0.6, 3.2],
        [4.61, 0.46, 2.6],
        [6.13, 0.26, 2.2],
        [8.4, 0.18, 1.6],
        [11.7, 0.13, 1.1],
      ])
        mix(out, pluck(tone(4.2, f * k, 'sine', r()), 0.012, tail), g);
      // The bloom: metal that begins to sing only after the blow
      mix(
        out,
        swell(
          filter(whiteNoise(2.6, r), 'band', (t) => 700 + t * 900, 1.6),
          0.22,
          1.6,
        ),
        0.4,
      );
      mix(out, thud(0.5, 150, 60, 0.35), 0.9);
      return pluck(drive(out, 1.4), 0.004, 3.8, 0.3);
    },
  },
  /** Wood that snaps in the heat. */
  ember: {
    notes: [86],
    variants: 5,
    held: false,
    gain: 0.34,
    echo: 0.35,
    make: (r) => {
      const out = silence(0.16);
      mix(out, click(r, 1500 + r() * 2200, 0.014), 1);
      for (let i = 0; i < 3; i++) mix(out, click(r, 2600 + r() * 3600, 0.008), 0.55, r() * 0.06);
      return mix(out, pluck(filter(whiteNoise(0.14, r), 'high', 3800), 0.001, 0.07), 0.3);
    },
  },
  /** A pipe that grew instead of being carved. Half of it is breath. */
  flute: {
    notes: [62, 69, 76],
    variants: 1,
    held: true,
    gain: 0.24,
    echo: 0.85,
    rise: 0.14,
    fall: 0.55,
    make: (r, note) => {
      const f = hertz(note);
      const out = silence(4.4);
      const start = r() * 6.28;
      // It trembles a little, and never evenly.
      const bend = (t: number): number =>
        1 +
        Math.sin(t * 29 + Math.sin(t * 2.2) * 0.9 + start) * 0.0042 * (0.7 + 0.3 * Math.sin(t * 1.3 + start));
      for (const [k, g] of [
        [1, 1],
        [2, 0.34],
        [3, 0.16],
        [4, 0.05],
      ])
        mix(
          out,
          tone(4.4, (t) => f * k * bend(t), 'sine', r()),
          g,
        );
      const breath = whiteNoise(4.4, r);
      mix(out, filter(breath, 'band', f, 7), 0.5);
      mix(out, filter(breath, 'band', f * 2.02, 5), 0.3);
      mix(out, filter(breath, 'high', 3800), 0.035);
      return loop(out, LOOP);
    },
  },
  /** Bars of hard wood over hollow gourds. */
  wood: {
    notes: [50, 62, 74],
    variants: 2,
    held: false,
    gain: 0.34,
    echo: 0.5,
    make: (r, note) => {
      const f = hertz(note);
      const tail = 0.75 - (note - 50) * 0.011;
      const out = pluck(tone(1.3, f), 0.0015, tail);
      mix(out, pluck(tone(1.3, f * 2.003, 'sine', r()), 0.002, tail * 0.5), 0.2);
      mix(out, pluck(tone(0.5, f * 3.93, 'sine', r()), 0.0008, 0.13), 0.42);
      mix(out, pluck(tone(0.2, f * 9.2, 'sine', r()), 0.0005, 0.035), 0.16);
      return mix(out, pluck(filter(whiteNoise(0.06, r), 'band', 1500 + r() * 500, 1.2), 0.0005, 0.03), 0.4);
    },
  },
  /** A hollow trunk with a slit in it. */
  log: {
    notes: [50],
    variants: 4,
    held: false,
    gain: 0.5,
    echo: 0.35,
    make: (r) => {
      const f = 188 * (0.98 + r() * 0.04);
      const out = pluck(
        tone(0.6, (t) => f * (1 + 0.14 * Math.exp(-t * 60))),
        0.0008,
        0.24,
      );
      mix(out, pluck(tone(0.4, f * 2.31, 'sine', r()), 0.0006, 0.11), 0.42);
      mix(out, pluck(tone(0.3, f * 4.1, 'sine', r()), 0.0006, 0.05), 0.2);
      mix(out, knock(r, 330 + r() * 40, 0.06), 0.5);
      return mix(out, thud(0.3, 150, 96, 0.16), 0.5);
    },
  },
  /** Dry seed pods on a string. */
  pods: {
    notes: [86],
    variants: 5,
    held: false,
    gain: 0.24,
    echo: 0.3,
    make: (r) => {
      const out = silence(0.2);
      for (let i = 0; i < 12; i++)
        mix(
          out,
          pluck(filter(whiteNoise(0.03, r), 'band', 3600 + r() * 3600, 2.5), 0.0006, 0.016),
          0.5 + r() * 0.5,
          0.008 + r() ** 1.5 * 0.11,
        );
      return mix(out, swell(filter(whiteNoise(0.12, r), 'high', 5200), 0.35, 1.4), 0.4);
    },
  },
  /** The bell of the title, heard backwards: it swells, and where somebody should strike it, it stops. */
  knell: {
    notes: [62, 69, 76],
    variants: 1,
    held: false,
    gain: 0.3,
    echo: 0.9,
    make: (r, note) => backwards(pluck(ring(KNELL, hertz(note), BELL, 3.4, r, 0.6), 0.002, 3)),
  },
  /** Somebody who hums at work, with closed lips. */
  hum: {
    notes: [57, 62, 69],
    variants: 1,
    held: true,
    gain: 0.34,
    echo: 0.8,
    rise: 0.16,
    fall: 0.45,
    make: (r, note) => {
      const f = hertz(note);
      const start = r() * 6.28;
      // The voice wanders a little and finds its way back.
      const raw = tone(
        4,
        (t) => f * (1 + Math.sin(t * 31 + start) * 0.0045 + Math.sin(t * 2.1 + start) * 0.003),
        'saw',
      );
      mix(raw, filter(whiteNoise(4, r), 'band', f * 3, 1), 0.12);
      return loop(
        mouth(raw, [
          [f, 2, 1],
          [330, 3, 0.7],
          [f * 2, 4, 0.32],
          [1050, 5, 0.22],
          [2300, 6, 0.07],
        ]),
        LOOP,
      );
    },
  },
  /** Bones on a string. */
  bones: {
    notes: [86],
    variants: 5,
    held: false,
    gain: 0.34,
    echo: 0.45,
    make: (r) => {
      const out = silence(0.22);
      mix(out, bone(r, 620 + r() * 240, 0.09), 1);
      for (let i = 0; i < 2; i++) mix(out, bone(r, 900 + r() * 700, 0.05), 0.55, 0.014 + r() * 0.05);
      return out;
    },
  },
  /** Air and metal that grow towards the next bar. */
  rise: {
    notes: [62],
    variants: 1,
    held: false,
    gain: 0.3,
    echo: 0.5,
    make: (r) => {
      const out = filter(whiteNoise(3.2, r), 'band', (t) => 500 + t * t * 460, 1.1);
      mix(out, ring(3.2, 587, STEEL, 9, r, 0.8), 0.3);
      return swell(out, 0.94, 2.6);
    },
  },
} satisfies Record<string, Instrument>;

export type InstrumentName = keyof typeof INSTRUMENTS;
export const instrument = (name: InstrumentName): Instrument => INSTRUMENTS[name];

/** One note of one instrument, always the same on every computer. */
export function makeNote(name: InstrumentName, note: number, variant: number): Signal {
  let seed = 31 + variant * 211 + note * 17;
  for (let i = 0; i < name.length; i++) seed = (seed * 33 + name.charCodeAt(i)) >>> 0;
  const { held, make } = instrument(name);
  const raw = make(makeRandom(seed), note);
  return held ? level(raw) : finish(raw);
}

/** A held note has no ends, so only its loudness is set: the same for all of them. */
function level(s: Signal): Signal {
  let energy = 0;
  let mean = 0;
  for (const v of s) mean += v;
  mean /= s.length;
  for (const v of s) energy += (v - mean) ** 2;
  const k = 0.28 / Math.sqrt(energy / s.length || 1);
  for (let i = 0; i < s.length; i++) s[i] = Math.max(-1, Math.min(1, (s[i] - mean) * k));
  return s;
}

/** The echo of a hall that is much larger than any cave: long, dark and wide. */
export function makeHall(side: 0 | 1): Signal {
  const r = makeRandom(640 + side * 7);
  const length = 4.2;
  const out = filter(
    filter(whiteNoise(length, r), 'low', (t) => 3600 * Math.exp(-t * 0.95) + 300, 0.7),
    'high',
    170,
  );
  let energy = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    out[i] *= Math.exp(-t * 1.75) * Math.min(1, t / 0.03);
    energy += out[i] ** 2;
  }
  const k = 1 / Math.sqrt(energy);
  for (let i = 0; i < out.length; i++) out[i] *= k;
  return out;
}
