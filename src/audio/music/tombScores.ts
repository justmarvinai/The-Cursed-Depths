import { KNELL } from './instruments.ts';
import {
  beat,
  chords,
  dice,
  hold,
  type Note,
  note,
  reversed,
  run,
  SEALS,
  type Track,
  tune,
} from './writing.ts';

/** Beats that a bell needs to swell when it is heard backwards. */
const swell = (tempo: number): number => (KNELL * tempo) / 60;

/** Backwards and in the middle of the piece, with silence around it. */
const placed = (bars: readonly Note[][], from: number, total: number): Note[][] =>
  Array.from({ length: total }, (_, bar) => bars[bar - from] ?? []);

// ---- The Origin of the Curse: the title from its end to its beginning. Somebody still hums it the right way round,
// but he never gets further than four notes.

const TOMB_TEMPO = 72;
const GRAVE = chords(
  'Dm Dm Dm Dm A Gm Bb Eb F Dm A As Gm Gm Bb Bb ' + 'Dm Dm Cm Cm Bb Bb A A Gm Gm Eb Eb Dm Dm As A',
);
const UNDONE = placed(reversed(tune(SEALS, 'knell', 1.05, 0.2), swell(TOMB_TEMPO)), 8, 32);
const LOST_HUM = tune(
  '-:4 | D4:3 A3:1 | Bb3:2 A3:2 | -:4 | -:4 | -:4 | -:4 | -:4 |' +
    '-:4 | -:4 | -:4 | -:4 | -:4 | -:4 | -:4 | -:4 |' +
    '-:4 | -:4 | -:4 | -:4 | -:4 | -:4 | -:4 | -:4 |' +
    '-:4 | D4:3 A3:1 | Bb3:2 A3:2 | F3:3 G3:1 | -:4 | -:4 | -:4 | -:4',
  'hum',
  0.9,
  -0.35,
);
/** Every bar reads the same from both ends. */
const MIRROR = ['X..x..X..X..x..X', 'X.xX..x..x..Xx.X', 'X..x..X..X..x..X', 'XX.x.X.xx.X.x.XX'];
const RATTLE = ['o.xo.x.oo.x.ox.o', 'x..xo.x..x.ox..x', 'o.xo.x.oo.x.ox.o', 'x.xxo.xxxx.oxx.x'];
const FALLING = ['3.2.1.0..0.1.2.3', '-.0.3.2..2.3.0.-', '3.2.1.0..0.1.2.3', '3210-.0..0.-0123'];

export const TOMB: Track = {
  tempo: TOMB_TEMPO,
  gain: 1.55,
  bars: 32,
  layers: {
    calm: (bar, round) => {
      const r = dice(bar, round, 17);
      const out: Note[] = [];
      if (bar % 8 === 0) out.push(note(0, 'drone', 'D1', 32, 0.72));
      if (bar % 16 >= 4 && bar % 16 < 14) out.push(...hold(GRAVE, bar, 'strings', [0, 1], 0.46));
      if (bar >= 12 && bar < 22) out.push(...hold(GRAVE, bar, 'choir', [2, 3], 0.36));
      // A tone that belongs to no chord hangs under the ceiling.
      if (bar % 16 === 4) out.push(note(0, 'glass', 'Eb5', 14, 0.3, 0.6));
      if (bar % 16 === 11) out.push(note(0, 'glass', 'C#5', 10, 0.28, -0.6));
      out.push(...UNDONE[bar], ...LOST_HUM[bar]);
      if (bar % 8 === 3) out.push(note(0, 'boom', 'D1', 4, 0.32));
      if (r() < 0.5) {
        const at = Math.floor(r() * 12) / 4;
        out.push({ ...note(at, 'bones', 'D6', 0.25, 0.5), pan: r() - 0.5 });
        if (r() < 0.6) out.push({ ...note(at + 0.5, 'bones', 'D6', 0.25, 0.32), pan: r() - 0.5 });
      }
      return out;
    },
    combat: (bar) => {
      const last = bar % 8 === 7;
      // Every eighth bar is cut off before it ends, and there is nothing for one beat.
      const cut = (text: string): string => (last ? `${text.slice(0, 12)}....` : text);
      const out = [
        ...beat(cut(MIRROR[bar % 4]), 'bigDrum', 38, 0.62),
        ...beat(cut('x..xx..xx..xx..x'), 'skin', 45, 0.72, 0.3),
        ...beat(cut(RATTLE[bar % 4]), 'bones', 86, 0.95, -0.4),
        ...run(GRAVE[bar], cut(FALLING[bar % 4]), 'bows', 1),
        ...hold(GRAVE, bar, 'strings', [2, 3], 0.55),
      ];
      if (bar % 4 === 0) out.push(...hold(GRAVE, bar, 'choir', [3, 4], 0.4));
      if (bar % 8 === 0) out.push(note(0, 'boom', 'D1', 4, 0.55));
      if (bar % 4 === 2) out.push(note(4 - swell(TOMB_TEMPO), 'knell', 'D4', 2, 0.9, 0.4));
      if (bar % 8 === 3) out.push(note(0, 'horn', 'Eb3', 2, 0.6), note(2, 'horn', 'D3', 2, 0.6));
      if (last) out.push(note(0, 'horn', 'C#3', 1.5, 0.62), note(1.5, 'horn', 'A2', 1.5, 0.66));
      return out;
    },
  },
};

