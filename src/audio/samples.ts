import { RATE } from './dsp.ts';
import type { SoundName } from './sounds.ts';
import type { PairName, SynthMessage } from './synth.worker.ts';

type Data = Float32Array<ArrayBuffer>;

/** Everything our workers have made, first as numbers and then as sounds for the browser. */
export class Samples {
  readonly sounds = new Map<SoundName, AudioBuffer[]>();
  readonly notes = new Map<string, AudioBuffer>();
  private readonly raw = new Map<SoundName, Data[]>();
  private readonly rawNotes = new Map<string, Data>();
  private readonly rawPairs = new Map<PairName, [Data, Data]>();
  private readonly pairs = new Map<PairName, AudioBuffer>();

  /** Computes every sound in the background, on two threads side by side. */
  async make(): Promise<void> {
    await Promise.all([this.work('sounds'), this.work('music')]);
  }

  private work(part: 'sounds' | 'music'): Promise<void> {
    return new Promise((resolve) => {
      const worker = new Worker(new URL('./synth.worker.ts', import.meta.url), { type: 'module' });
      const end = (): void => {
        worker.terminate();
        resolve();
      };
      worker.onmessage = (e: MessageEvent<SynthMessage>) => {
        const m = e.data;
        if (m.type === 'sound') {
          const list = this.raw.get(m.name) ?? [];
          list[m.variant] = m.data;
          this.raw.set(m.name, list);
        } else if (m.type === 'note') this.rawNotes.set(m.key, m.data);
        else if (m.type === 'pair') this.rawPairs.set(m.name, [m.left, m.right]);
        else end();
      };
      // Without sound the game is still playable, so a failure here never stops it.
      worker.onerror = end;
      worker.postMessage(part);
    });
  }

  /** Hands everything over to the browser and forgets the numbers. */
  load(c: BaseAudioContext): void {
    const buffer = (...sides: Data[]): AudioBuffer => {
      const b = c.createBuffer(sides.length, sides[0].length, RATE);
      sides.forEach((data, i) => {
        b.copyToChannel(data, i);
      });
      return b;
    };
    for (const [name, list] of this.raw)
      this.sounds.set(
        name,
        list.map((data) => buffer(data)),
      );
    for (const [key, data] of this.rawNotes) this.notes.set(key, buffer(data));
    for (const [name, sides] of this.rawPairs) this.pairs.set(name, buffer(...sides));
    this.raw.clear();
    this.rawNotes.clear();
    this.rawPairs.clear();
  }

  pair(name: PairName): AudioBuffer | undefined {
    return this.pairs.get(name);
  }
}
