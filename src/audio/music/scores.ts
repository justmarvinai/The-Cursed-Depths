import { makeRandom } from '../dsp.ts';
import type { InstrumentName } from './instruments.ts';

/** One note in a bar. Times are in beats. */
export interface Note {
  at: number;
  play: InstrumentName;
  pitch: number;
  length: number;
  /** 1 is normal. */
  gain: number;
  pan: number;
}

export type Layer = 'bed' | 'melody' | 'choir' | 'calm' | 'combat' | 'first' | 'second' | 'third';
export type TrackName = 'title' | 'mine' | 'foreman' | 'frost' | 'warden' | 'lava' | 'colossus';

export interface Track {
  /** Beats in a minute. Every bar has four. */
  tempo: number;
  /** So that all tracks are equally loud. */
  gain: number;
  bars: number;
  layers: Partial<Record<Layer, (bar: number, round: number) => Note[]>>;
}

const NAMES: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** D4, Bb3 or C#5 as a number. */
export function pitch(name: string): number {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!m) throw new Error(`Unknown note ${name}`);
  return NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
}

/** "D5:3 A4:1 | -:4": notes with their length in beats, bar by bar. A minus is silence. */
export function tune(text: string, play: InstrumentName, gain = 1, pan = 0, shift = 0): Note[][] {
  return text.split('|').map((bar) => {
    const out: Note[] = [];
    let at = 0;
    for (const word of bar.trim().split(/\s+/).filter(Boolean)) {
      const [name, beats] = word.split(':');
      const length = Number(beats);
      if (name !== '-') out.push({ at, play, pitch: pitch(name) + shift, length, gain, pan });
      at += length;
    }
    return out;
  });
}

const LOUD: Readonly<Record<string, number>> = { X: 1.25, x: 0.85, o: 0.5 };

/** "X..x..x.": one letter for every sixteenth. Large letters are loud, an o is soft. */
export function beat(text: string, play: InstrumentName, tone: number, gain = 1, pan = 0): Note[] {
  const out: Note[] = [];
  [...text.replaceAll(' ', '')].forEach((c, i) => {
    const loud = LOUD[c];
    if (loud) out.push({ at: i / 4, play, pitch: tone, length: 0.25, gain: loud * gain, pan });
  });
  return out;
}

/** Root and the other tones of every chord, from low to high. */
const CHORDS = {
  Dm: ['D2', 'A2', 'D3', 'F3', 'A3'],
  F: ['F2', 'C3', 'F3', 'A3', 'C4'],
  Gm: ['G2', 'D3', 'G3', 'Bb3', 'D4'],
  A: ['A2', 'E3', 'A3', 'C#4', 'E4'],
  As: ['A2', 'E3', 'A3', 'D4', 'E4'],
  Bb: ['Bb2', 'F3', 'Bb3', 'D4', 'F4'],
  C: ['C3', 'G3', 'C4', 'E4', 'G4'],
  Eb: ['Eb2', 'Bb2', 'Eb3', 'G3', 'Bb3'],
  Am: ['A2', 'E3', 'A3', 'C4', 'E4'],
  // Neither glad nor sad: the chords of the ice have a hole where the third should be.
  Do: ['D2', 'A2', 'D3', 'E3', 'A3'],
  Bo: ['Bb2', 'F3', 'Bb3', 'C4', 'F4'],
  Go: ['G2', 'D3', 'G3', 'A3', 'D4'],
} as const;
type Chord = keyof typeof CHORDS;

const chords = (text: string): Chord[] => text.trim().split(/\s+/) as Chord[];

/** The tones of a chord held for a whole bar. A chord that stays is played as one long note. */
function hold(
  list: readonly Chord[],
  bar: number,
  play: InstrumentName,
  voices: readonly number[],
  gain: number,
  shift = 0,
): Note[] {
  const chord = list[bar];
  if (bar > 0 && list[bar - 1] === chord) return [];
  let bars = 1;
  while (list[bar + bars] === chord) bars++;
  return voices.map((v, i) => ({
    at: 0,
    play,
    pitch: pitch(CHORDS[chord][v]) + shift,
    length: bars * 4,
    gain,
    pan: voices.length < 2 ? 0 : (i / (voices.length - 1) - 0.5) * 0.9,
  }));
}

