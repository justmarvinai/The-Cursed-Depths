import { INSTRUMENTS, type InstrumentName, instrument } from './instruments.ts';

export const noteKey = (name: InstrumentName, note: number, variant: number): string =>
  `${name}:${note}:${variant}`;

/** Every note that has to be made before music can play. */
export function* allNotes(): Generator<[InstrumentName, number, number]> {
  for (const name of Object.keys(INSTRUMENTS) as InstrumentName[]) {
    const { notes, variants } = instrument(name);
    for (const note of notes) for (let v = 0; v < variants; v++) yield [name, note, v];
  }
}