// ---- The Gravedigger: a funeral march for one spade. Then the guests arrive. Then somebody puts out the light.

const FUNERAL_TEMPO = 92;
const PROCESSION = chords('Dm Dm Cm Dm Bb Bb Gm A Dm F Eb Dm Gm Bb As A');
/** The melody of the seals, two octaves down: he hums it while he works, and he always knew what it was. */
const DIRGE = tune(SEALS, 'horn', 1, 0.12, -24);
/** In, up, and over the shoulder. The fourth one is always a little late. */
const SPADE = ['X.....x.X.....x.', 'X.....x.X.....x.', 'X.....x.X.....x.', 'X.....x...X..x.x'];
const EARTH = ['...x.......x....', '...x.......x.x..', '...x.......x....', '...x........x...'];
const TREAD = ['0..00.1.0..00.2.', '0..00.1.3..2.1.-', '0..00.1.0..00.2.', '0..0-.0.3.2.1.0.'];
/** What those in the other graves have to say about it. */
const GUESTS = tune(
  'D4:2 C4:2 | D4:4 | Eb4:2 D4:2 | A3:4 | Bb3:3 C4:1 | D4:4 | D4:2 Bb3:2 | C#4:4 |' +
    'D4:2 F4:2 | C4:4 | Eb4:3 D4:1 | A3:4 | Bb3:2 D4:2 | F4:4 | E4:2 D4:2 | C#4:4',
  'choir',
  1.05,
  -0.15,
);
const HEARSE = ['0000-000000-0010', '0010-010-0100-00', '0000-000000-0010', '01020103-0-3-2-1'];
const TOLLING = tune('D4:4 | -:4 | D4:4 | -:4 | D4:4 | -:4 | Bb3:4 | A3:4', 'knell', 1.05, 0.35);

export const GRAVEDIGGER: Track = {
  tempo: FUNERAL_TEMPO,
  gain: 1.05,
  bars: 16,
  layers: {
    first: (bar) => [
      ...(bar % 8 === 0 ? [note(0, 'drone', 'D1', 32, 0.65), note(0, 'boom', 'D1', 4, 0.7)] : []),
      ...beat(SPADE[bar % 4], 'bigDrum', 38, 0.7),
      ...beat(SPADE[bar % 4], 'pick', 86, 0.8, -0.3),
      ...beat(EARTH[bar % 4], 'timber', 45, 0.9, 0.35),
      ...run(PROCESSION[bar], TREAD[bar % 4], 'bows', 1),
      ...DIRGE[bar],
      ...hold(PROCESSION, bar, 'strings', [1, 2], 0.5),
      ...TOLLING[bar % 8],
    ],
    second: (bar) => [
      ...GUESTS[bar],
      ...beat('x.xxx.x.x.xxx.xx', 'skin', 48, 0.72, 0.35),
      ...beat('o.xo.xo.o.xo.xox', 'bones', 86, 1, -0.4),
      ...hold(PROCESSION, bar, 'strings', [2, 3], 0.6),
      ...hold(PROCESSION, bar, 'organ', [2, 4], 0.4),
    ],
    third: (bar) => [
      ...run(PROCESSION[bar], HEARSE[bar % 4], 'bows', 1.1),
      ...beat('X..X..X.X..X..XX', 'bigDrum', 38, 0.6),
      ...beat('....X.......X.x.', 'anvil', 62, 0.7, 0.2),
      ...hold(PROCESSION, bar, 'choir', [3, 4], 0.6),
      ...(bar % 4 === 0 ? [note(0, 'glass', bar % 8 ? 'C#5' : 'Eb5', 14, 0.4, 0.5)] : []),
      ...(bar % 8 === 7 ? [note(0, 'rise', 'D4', 4, 0.95)] : []),
    ],
  },
};

