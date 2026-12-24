import { describe, expect, it } from 'vitest';
import { RATE } from '../../src/audio/dsp.ts';
import { Conductor } from '../../src/audio/music/conductor.ts';
import { INSTRUMENTS, type InstrumentName, instrument, makeNote } from '../../src/audio/music/instruments.ts';
import { allNotes } from '../../src/audio/music/notes.ts';
import { TRACKS } from '../../src/audio/music/scores.ts';
import { beat, pitch, tune } from '../../src/audio/music/writing.ts';
import { BEDS, type Bed, surroundings } from '../../src/audio/surroundings.ts';
import { emptyWorld } from './helpers.ts';

const peak = (s: Float32Array): number => s.reduce((a, b) => Math.max(a, Math.abs(b)), 0);

describe('the scores', () => {
  it('reads notes, tunes and beats', () => {
    expect(pitch('A4')).toBe(69);
    expect(pitch('Bb3')).toBe(58);
    expect(pitch('C#4')).toBe(61);
    expect(() => pitch('H2')).toThrow();
    expect(tune('D4:3 -:1 | A3:4', 'bell').map((bar) => bar.map((n) => [n.at, n.pitch]))).toEqual([
      [[0, 62]],
      [[0, 57]],
    ]);
    expect(beat('X...o...', 'skin', 50).map((n) => n.at)).toEqual([0, 1]);
  });

  it.each(Object.entries(TRACKS))('%s: every note fits into its bar and its instrument', (_, track) => {
    let notes = 0;
    for (const [name, layer] of Object.entries(track.layers))
      for (let round = 0; round < 2; round++)
        for (let bar = 0; bar < track.bars; bar++)
          for (const n of layer(bar, round)) {
            notes++;
            expect(n.at, name).toBeGreaterThanOrEqual(0);
            expect(n.at, name).toBeLessThan(4);
            expect(n.length).toBeGreaterThan(0);
            expect(Math.abs(n.pan)).toBeLessThanOrEqual(1);
            const { notes: made, held } = instrument(n.play);
            // Played much faster or slower than it was made, a note sounds wrong.
            if (made.length > 1)
              expect(Math.min(...made.map((m) => Math.abs(m - n.pitch))), `${name} ${n.play}`).toBeLessThan(
                8,
              );
            // A held note ends with the piece, or it would pile up in the next round.
            if (held) expect(bar * 4 + n.at + n.length).toBeLessThanOrEqual(track.bars * 4);
          }
    expect(notes).toBeGreaterThan(50);
  });

  it('the same place in the same round always sounds the same', () => {
    const calm = TRACKS.mine.layers.calm;
    expect(calm?.(5, 1)).toEqual(calm?.(5, 1));
    expect(Array.from({ length: 8 }, (_, i) => calm?.(i, 0))).not.toEqual(
      Array.from({ length: 8 }, (_, i) => calm?.(i, 1)),
    );
  });
});

describe('the instruments', () => {
  it.each(Object.keys(INSTRUMENTS) as InstrumentName[])('%s is audible and clean', (name) => {
    const { notes, held } = instrument(name);
    const s = makeNote(name, notes[0], 0);
    expect(s.every(Number.isFinite)).toBe(true);
    expect(peak(s)).toBeGreaterThan(0.4);
    expect(peak(s)).toBeLessThanOrEqual(1);
    // Held notes run in a circle, the others end in silence.
    if (held) expect(Math.abs(s[0] - s[s.length - 1])).toBeLessThan(0.12);
    else expect(Math.abs(s[s.length - 1])).toBeLessThan(0.02);
  });

  it('all notes together stay small enough for the memory', () => {
    let seconds = 0;
    const seen = new Set<string>();
    for (const [name, note, variant] of allNotes()) {
      if (seen.has(name)) continue;
      seen.add(name);
      const { notes, variants } = instrument(name);
      seconds += (makeNote(name, note, variant).length / RATE) * notes.length * variants;
    }
    // About 35 MB. Five layers, five bosses and the ending share these notes.
    expect(seconds).toBeLessThan(200);
  });
});

describe('the surroundings', () => {
  it.each(Object.keys(BEDS) as Bed[])('%s loops without a jump, and both sides differ', (name) => {
    const [a, b] = [BEDS[name](0), BEDS[name](1)];
    expect(peak(a)).toBeGreaterThan(0.5);
    expect(Math.abs(a[0] - a[a.length - 1])).toBeLessThan(0.06);
    expect(a.subarray(0, 500)).not.toEqual(b.subarray(0, 500));
  });

  it('unknown places sound like the mine', () => {
    expect(surroundings('crystal-vein').beds.crystals).toBeGreaterThan(0);
    expect(surroundings('').beds).toEqual({ cave: 1 });
  });
});

describe('the conductor', () => {
  it('plays the fight while enemies are after the hero, and calms down a moment later', () => {
    const c = new Conductor();
    const w = emptyWorld();
    expect(c.cue('title', w, 0.1).track).toBe('title');
    expect(c.cue('play', w, 0.1).levels.combat).toBeUndefined();
    const rat = w.spawn('rat', w.player.x + 3, w.player.z);
    rat.state = 'approach';
    expect(c.cue('play', w, 0.1).levels.combat).toBe(1);
    rat.state = 'idle';
    expect(c.cue('play', w, 1).levels.combat).toBe(1);
    expect(c.cue('play', w, 5).levels.combat).toBeUndefined();
    // Both versions are the same piece, so nothing starts anew.
    expect(c.cue('play', w, 0.1).track).toBe('mine');
    expect(c.cue('death', w, 0.1).track).toBeNull();
  });
});
