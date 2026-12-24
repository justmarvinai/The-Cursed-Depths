import { beat, chords, dice, hold, type Note, note, run, SEALS, type Track, tune } from './writing.ts';

// ---- The Enchanted Jungle: hollow logs, bars of wood and one flute. Something hums along, and it is not a person.

const CANOPY = chords(
  'Do Do Do Do G G Do Do F F G G Eb Eb A A ' + 'Dm Dm G G Bb Bb F F Gm Gm Dm Dm Eb Eb As A',
);
/** The melody of the four seals with one tone raised: here it sounds like an invitation. */
const LURE = tune(
  '-:4 | -:4 | -:4 | -:4 | D5:3 A4:1 | B4:2 A4:2 | F4:3 G4:1 | D4:4 |' +
    '-:4 | -:4 | -:4 | -:4 | G4:3 Bb4:1 | Eb5:2 D5:2 | C#5:3 A4:1 | E4:4 |' +
    '-:2 A4:1 C5:1 | D5:3 E5:1 | D5:2 B4:2 | G4:4 | Bb4:3 D5:1 | C5:2 Bb4:1 G4:1 | A4:4 | -:4 |' +
    '-:4 | -:4 | -:4 | -:4 | -:4 | -:4 | D5:2 E5:2 | C#5:4',
  'flute',
  0.44,
  0.2,
);
/** Drops that fall from leaf to leaf. Three against four, so nobody can count along. */
const DRIP = ['0..2..3..4..2...', '..1..3..4..3..2.', '0..2..4..3..1...', '....3..2..4.....'];
const LOGS = ['X..x..X...x.x...', 'X..x..X...x.x.o.', 'X..x..X...x.x...', 'X..x..X.x.x.xxxX'];
const HIGH_LOGS = ['..x..x..xx..x..x', '..x..x..xx..x.xx', '..x..x..xx..x..x', '..x..x.x..xx....'];
const CHASE = ['0..0..1.0..0..1.', '0..0..1.0..0..2.', '0..0..1.0..0..1.', '0..0..-.0..-..-.'];

export const JUNGLE: Track = {
  tempo: 84,
  gain: 1.5,
  bars: 32,
  layers: {
    calm: (bar, round) => {
      const r = dice(bar, round, 13);
      const out: Note[] = [];
      if (bar % 8 === 0) out.push(note(0, 'drone', 'D1', 32, 0.5));
      if (bar % 8 !== 7) out.push(...run(CANOPY[bar], DRIP[bar % 4], 'wood', 0.7).map(up));
      if (bar % 16 >= 4 && bar % 16 < 14) out.push(...hold(CANOPY, bar, 'strings', [0, 2], 0.5));
      if (bar >= 8 && bar < 16) out.push(...hold(CANOPY, bar, 'choir', [2, 3], 0.34));
      if (bar >= 24) out.push(...hold(CANOPY, bar, 'glass', [3, 4], 0.4, 12));
      out.push(...LURE[bar]);
      if (bar % 4 === 1) out.push(...beat('....o.......o.o.', 'pods', 86, 0.7, -0.5));
      if (bar % 4 === 3) out.push(...beat('x.....x.........', 'log', 50, 0.5, 0.4));
      if (r() < 0.35) out.push({ ...note(1 + Math.floor(r() * 10) / 4, 'log', 'A3', 0.25, 0.42), pan: -0.6 });
      return out;
    },
    combat: (bar) => {
      const out = [
        ...beat(LOGS[bar % 4], 'log', 45, 0.95, -0.2),
        ...beat(HIGH_LOGS[bar % 4], 'log', 57, 0.7, 0.35),
        ...beat('X.....X...X.....', 'bigDrum', 38, 0.6),
        ...beat('x.oxx.oxx.oxx.xo', 'pods', 86, 0.85, -0.45),
        ...run(CANOPY[bar], CHASE[bar % 4], 'bows', 1),
        ...run(CANOPY[bar], '2.3.4.3.2.3.4.32', 'wood', 0.55).map(up),
        ...hold(CANOPY, bar, 'strings', [2, 3], 0.42),
      ];
      if (bar % 8 === 0) out.push(note(0, 'boom', 'D1', 4, 0.5));
      if (bar % 8 === 3) out.push(note(0, 'horn', 'D3', 1.5, 0.55), note(1.5, 'horn', 'F3', 2.5, 0.55));
      if (bar % 8 === 7) out.push(note(0, 'horn', 'G2', 2, 0.6), note(2, 'horn', 'A2', 2, 0.6));
      return out;
    },
  },
};

