import { COLOSSUS, LAVA } from './fireScores.ts';
import { ANCIENT, JUNGLE } from './jungleScores.ts';
import { DAWN, GRAVEDIGGER, RITUAL, TOMB, UNQUIET } from './tombScores.ts';
import { beat, chords, dice, drip, hold, type Note, note, run, SEALS, type Track, tune } from './writing.ts';

export type TrackName =
  | 'title'
  | 'mine'
  | 'foreman'
  | 'frost'
  | 'warden'
  | 'lava'
  | 'colossus'
  | 'jungle'
  | 'ancient'
  | 'tomb'
  | 'gravedigger'
  | 'unquiet'
  | 'seals'
  | 'dawn';

// ---- Title: a lonely bell, wind, low strings

const HOME = chords('Dm Dm Bb Bb Gm Gm As A Dm F Eb Bb Gm A Dm Dm');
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
/** The melody of the seals, frozen: every note waits until the one before has faded. */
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
  lava: LAVA,
  colossus: COLOSSUS,
  jungle: JUNGLE,
  ancient: ANCIENT,
  tomb: TOMB,
  gravedigger: GRAVEDIGGER,
  unquiet: UNQUIET,
  seals: RITUAL,
  dawn: DAWN,
};
