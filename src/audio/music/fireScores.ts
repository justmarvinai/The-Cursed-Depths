import { beat, chords, dice, hold, type Note, note, run, SEALS, type Track, tune } from './writing.ts';

// ---- The Lava Chambers: the wind plays the basalt columns like an organ, and everything below is on the boil.

const BLAZE = chords(
  'Dp Dp Dp Dp Eb Eb Dp Dp Cm Cm Gm Gm Eb Eb A A ' + 'Dm Dm Eb Eb Cm Cm Dm Dm Bb Bb Gm Gm Eb Eb As A',
);
/** The melody of the four seals, sunk an octave and bent by the heat: its second tone hangs a half tone over the root. */
const EMBERS = tune(
  '-:4 | -:4 | -:4 | -:4 | -:4 | -:4 | -:4 | -:4 |' +
    'D4:3 Eb4:1 | D4:2 C4:2 | Bb3:3 G3:1 | A3:4 | -:4 | -:4 | -:4 | -:4 |' +
    '-:4 | -:4 | -:4 | -:4 | G4:3 F4:1 | Eb4:2 D4:2 | D4:4 | -:4 |' +
    'D4:3 A3:1 | Bb3:2 A3:2 | G3:3 Bb3:1 | D4:4 | Eb4:2 Bb3:2 | G3:4 | -:4 | -:4',
  'organ',
  0.62,
  0.15,
);
/** Bubbles that burst somewhere in the dark: never the same bar twice, but never against the beat. */
const BOIL = ['x.....o...x.....', '....x.....o..x..', 'x..o......x...o.', '..x.....x..o....'];
/** Three, three, three, three, four: it rolls like something heavy that cannot be stopped. */
const ROLL = ['X..x..X..x..X.x.', 'X..x..X..x..X.xx', 'X..x..X..x..X.x.', 'X..x..X..X.XX.XX'];
const SURGE = ['0.-0.20-0.20-0.2', '0.-0.20-0.30-0.3', '0.-0.20-0.20-0.2', '0.-0.23-0.32-010'];

export const LAVA: Track = {
  tempo: 80,
  gain: 1.6,
  bars: 32,
  layers: {
    calm: (bar, round) => {
      const r = dice(bar, round, 9);
      const out: Note[] = [];
      if (bar % 8 === 0) out.push(note(0, 'drone', 'D1', 32, 0.62));
      if (bar % 16 === 0) out.push(note(0, 'gong', 'D2', 4, 0.42));
      if (bar % 8 >= 2) out.push(...hold(BLAZE, bar, 'organ', [1, 2], 0.42));
      if (bar % 16 >= 8 && bar % 16 < 14) out.push(...hold(BLAZE, bar, 'strings', [0, 2], 0.42));
      if (bar >= 20 && bar < 28) out.push(...hold(BLAZE, bar, 'choir', [2, 3], 0.32));
      out.push(...EMBERS[bar]);
      out.push(...beat(BOIL[bar % 4], 'skin', 43, 0.42, r() - 0.5));
      if (bar % 2 === 1) out.push(...beat('..o...o.x.o...o.', 'ember', 86, 0.55, -0.45));
      if (r() < 0.4) out.push({ ...note(Math.floor(r() * 14) / 4, 'ember', 'D6', 0.25, 0.7), pan: 0.6 });
      if (bar % 8 === 6)
        out.push(note(0, 'horn', 'D3', 4, 0.32, -0.4), note(3, 'horn', 'Eb3', 1, 0.26, -0.4));
      return out;
    },
    combat: (bar) => {
      const out = [
        ...beat(ROLL[bar % 4], 'bigDrum', 38, 0.64),
        ...beat('..x..x..x..x..xx', 'skin', 45, 0.78, 0.3),
        ...beat('x.oxo.x.oxo.x.xo', 'ember', 86, 0.9, -0.4),
        ...beat('....X.......X...', 'anvil', 74, 0.62, 0.15),
        ...run(BLAZE[bar], SURGE[bar % 4], 'bows', 1),
        ...hold(BLAZE, bar, 'organ', [2, 3, 4], 0.46),
      ];
      if (bar % 8 === 0) out.push(note(0, 'boom', 'D1', 4, 0.5), note(0, 'gong', 'D2', 4, 0.32));
      if (bar % 8 === 3)
        out.push(
          note(0, 'horn', 'D3', 1.5, 0.62),
          note(1.5, 'horn', 'Eb3', 1.5, 0.62),
          note(3, 'horn', 'D3', 1, 0.5),
        );
      if (bar % 8 === 7) out.push(note(0, 'horn', 'Bb2', 2, 0.65), note(2, 'horn', 'A2', 2, 0.65));
      return out;
    },
  },
};

