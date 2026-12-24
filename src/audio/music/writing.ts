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
  // With its bright third it does not belong to the mountain. Only the jungle has it.
  G: ['G2', 'D3', 'G3', 'B3', 'D4'],
  Eb: ['Eb2', 'Bb2', 'Eb3', 'G3', 'Bb3'],
  // The chords of the day. Nothing in the mountain knows them, they are only heard at the very end.
  D: ['D2', 'A2', 'D3', 'F#3', 'A3'],
  Bm: ['B2', 'F#3', 'B3', 'D4', 'F#4'],
  Em: ['E2', 'B2', 'E3', 'G3', 'B3'],
  Am: ['A2', 'E3', 'A3', 'C4', 'E4'],
  Cm: ['C3', 'G3', 'C4', 'Eb4', 'G4'],
  // Only roots and fifths: stone on stone.
  Dp: ['D2', 'A2', 'D3', 'A3', 'D4'],
  // Neither glad nor sad: the chords of the ice have a hole where the third should be.
  Do: ['D2', 'A2', 'D3', 'E3', 'A3'],
  Bo: ['Bb2', 'F3', 'Bb3', 'C4', 'F4'],
  Go: ['G2', 'D3', 'G3', 'A3', 'D4'],
} as const;
export type Chord = keyof typeof CHORDS;

export const chords = (text: string): Chord[] => text.trim().split(/\s+/) as Chord[];

/** The tones of a chord held for a whole bar. A chord that stays is played as one long note. */
export function hold(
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
export function run(chord: Chord, steps: string, play: InstrumentName, gain: number): Note[] {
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
export const dice = (bar: number, round: number, salt: number): (() => number) =>
  makeRandom(bar * 131 + round * 7919 + salt * 101 + 1);

export function note(
  at: number,
  play: InstrumentName,
  name: string,
  length: number,
  gain: number,
  pan = 0,
): Note {
  return { at, play, pitch: pitch(name), length, gain, pan };
}

/**
 * The same tune from its end to its beginning. A bell that is heard backwards swells for `swell` beats
 * and is cut off where the tune would have struck it.
 */
export function reversed(bars: readonly Note[][], swell = 0): Note[][] {
  const total = bars.length * 4;
  const out: Note[][] = bars.map(() => []);
  bars.forEach((notes, bar) => {
    for (const n of notes) {
      const struck = total - (bar * 4 + n.at);
      const at = (struck - (swell || n.length) + total) % total;
      out[Math.floor(at / 4)].push({ ...n, at: at % 4 });
    }
  });
  return out;
}

/** Drops that fall over the tones of a chord, two octaves up. */
export const drip = (chord: Chord, steps: string, gain: number): Note[] =>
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

/** The melody of the four seals. It comes back everywhere, and is complete only at the very end. */
export const SEALS =
  'D5:3 A4:1 | Bb4:2 A4:2 | F4:3 G4:1 | D4:4 | Bb4:3 D5:1 | C5:2 Bb4:1 G4:1 | A4:4 | -:4 |' +
  'D5:3 A4:1 | C5:2 A4:2 | Bb4:3 G4:1 | F4:4 | G4:2 Bb4:2 | A4:3 E4:1 | D4:4 | -:4';
