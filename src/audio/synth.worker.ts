import { makeAmbience, makeCave, makeSound, SOUNDS, type SoundName } from './sounds.ts';

export type SynthMessage =
  | { type: 'sound'; name: SoundName; variant: number; data: Float32Array<ArrayBuffer> }
  | {
      type: 'pair';
      name: 'cave' | 'ambience';
      left: Float32Array<ArrayBuffer>;
      right: Float32Array<ArrayBuffer>;
    }
  | { type: 'done' };

const post = (m: SynthMessage, transfer: Transferable[] = []): void =>
  (self as unknown as { postMessage(m: SynthMessage, t: Transferable[]): void }).postMessage(m, transfer);

const own = (s: Float32Array): Float32Array<ArrayBuffer> => new Float32Array(s);

for (const name of Object.keys(SOUNDS) as SoundName[])
  for (let variant = 0; variant < SOUNDS[name].variants; variant++) {
    const data = own(makeSound(name, variant));
    post({ type: 'sound', name, variant, data }, [data.buffer]);
  }
for (const [name, make] of [
  ['cave', makeCave],
  ['ambience', makeAmbience],
] as const) {
  const left = own(make(0));
  const right = own(make(1));
  post({ type: 'pair', name, left, right }, [left.buffer, right.buffer]);
}
post({ type: 'done' });