// ---- The Flame Colossus: every bar is a step of something as large as a church.

const FORGE = chords('Dm Dm Bb Bb Gm Eb A A Dm F Gm Bb Eb A Dm A');
/** What the smelters sang when they poured him. Then nobody sang any more. */
const CASTING = tune(
  'D3:3 Eb3:1 | D3:2 A2:2 | D3:3 F3:1 | D3:4 | G2:3 Bb2:1 | Eb3:2 G3:2 | E3:3 C#3:1 | A2:4 |' +
    'A3:3 D3:1 | A3:2 F3:2 | G3:3 D3:1 | F3:4 | Eb3:3 G3:1 | A3:2 C#3:2 | D3:4 | C#3:4',
  'horn',
  0.95,
  -0.1,
);
const HYMN = tune(SEALS, 'organ', 1.15, 0);
const CHANT = tune(SEALS, 'choir', 0.95, 0, -12);
/** One foot, the other foot. Between them the whole hall shakes. */
const STRIDE = ['X.....x.X...x...', 'X.....x.X...x.xx', 'X.....x.X...x...', 'X...x.x.X.x.xXXX'];
const MOLTEN = ['0..0-.0.0..0-.2.', '0..0-.0.0..02.3.', '0..0-.0.0..0-.2.', '0.120.12-.-0-.-0'];
const GALE = ['0120123201201232', '0120123-01201-3-'];

export const COLOSSUS: Track = {
  tempo: 92,
  gain: 1,
  bars: 16,
  layers: {
    first: (bar) => [
      ...(bar % 8 === 0 ? [note(0, 'drone', 'D1', 32, 0.65), note(0, 'gong', 'D2', 4, 0.75)] : []),
      ...(bar % 2 === 0 ? [note(0, 'boom', 'D1', 4, 0.62)] : []),
      ...beat(STRIDE[bar % 4], 'bigDrum', 38, 0.72),
      ...beat('....x.......x..o', 'anvil', 74, 0.7, 0.2),
      ...run(FORGE[bar], MOLTEN[bar % 4], 'bows', 1),
      ...hold(FORGE, bar, 'organ', [1, 2], 0.52),
      ...CASTING[bar],
    ],
    second: (bar) => [
      ...beat('x..x..x..x..x.x.', 'skin', 45, 0.8, 0.35),
      ...beat('oxoxoxoxoxoxoxxx', 'ember', 86, 0.95, -0.4),
      ...run(FORGE[bar], GALE[bar % 2], 'bows', 0.5).map((n) => ({
        ...n,
        pitch: n.pitch > 60 ? n.pitch : n.pitch + 12,
        pan: 0.45,
      })),
      ...hold(FORGE, bar, 'strings', [2, 3], 0.68),
      ...hold(FORGE, bar, 'choir', [2, 4], 0.6),
      ...(bar % 8 === 7 ? [note(0, 'rise', 'D4', 4, 0.8)] : []),
    ],
    third: (bar) => [
      ...HYMN[bar],
      ...CHANT[bar],
      ...hold(FORGE, bar, 'organ', [3, 4], 0.55),
      ...beat('..x...x...x..xxX', 'bigDrum', 38, 0.5),
      ...(bar % 4 === 0 ? [note(0, 'gong', 'D2', 4, 0.6)] : []),
    ],
  },
};
