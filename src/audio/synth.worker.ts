import { ANCIENT_SOUNDS } from './ancientSounds.ts';
import { COLOSSUS_SOUNDS } from './colossusSounds.ts';
import { FROST_SOUNDS } from './frostSounds.ts';
import { GRAVEDIGGER_SOUNDS } from './gravediggerSounds.ts';
import { HOME_SOUNDS } from './homeSounds.ts';
import { JUNGLE_SOUNDS } from './jungleSounds.ts';
import { LAVA_SOUNDS } from './lavaSounds.ts';
import { makeHall, makeNote } from './music/instruments.ts';
import { allNotes, noteKey } from './music/notes.ts';
import { makeCave, makeSound, SOUNDS, type SoundName } from './sounds.ts';
import { BEDS, type Bed } from './surroundings.ts';
import { TOMB_SOUNDS } from './tombSounds.ts';
import { UNQUIET_SOUNDS } from './unquietSounds.ts';
import { WARDEN_SOUNDS } from './wardenSounds.ts';

type Data = Float32Array<ArrayBuffer>;
export type PairName = Bed | 'echoCave' | 'echoHall';

export type SynthMessage =
  | { type: 'sound'; name: SoundName; variant: number; data: Data }
  | { type: 'note'; key: string; data: Data }
  | { type: 'pair'; name: PairName; left: Data; right: Data }
  /** Everything a new game needs is there. What belongs to deeper layers follows. */
  | { type: 'ready' }
  | { type: 'done' };

/** Three of these run side by side. */
export type SynthPart = 'sounds' | 'moreSounds' | 'music';

const post = (m: SynthMessage, transfer: Transferable[] = []): void =>
  (self as unknown as { postMessage(m: SynthMessage, t: Transferable[]): void }).postMessage(m, transfer);

const own = (s: Float32Array): Data => new Float32Array(s);

function pair(name: PairName, make: (side: 0 | 1) => Float32Array): void {
  const left = own(make(0));
  const right = own(make(1));
  post({ type: 'pair', name, left, right }, [left.buffer, right.buffer]);
}

function sounds(names: readonly string[], odd: number): void {
  names.forEach((key, i) => {
    if (i % 2 !== odd) return;
    const name = key as SoundName;
    for (let variant = 0; variant < SOUNDS[name].variants; variant++) {
      const data = own(makeSound(name, variant));
      post({ type: 'sound', name, variant, data }, [data.buffer]);
    }
  });
}

const DEEP = [
  ...Object.keys(FROST_SOUNDS),
  ...Object.keys(WARDEN_SOUNDS),
  ...Object.keys(LAVA_SOUNDS),
  ...Object.keys(COLOSSUS_SOUNDS),
  ...Object.keys(JUNGLE_SOUNDS),
  ...Object.keys(ANCIENT_SOUNDS),
  ...Object.keys(TOMB_SOUNDS),
  ...Object.keys(GRAVEDIGGER_SOUNDS),
  ...Object.keys(UNQUIET_SOUNDS),
  ...Object.keys(HOME_SOUNDS),
];
const DEEP_BEDS: readonly Bed[] = [
  'frost',
  'crystals',
  'lava',
  'forge',
  'jungle',
  'bog',
  'tomb',
  'abyss',
  'morning',
];

self.onmessage = (e: MessageEvent<SynthPart>): void => {
  if (e.data !== 'music') {
    const odd = e.data === 'sounds' ? 0 : 1;
    if (!odd) pair('echoCave', makeCave);
    sounds(
      Object.keys(SOUNDS).filter((name) => !DEEP.includes(name)),
      odd,
    );
    post({ type: 'ready' });
    sounds(DEEP, odd);
  } else {
    pair('echoHall', makeHall);
    for (const [name, note, variant] of allNotes()) {
      const data = own(makeNote(name, note, variant));
      post({ type: 'note', key: noteKey(name, note, variant), data }, [data.buffer]);
    }
    for (const bed of Object.keys(BEDS) as Bed[]) if (!DEEP_BEDS.includes(bed)) pair(bed, BEDS[bed]);
    post({ type: 'ready' });
    for (const bed of DEEP_BEDS) pair(bed, BEDS[bed]);
  }
  post({ type: 'done' });
};
