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
export type TrackName = 'title' | 'mine' | 'foreman';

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

export const TRACKS: Readonly<Record<TrackName, Track>> = { title: TITLE, mine: MINE, foreman: FOREMAN };
