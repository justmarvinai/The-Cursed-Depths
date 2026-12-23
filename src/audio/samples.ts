import { RATE } from './dsp.ts';
import type { SoundName } from './sounds.ts';
import type { PairName, SynthMessage, SynthPart } from './synth.worker.ts';

type Data = Float32Array<ArrayBuffer>;

/**
 * The shape of an echo must have exactly the rate of the sound card, or the browser refuses it.
 * All other sounds are converted by the browser while they play.
 */
function echo(c: BaseAudioContext, sides: readonly Data[]): AudioBuffer {
  const step = RATE / c.sampleRate;
  const length = Math.max(1, Math.floor(sides[0].length / step));
  const b = c.createBuffer(sides.length, length, c.sampleRate);
  sides.forEach((from, side) => {
    const to = b.getChannelData(side);
    for (let i = 0; i < length; i++) {
      const at = i * step;
      const k = Math.floor(at);
      const a = from[k] ?? 0;
      // More numbers in a second would make the echo louder, so each one counts less.
      to[i] = (a + ((from[k + 1] ?? 0) - a) * (at - k)) * step;
    }
  });
  return b;
}

/** Everything our workers have made, first as numbers and then as sounds for the browser. */
export class Samples {
  readonly sounds = new Map<SoundName, AudioBuffer[]>();
  readonly notes = new Map<string, AudioBuffer>();
  private readonly raw = new Map<SoundName, Data[]>();
  private readonly rawNotes = new Map<string, Data>();
  private readonly rawPairs = new Map<PairName, [Data, Data]>();
  private readonly pairs = new Map<PairName, AudioBuffer>();

  /** Set once the browser plays: what arrives later is handed over at once. */
  private context: BaseAudioContext | null = null;
  /** Called for every background that arrives after the start. */
  onLate: (name: PairName) => void = () => {};

  /**
   * Computes every sound in the background, on three threads side by side. Resolves when a new game has all it
   * needs, or with everything if the player goes on in a deeper layer.
   */
  async make(all: boolean): Promise<void> {
    await Promise.all((['sounds', 'moreSounds', 'music'] as const).map((part) => this.work(part, all)));
  }

  private work(part: SynthPart, all: boolean): Promise<void> {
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
        else if (m.type === 'done') end();
        else if (!all) resolve();
        if (this.context) this.load(this.context);
      };
      // Without sound the game is still playable, so a failure here never stops it.
      worker.onerror = end;
      worker.postMessage(part);
    });
  }

  /** Hands everything over to the browser and forgets the numbers. */
  load(c: BaseAudioContext): void {
    const late = this.context !== null;
    this.context = c;
    const buffer = (...sides: Data[]): AudioBuffer => {
      const b = c.createBuffer(sides.length, sides[0].length, RATE);
      sides.forEach((data, i) => {
        b.copyToChannel(data, i);
      });
      return b;
    };
    for (const [name, list] of this.raw) {
      const known = this.sounds.get(name) ?? [];
      // Variants may arrive one after the other.
      list.forEach((data, variant) => {
        known[variant] = buffer(data);
      });
      this.sounds.set(name, known);
    }
    for (const [key, data] of this.rawNotes) this.notes.set(key, buffer(data));
    for (const [name, sides] of this.rawPairs)
      this.pairs.set(name, name.startsWith('echo') ? echo(c, sides) : buffer(...sides));
    if (late) for (const name of this.rawPairs.keys()) this.onLate(name);
    this.raw.clear();
    this.rawNotes.clear();
    this.rawPairs.clear();
  }

  pair(name: PairName): AudioBuffer | undefined {
    return this.pairs.get(name);
  }
}
