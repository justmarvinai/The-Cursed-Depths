import { makeHall, makeNote } from './music/instruments.ts';
import { allNotes, noteKey } from './music/notes.ts';
import { makeCave, makeSound, SOUNDS, type SoundName } from './sounds.ts';
import { BEDS, type Bed } from './surroundings.ts';

type Data = Float32Array<ArrayBuffer>;
export type PairName = Bed | 'echoCave' | 'echoHall';

export type SynthMessage =
  | { type: 'sound'; name: SoundName; variant: number; data: Data }
  | { type: 'note'; key: string; data: Data }
  | { type: 'pair'; name: PairName; left: Data; right: Data }
  | { type: 'done' };

const post = (m: SynthMessage, transfer: Transferable[] = []): void =>
  (self as unknown as { postMessage(m: SynthMessage, t: Transferable[]): void }).postMessage(m, transfer);

const own = (s: Float32Array): Data => new Float32Array(s);

function pair(name: PairName, make: (side: 0 | 1) => Float32Array): void {
  const left = own(make(0));
  const right = own(make(1));
  post({ type: 'pair', name, left, right }, [left.buffer, right.buffer]);
}

/** Two of these run side by side: one makes the sounds, the other the music and the surroundings. */
self.onmessage = (e: MessageEvent<'sounds' | 'music'>): void => {
  if (e.data === 'sounds') {
    for (const name of Object.keys(SOUNDS) as SoundName[])
      for (let variant = 0; variant < SOUNDS[name].variants; variant++) {
        const data = own(makeSound(name, variant));
        post({ type: 'sound', name, variant, data }, [data.buffer]);
      }
    pair('echoCave', makeCave);
  } else {
    pair('echoHall', makeHall);
    for (const [name, note, variant] of allNotes()) {
      const data = own(makeNote(name, note, variant));
      post({ type: 'note', key: noteKey(name, note, variant), data }, [data.buffer]);
    }
    for (const bed of Object.keys(BEDS) as Bed[]) pair(bed, BEDS[bed]);
  }
  post({ type: 'done' });
};
