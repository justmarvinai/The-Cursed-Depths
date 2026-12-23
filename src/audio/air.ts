import type { SoundName } from './sounds.ts';
import { BEDS, type Bed, type Surroundings } from './surroundings.ts';

/** Seconds between two sounds from far away. */
const PAUSE = [7, 17] as const;

/** The air of a place: endless backgrounds that fade into each other, and calls from far away. */
export class Air {
  private readonly c: BaseAudioContext;
  private readonly beds = new Map<Bed, GainNode>();
  private current: Surroundings | null = null;
  private nextCall = 0;
  private lastCall: SoundName | null = null;

  constructor(c: BaseAudioContext, out: AudioNode, buffer: (bed: Bed) => AudioBuffer | undefined) {
    this.c = c;
    for (const name of Object.keys(BEDS) as Bed[]) {
      const b = buffer(name);
      if (!b) continue;
      const source = c.createBufferSource();
      const gain = c.createGain();
      gain.gain.value = 0;
      source.buffer = b;
      source.loop = true;
      source.connect(gain).connect(out);
      source.start();
      this.beds.set(name, gain);
    }
  }

  /** Returns a sound from far away when it is time for one. */
  follow(now: Surroundings, quiet: boolean): SoundName | null {
    const t = this.c.currentTime;
    if (now !== this.current) {
      const first = this.current === null;
      this.current = now;
      for (const [name, gain] of this.beds) {
        gain.gain.cancelScheduledValues(t);
        gain.gain.setTargetAtTime(now.beds[name] ?? 0, t, first ? 0.6 : 1.4);
      }
      this.nextCall = t + 4;
    }
    if (t < this.nextCall || !now.calls.length) return null;
    this.nextCall = t + PAUSE[0] + Math.random() * (PAUSE[1] - PAUSE[0]);
    // In a fight nobody listens into the distance.
    if (quiet) return null;
    const others = now.calls.filter((c) => c !== this.lastCall);
    this.lastCall = others[Math.floor(Math.random() * others.length)] ?? now.calls[0];
    return this.lastCall;
  }
}