/** Sixteenths that run over the tones of a chord: 0 is the root, 1 the fifth and so on. */
function run(chord: Chord, steps: string, play: InstrumentName, gain: number): Note[] {
  const out: Note[] = [];
  [...steps.replaceAll(' ', '')].forEach((c, i) => {
    if (c === '.') return;
    const low = pitch(CHORDS[chord][0]);
    // A dash is the half tone above the root: the shadow over everything in the mine.
    const tone = c === '-' ? low + 1 : pitch(CHORDS[chord][Number(c)]);
    const loud = i % 4 === 0 ? 1.15 : i % 2 === 0 ? 0.9 : 0.7;
    out.push({ at: i / 4, play, pitch: tone, length: 0.25, gain: gain * loud, pan: -0.25 });
  });
  return out;
}

/** Something that happens now and then, but always at the same place in the same round. */
const dice = (bar: number, round: number, salt: number): (() => number) =>
  makeRandom(bar * 131 + round * 7919 + salt * 101 + 1);

// ---- Title: a lonely bell, wind, low strings

const HOME = chords('Dm Dm Bb Bb Gm Gm As A Dm F Eb Bb Gm A Dm Dm');
/** The melody of the four seals. It comes back everywhere, and is complete only at the very end. */
const SEALS =
  'D5:3 A4:1 | Bb4:2 A4:2 | F4:3 G4:1 | D4:4 | Bb4:3 D5:1 | C5:2 Bb4:1 G4:1 | A4:4 | -:4 |' +
  'D5:3 A4:1 | C5:2 A4:2 | Bb4:3 G4:1 | F4:4 | G4:2 Bb4:2 | A4:3 E4:1 | D4:4 | -:4';
const title = tune(SEALS, 'bell', 1, 0.12);

const TITLE: Track = {
  tempo: 58,
  gain: 1.5,
  bars: 16,
  layers: {
    bed: (bar) => [
      ...(bar % 8 === 0 ? [note(0, 'drone', 'D1', 32, 0.8)] : []),
      ...hold(HOME, bar, 'strings', bar < 8 ? [0, 1] : [0, 1, 3], 0.72),
    ],
    melody: (bar) => title[bar],
    // The first time the bell is alone.
    choir: (bar, round) =>
      round === 0 && bar < 8 ? [] : hold(HOME, bar, 'choir', [2, 3], bar < 8 ? 0.42 : 0.62, 0),
  },
};

function note(at: number, play: InstrumentName, name: string, length: number, gain: number, pan = 0): Note {
  return { at, play, pitch: pitch(name), length, gain, pan };
}

// ---- The Old Mine: hammers, timber and a deep drone. Calm and combat fit on top of each other.

const VEIN = chords(
  'Dm Dm Dm Dm Gm Gm Dm Dm Bb Bb Gm Gm Eb Eb A A ' + 'Dm Dm C C Bb Bb A A Gm Gm Dm Dm Eb Eb As A',
);
/** Pieces of the melody, as if somebody hummed it far away. */
const HUM = tune(
  '-:4 | -:4 | -:4 | -:4 | -:4 | -:4 | -:4 | -:4 |' +
    'D4:3 A3:1 | Bb3:2 A3:2 | G3:4 | -:4 | -:4 | -:4 | -:4 | -:4 |' +
    '-:4 | -:4 | -:4 | -:4 | D4:3 A3:1 | Bb3:2 A3:2 | E3:4 | -:4 |' +
    'Bb3:3 D4:1 | C4:2 Bb3:1 G3:1 | A3:4 | -:4 | -:4 | -:4 | -:4 | -:4',
  'choir',
  0.55,
  0.3,
);
const DIG = ['x....... x.......', 'x....... x..o....', 'x....... x.......', 'x...o... x.....o.'];
const DRUMS = ['X..x..x.X..x..xo', 'X..x..x.X.x.x.xx', 'X..x..x.X..x..xo', 'X.xx..x.X.x.xxxX'];
const PUSH = ['0.0020100.002013', '0.0020100.303010', '0.0020100.002013', '0.0020-0-1.10203'];