// ---- The Unquiet One: a man who hums. Then everybody he has been. Then the dark.

const UNQUIET_TEMPO = 104;
const DESCENT = chords('Dm Dm Bb A Gm Gm Eb A Dm Cm Bb F Gm Eb As A');
/** The lamplighter sings the melody as it should be. It is the spirit that moves his feet. */
const LAMPLIGHTER = tune(SEALS, 'hum', 1.25, -0.1, -12);
const FEET = ['X.....X..X....x.', 'X.....X..X..x.x.', 'X.....X..X....x.', 'X..x..X..X.xx.xX'];
const THREADS = ['0.1.2.1.0.1.2.-.', '0.1.2.1.3.2.1.-.', '0.1.2.1.0.1.2.-.', '0-0.1-1.2-2.3-3.'];
/** Four bars for each of those it calls back: the Foreman, the Warden, the Colossus and the Root. */
const REMEMBERED = tune(
  'D3:3 F3:1 | F3:2 D3:2 | Bb2:3 D3:1 | F3:4 |' +
    'A3:3 D3:1 | F3:2 E3:2 | Eb3:3 C3:1 | G3:4 |' +
    'D3:3 Eb3:1 | D3:2 A2:2 | D3:3 F3:1 | D3:4 |' +
    'D3:3 F3:1 | G3:2 D3:2 | E3:3 D3:1 | A2:4',
  'horn',
  1,
  0.1,
);
const HANDS = [
  { play: 'anvil', tone: 74, beat: 'X...x...X...x.x.' },
  { play: 'crack', tone: 86, beat: 'X..x..x.X..x.xx.' },
  { play: 'ember', tone: 86, beat: 'XxoxXxoxXxoxXxXx' },
  { play: 'log', tone: 50, beat: 'X..x..Xx..X.x.xX' },
] as const;
const UNSUNG = reversed(tune(SEALS, 'choir', 1.05, 0));
const UNRUNG = reversed(tune(SEALS, 'knell', 1.1, 0.15), swell(UNQUIET_TEMPO));
const PULSE = ['XX......XX......', 'XX......XX....X.', 'XX......XX......', 'XX..XX..XX..XXXX'];
const HUNT = ['0000-000000-0000', '0000-00011-10000'];

export const UNQUIET: Track = {
  tempo: UNQUIET_TEMPO,
  gain: 1.05,
  bars: 16,
  layers: {
    first: (bar) => [
      ...(bar % 8 === 0 ? [note(0, 'drone', 'D1', 32, 0.65), note(0, 'boom', 'D1', 4, 0.6)] : []),
      ...LAMPLIGHTER[bar],
      ...beat(FEET[bar % 4], 'bigDrum', 38, 0.7),
      ...beat('..x...x...x..x.x', 'bones', 86, 0.95, 0.35),
      ...run(DESCENT[bar], THREADS[bar % 4], 'bows', 1),
      ...hold(DESCENT, bar, 'strings', [1, 2], 0.55),
      ...(bar % 4 === 3 ? [note(4 - swell(UNQUIET_TEMPO), 'knell', 'D4', 2, 1, -0.4)] : []),
    ],
    second: (bar) => {
      const hand = HANDS[Math.floor(bar / 4)];
      return [
        ...REMEMBERED[bar],
        ...beat(hand.beat, hand.play, hand.tone, 0.85, -0.3),
        ...beat('x.xxx.xxx.xxx.xx', 'skin', 48, 0.7, 0.35),
        ...beat('..X...X...X...XX', 'bigDrum', 38, 0.5),
        ...hold(DESCENT, bar, 'strings', [2, 3], 0.6),
        ...hold(DESCENT, bar, 'choir', [2, 4], 0.6),
        ...(bar % 4 === 3 ? [note(1.5, 'rise', 'D4', 2.5, 0.8)] : []),
      ];
    },
    third: (bar) => [
      ...UNSUNG[bar],
      ...UNRUNG[bar],
      ...beat(PULSE[bar % 4], 'bigDrum', 38, 0.78),
      ...run(DESCENT[bar], HUNT[bar % 2], 'bows', 0.72),
      ...beat('o.oxo.oxo.oxo.xx', 'bones', 86, 0.9, -0.35),
      ...(bar % 4 === 0 ? [note(0, 'glass', bar % 8 ? 'C#5' : 'Eb5', 14, 0.5, 0.5)] : []),
      ...(bar % 4 === 0 ? [note(0, 'boom', 'D1', 4, 0.6)] : []),
    ],
  },
};