/** An octave higher and to the other side: over the drums, not in them. */
const up = (n: Note): Note => ({ ...n, pitch: n.pitch + 12, pan: 0.35 });

// ---- The Ancient Root: a rite for something that was here before the mountain.

const RITE = chords('Dm Gm Bb Dm Gm C F A Dm Am Gm Bb Eb A Dm A');
const CALLER = tune(
  'D3:3 F3:1 | G3:2 D3:2 | F3:3 D3:1 | A2:4 | Bb2:3 D3:1 | E3:2 G3:2 | F3:3 C3:1 | E3:2 C#3:2 |' +
    'D3:3 A3:1 | C4:2 A3:2 | Bb3:3 G3:1 | F3:4 | G3:3 Eb3:1 | E3:2 C#3:2 | D3:4 | A2:4',
  'horn',
  0.95,
  -0.15,
);
const HYMN = tune(SEALS, 'flute', 0.95, 0.1);
const DEEP_HYMN = tune(SEALS, 'choir', 1, 0, -12);
/** Its heart: two beats, and a pause in which nobody dares to move. */
const HEART = ['XX......XX......', 'XX......XX....x.', 'XX......XX......', 'XX..XX..XX..XXXX'];
const RITUAL = ['x.xx.x.xx.xx.x.x', 'x.xx.x.xx.x.xxxx', 'x.xx.x.xx.xx.x.x', 'x.xxx.xxx.xxxxxx'];
const GRASP = ['0..0..0.0..-..0.', '0..0..0.1..0..-.', '0..0..0.0..-..0.', '0.-0.-0.-0.10-0-'];

export const ANCIENT: Track = {
  tempo: 100,
  gain: 1,
  bars: 16,
  layers: {
    first: (bar) => [
      ...(bar % 8 === 0 ? [note(0, 'drone', 'D1', 32, 0.6), note(0, 'gong', 'D2', 4, 0.6)] : []),
      ...(bar % 4 === 0 ? [note(0, 'boom', 'D1', 4, 0.55)] : []),
      ...beat(HEART[bar % 4], 'bigDrum', 38, 0.7),
      ...beat(RITUAL[bar % 4], 'log', 45, 0.8, 0.25),
      ...run(RITE[bar], GRASP[bar % 4], 'bows', 1),
      ...hold(RITE, bar, 'strings', [1, 2], 0.5),
      ...CALLER[bar],
    ],
    second: (bar) => [
      ...beat('..x..x..xx..x..x', 'log', 57, 0.75, -0.35),
      ...beat('x.oxx.oxx.oxx.xx', 'pods', 86, 0.95, -0.4),
      ...beat('....X.......X...', 'skin', 50, 0.7, 0.3),
      ...run(RITE[bar], bar % 2 ? '4321432143214321' : '1234123412341234', 'wood', 0.62).map(up),
      ...hold(RITE, bar, 'choir', [2, 3], 0.62),
      ...hold(RITE, bar, 'strings', [3, 4], 0.55),
      ...(bar % 8 === 7 ? [note(0, 'rise', 'D4', 4, 0.8)] : []),
    ],
    third: (bar) => [
      ...HYMN[bar],
      ...DEEP_HYMN[bar],
      ...hold(RITE, bar, 'glass', [3, 4], 0.5, 12),
      ...hold(RITE, bar, 'organ', [2, 3], 0.36),
      ...beat('..x...x...x..xxX', 'bigDrum', 38, 0.5),
      ...(bar % 4 === 0 ? [note(0, 'gong', 'D2', 4, 0.5)] : []),
    ],
  },
};