const MINE: Track = {
  tempo: 76,
  gain: 1.4,
  bars: 32,
  layers: {
    calm: (bar, round) => {
      const r = dice(bar, round, 1);
      const out: Note[] = [];
      if (bar % 8 === 0) out.push(note(0, 'drone', 'D1', 32, 0.9));
      if (bar % 8 === 4) out.push(note(0, 'drone', 'A1', 14, 0.4));
      // Whole stretches without strings: silence is what makes a mine large.
      if (bar % 16 >= 4 && bar % 16 < 14) out.push(...hold(VEIN, bar, 'strings', [0, 1], 0.5));
      out.push(...HUM[bar]);
      if (bar % 8 !== 7) out.push(...beat(DIG[bar % 4], 'anvil', 74, 0.42, -0.5));
      if (r() < 0.45) out.push({ ...note(1 + Math.floor(r() * 12) / 4, 'pick', 'D6', 0.25, 0.7), pan: 0.6 });
      if (r() < 0.4) out.push({ ...note(r() * 3.5, 'timber', 'D3', 0.25, 0.6 + r() * 0.5), pan: r() - 0.5 });
      if (bar % 16 === 15)
        out.push(note(1.5, 'timber', 'A2', 0.25, 1), note(2.25, 'timber', 'D3', 0.25, 0.8));
      return out;
    },
    combat: (bar) => {
      const chord = VEIN[bar];
      const out = [
        ...beat(DRUMS[bar % 4], 'bigDrum', 38, 0.62),
        ...beat('..x...x...x...xo', 'skin', 50, 0.8, 0.3),
        ...beat('o.x.o.x.o.x.o.xo', 'chain', 86, 0.8, -0.35),
        ...beat('....x.......x...', 'anvil', 74, 0.75, 0.15),
        ...run(chord, PUSH[bar % 4], 'bows', 0.95),
        ...hold(VEIN, bar, 'strings', [2, 3], 0.55),
      ];
      if (bar % 8 === 0) out.push(note(0, 'boom', 'D1', 4, 0.6));
      if (bar % 8 === 3) out.push(note(0, 'horn', 'D3', 2, 0.6), note(2, 'horn', 'Eb3', 2, 0.6));
      if (bar % 8 === 7) out.push(note(0, 'horn', 'A2', 3, 0.65));
      return out;
    },
  },
};

// ---- The Cursed Foreman: a shift that never ends. Every phase adds more hands.

const SHIFT = chords('Dm Dm Bb Bb Gm Gm A A Dm F Eb Bb Gm A Dm A');
const ORDER = tune(
  'D3:3 F3:1 | F3:2 D3:2 | Bb2:3 D3:1 | F3:4 | G2:3 Bb2:1 | D3:2 G3:2 | A2:4 | -:4 |' +
    'D3:3 A3:1 | A3:2 F3:2 | G3:3 Bb3:1 | F3:4 | G3:3 D3:1 | E3:2 C#3:2 | D3:4 | A2:4',
  'horn',
  0.9,
  0.1,
);
const FURY = tune(SEALS, 'choir', 0.95, 0);
const TOLL = tune(SEALS, 'bell', 0.85, -0.2);
const SLAM = ['X..xX...X..xX.x.', 'X..xX...X.xxX.xx', 'X..xX...X..xX.x.', 'X.xxX.xxX.xxXXXX'];
const RAGE = ['0.0010200.001020', '0.0010203.302010', '0.0010200.001020', '00102030-0102030'];

const FOREMAN: Track = {
  tempo: 88,
  gain: 1,
  bars: 16,
  layers: {
    first: (bar) => [
      ...(bar % 4 === 0 ? [note(0, 'boom', 'D1', 4, 0.75)] : []),
      ...(bar % 8 === 0 ? [note(0, 'drone', 'D1', 32, 0.7)] : []),
      ...beat(SLAM[bar % 4], 'bigDrum', 38, 0.7),
      // His hammer strikes on one and three.
      ...beat('X.......X.......', 'anvil', 74, 0.95, 0),
      ...run(SHIFT[bar], RAGE[bar % 4], 'bows', 1),
      ...ORDER[bar],
    ],
    second: (bar) => [
      ...beat('x.xxx.xxx.xxx.xx', 'skin', 50, 0.75, 0.35),
      ...beat('oxoxoxoxoxoxoxox', 'chain', 86, 0.9, -0.4),
      ...hold(SHIFT, bar, 'strings', [1, 2, 3], 0.72),
      ...hold(SHIFT, bar, 'choir', [2, 4], 0.6),
    ],
    third: (bar) => [
      ...FURY[bar],
      ...TOLL[bar],
      ...beat('..X...X...X...XX', 'bigDrum', 38, 0.5),
      ...hold(SHIFT, bar, 'strings', [3, 4], 0.6, 12),
      ...(bar % 8 === 7 ? [note(0, 'rise', 'D4', 4, 1)] : []),
    ],
  },
};