// ---- The seals: a heart that beats slower, and a melody that gets its voices back one by one.

const RETURN = chords('Dm Dm Bb Bb Gm Gm As A Dm F Eb Bb Gm A Dm Dm');
const WHOLE = tune(SEALS, 'bell', 1.05, 0.1);
const UNDER = tune(SEALS, 'hum', 1.1, -0.2, -12);

export const RITUAL: Track = {
  tempo: 66,
  gain: 1.35,
  bars: 16,
  layers: {
    bed: (bar) => [
      ...(bar % 8 === 0 ? [note(0, 'drone', 'D1', 32, 0.75)] : []),
      ...beat(bar % 4 === 3 ? 'XX......XX..x.x.' : 'XX......XX......', 'bigDrum', 38, 0.62),
      ...beat('....o.......o...', 'bones', 86, 0.7, 0.4),
      ...run(RETURN[bar], '0...0...0...0.-.', 'bows', 0.8),
    ],
    first: (bar) => [...UNDER[bar], ...hold(RETURN, bar, 'strings', [0, 1], 0.55)],
    second: (bar) => [
      ...hold(RETURN, bar, 'choir', [2, 3], 0.62),
      ...hold(RETURN, bar, 'strings', [2, 3], 0.5),
    ],
    third: (bar) => [
      ...WHOLE[bar],
      ...hold(RETURN, bar, 'glass', [4], 0.45, 12),
      ...(bar % 8 === 7 ? [note(0, 'rise', 'D4', 4, 0.6)] : []),
    ],
  },
};

// ---- The morning: a child hums what her father hummed. And for the first time somebody sings it to its end.

const MORNING = chords('Dm Dm Bb Bb Gm Gm As A ' + 'D D Bm Bm G A As A D A G D Em A D D');
/** The melody of the seals under a sky. */
const DAY =
  'D5:3 A4:1 | B4:2 A4:2 | F#4:3 G4:1 | D4:4 | B4:3 D5:1 | C#5:2 B4:1 G4:1 | A4:4 | -:4 |' +
  'D5:3 A4:1 | C#5:2 A4:2 | B4:3 G4:1 | F#4:4 | G4:2 B4:2 | A4:3 E4:1 | D4:4 | -:4';
const LENE = tune(SEALS, 'hum', 0.85, 0.1).slice(0, 8);
const ALL = placed(tune(DAY, 'bell', 1.25, 0.15), 8, 24);
const CHOIR = placed(tune(DAY, 'choir', 1, -0.1), 8, 24);
const FLUTE = placed(tune(DAY, 'flute', 0.62, 0.3), 8, 24).map((notes, bar) => (bar < 16 ? [] : notes));

const high = (n: Note): Note => ({ ...n, pitch: n.pitch + 12, pan: -0.4 });

export const DAWN: Track = {
  tempo: 66,
  gain: 1.45,
  bars: 24,
  layers: {
    bed: (bar) => [
      ...(bar === 0 ? [note(0, 'drone', 'D1', 30, 0.4)] : []),
      ...(bar % 8 === 0 && bar > 0 ? [note(0, 'drone', 'D1', 32, 0.55)] : []),
      ...(bar >= 4 ? hold(MORNING, bar, 'strings', bar < 8 ? [0, 1] : [0, 1, 3], 0.66) : []),
      ...(bar >= 8 ? hold(MORNING, bar, 'strings', [2, 4], 0.4) : []),
      ...(bar >= 8 && bar % 2 === 0 ? run(MORNING[bar], '0...1...2...1...', 'wood', 0.5).map(high) : []),
      ...(bar >= 16 && bar % 4 === 0 ? [note(0, 'horn', 'D3', 4, 0.42, -0.3)] : []),
    ],
    melody: (bar, round) => [
      ...(LENE[bar] ?? []),
      // When it begins again, the bell is there from the start.
      ...(round > 0 && bar < 8 ? tune(SEALS, 'bell', 0.7, 0.15)[bar] : []),
      ...ALL[bar],
      ...CHOIR[bar],
      ...FLUTE[bar],
    ],
  },
};