// ---- The Frost Caverns: glasses that sing, drops that fall, and a floor that must not be woken.

const ICE = chords(
  'Do Do Do Do Bo Bo Do Do Go Go Am Am Bo Bo Do Do ' + 'Do Do F F Bo Bo Am Am Go Go Do Do Eb Eb Am Am',
);
/** The melody of the four seals, frozen: every note waits until the one before has faded. */
const THAW = tune(
  '-:4 | -:4 | -:4 | -:4 | -:4 | -:4 | -:4 | -:4 |' +
    'D5:4 | A4:4 | Bb4:2 A4:2 | F4:4 | -:4 | -:4 | -:4 | -:4 |' +
    '-:4 | -:4 | D5:4 | A4:4 | C5:2 A4:2 | Bb4:4 | G4:4 | F4:4 |' +
    'G4:2 Bb4:2 | A4:4 | E4:4 | D4:4 | -:4 | -:4 | -:4 | -:4',
  'glass',
  0.95,
  -0.2,
);
/** Which tones of the chord fall, one sixteenth after the other. */
const FALL = ['4..3..2.....4...', '..4...3.....2...', '4.....3..2......', '......4..3....2.'];
/** Three and three and two: the ground is never where the foot expects it. */
const SLIP = ['X..x..x...X.x...', 'X..x..x...X.x.xo', 'X..x..x...X.x...', 'X..x..X..x.xX.xx'];
const GLIDE = ['0..2..0.1..2.3..', '0..2..0.1..2.32.', '0..3..2.1..2.0..', '0..2..0.3..2.10.'];

/** Drops that fall over the tones of a chord, two octaves up. */
const drip = (chord: Chord, steps: string, gain: number): Note[] =>
  [...steps].flatMap((c, i) =>
    c === '.'
      ? []
      : [
          {
            at: i / 4,
            play: 'drops' as const,
            pitch: pitch(CHORDS[chord][Number(c)]) + 24,
            length: 0.25,
            gain: gain * (i === 0 ? 1.1 : 0.8),
            pan: 0.5 - (i / 15) * 0.9,
          },
        ],
  );

const FROST: Track = {
  tempo: 66,
  gain: 1.5,
  bars: 32,
  layers: {
    calm: (bar, round) => {
      const r = dice(bar, round, 5);
      const out: Note[] = [];
      if (bar % 8 === 0) out.push(note(0, 'drone', 'D1', 32, 0.75));
      out.push(...hold(ICE, bar, 'glass', [4], 0.62, 12));
      if (bar % 16 >= 6) out.push(...hold(ICE, bar, 'strings', [0, 1], 0.42));
      if (bar % 16 >= 10) out.push(...hold(ICE, bar, 'choir', [3], 0.32));
      out.push(...THAW[bar]);
      if (bar % 8 < 6) out.push(...drip(ICE[bar], FALL[bar % 4], 0.62));
      if (r() < 0.35)
        out.push({ ...note(1 + Math.floor(r() * 10) / 4, 'crack', 'D6', 0.25, 0.3), pan: r() - 0.5 });
      return out;
    },
    combat: (bar) => {
      const out = [
        ...beat(SLIP[bar % 4], 'bigDrum', 38, 0.6),
        ...beat('..x..x..x..x..xo', 'skin', 50, 0.75, 0.3),
        ...beat('x.o.x.o.x.o.x.oo', 'chain', 86, 0.6, -0.4),
        ...beat('....X.......X...', 'crack', 86, 0.95, 0.1),
        ...run(ICE[bar], GLIDE[bar % 4], 'bows', 1),
        ...hold(ICE, bar, 'strings', [2, 3], 0.6),
        ...drip(ICE[bar], bar % 2 ? '4.3.2.4.3.2.4.3.' : '2.3.4.2.3.4.2.3.', 0.4),
      ];
      if (bar % 8 === 0) out.push(note(0, 'boom', 'D1', 4, 0.55));
      if (bar % 8 === 3) out.push(note(0, 'horn', 'D3', 2, 0.55), note(2, 'horn', 'E3', 2, 0.55));
      if (bar % 8 === 7) out.push(note(0, 'horn', 'F3', 1.5, 0.6), note(1.5, 'horn', 'A2', 2.5, 0.65));
      return out;
    },
  },
};

// ---- The Frost Warden: a slow dance that turns into a storm, and at last nothing but the melody.

const WATCH = chords('Dm Dm C C Bb Bb Am Am Gm Gm Dm Dm Eb Eb A A');
/** Her own song. The horns play it like a signal on a wall that nobody attacks any more. */
const POST = tune(
  'A3:3 D3:1 | F3:2 E3:2 | E3:3 C3:1 | G3:4 | D3:3 Bb2:1 | F3:2 D3:2 | E3:4 | -:4 |' +
    'Bb3:3 G3:1 | D3:2 G3:2 | A3:3 F3:1 | D3:4 | Eb3:3 G3:1 | Bb3:2 G3:2 | A3:4 | C#3:4',
  'horn',
  0.85,
  -0.1,
);
const SOLACE = tune(SEALS, 'glass', 1.5, 0);
const VIGIL = tune(SEALS, 'choir', 1, 0, 0);
const DUEL = ['X.....x.X..x..x.', 'X.....x.X..x.xxo', 'X.....x.X..x..x.', 'X..x..x.X.xxX.xX'];
const CUT = ['0.12.012.0.21.0.', '0.12.012.3.21.3.', '0.12.012.0.21.0.', '01230.3.21.3210-'];
const WHITE_OUT = ['4343434343434343', '3232323232323232'];

const WARDEN: Track = {
  tempo: 100,
  gain: 1.05,
  bars: 16,
  layers: {
    first: (bar) => [
      ...(bar % 8 === 0 ? [note(0, 'drone', 'D1', 32, 0.6), note(0, 'boom', 'D1', 4, 0.65)] : []),
      ...beat(DUEL[bar % 4], 'bigDrum', 38, 0.66),
      // Spear on shield
      ...beat('....X.......X.x.', 'crack', 86, 1.05, 0.15),
      ...run(WATCH[bar], CUT[bar % 4], 'bows', 1),
      ...POST[bar],
      ...drip(WATCH[bar], '4.....3.....2...', 0.55),
    ],
    second: (bar) => [
      ...beat('xoxxoxxoxoxxoxxo', 'skin', 50, 0.7, 0.35),
      ...beat('..x...x...x...x.', 'chain', 86, 0.8, -0.4),
      ...hold(WATCH, bar, 'strings', [1, 2, 3], 0.7),
      ...hold(WATCH, bar, 'choir', [2, 4], 0.62),
      // Snow that drives across the picture
      ...run(WATCH[bar], WHITE_OUT[bar % 2], 'bows', 0.42).map((n) => ({
        ...n,
        pan: 0.45,
      })),
      ...(bar % 8 === 7 ? [note(0, 'rise', 'D4', 4, 0.8)] : []),
    ],
    third: (bar) => [
      ...SOLACE[bar],
      ...VIGIL[bar],
      ...beat('..x..x..X..x..xX', 'bigDrum', 38, 0.5),
      ...beat('x.x.x.x.x.x.x.xx', 'crack', 86, 0.42, -0.3),
      ...hold(WATCH, bar, 'strings', [2, 3], 0.6, 12),
      ...(bar % 4 === 0 ? [note(0, 'boom', 'D1', 4, 0.55)] : []),
    ],
  },
};

export const TRACKS: Readonly<Record<TrackName, Track>> = {
  title: TITLE,
  mine: MINE,
  foreman: FOREMAN,
  frost: FROST,
  warden: WARDEN,
  // FIXME M7: own music
  lava: FROST,
  colossus: WARDEN,
};
