export interface Volumes {
  master: number;
  music: number;
  effects: number;
  ambience: number;
  interface: number;
}

/** What presses on the whole sound at the moment. */
export interface Weather {
  paused: boolean;
  /** After a death everything sounds as if heard from under water. */
  dull: boolean;
  hidden: boolean;
}

/** Our own loudness of the groups against each other, before the player touches anything. */
const LOUD = { music: 1.05, effects: 1, ambience: 0.5, interface: 1 };

/**
 * All sound runs through here. Music, effects and surroundings go through one filter, which makes
 * them dull while the game is paused. The menus have their own way out and stay clear.
 */
export class Mixer {
  readonly music: GainNode;
  readonly effects: GainNode;
  readonly ambience: GainNode;
  readonly menus: GainNode;
  /** Ways into the two echoes. */
  readonly cave: GainNode;
  readonly hall: GainNode;
  private readonly c: BaseAudioContext;
  private readonly master: GainNode;
  private readonly world: GainNode;
  private readonly tone: BiquadFilterNode;
  private readonly duckAir: GainNode;
  private readonly duckMusic: GainNode;

  constructor(c: BaseAudioContext, echoes: { cave?: AudioBuffer; hall?: AudioBuffer }) {
    this.c = c;
    const gain = (): GainNode => c.createGain();
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -9;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.12;
    this.master = gain();
    this.master.gain.value = 0;
    this.master.connect(limiter).connect(c.destination);

    this.tone = c.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 20000;
    this.world = gain();
    this.tone.connect(this.world).connect(this.master);

    this.effects = gain();
    this.effects.connect(this.tone);
    this.ambience = gain();
    this.duckAir = gain();
    this.ambience.connect(this.duckAir).connect(this.tone);
    this.music = gain();
    this.duckMusic = gain();
    this.music.connect(this.duckMusic).connect(this.tone);
    this.menus = gain();
    this.menus.connect(this.master);

    this.cave = gain();
    this.hall = gain();
    this.echo(this.cave, echoes.cave, this.effects);
    this.echo(this.hall, echoes.hall, this.music);
  }

  private echo(from: AudioNode, shape: AudioBuffer | undefined, to: AudioNode): void {
    if (!shape) return;
    const reverb = this.c.createConvolver();
    reverb.normalize = false;
    reverb.buffer = shape;
    from.connect(reverb).connect(to);
  }

  /** Moves all controls to where they belong now. Loudness is squared, which feels even to the ear. */
  set(v: Volumes, { paused, dull, hidden }: Weather, time: number): void {
    this.move(this.master.gain, hidden ? 0 : v.master ** 2, hidden ? 0.05 : time);
    this.move(this.music.gain, v.music ** 2 * LOUD.music, time);
    this.move(this.effects.gain, v.effects ** 2 * LOUD.effects, time);
    this.move(this.ambience.gain, v.ambience ** 2 * LOUD.ambience, time);
    this.move(this.menus.gain, v.interface ** 2 * LOUD.interface, time);
    this.move(this.world.gain, paused ? 0.5 : 1, time);
    this.move(this.tone.frequency, paused ? 750 : dull ? 1100 : 20000, time);
  }

  move(p: AudioParam, value: number, time: number): void {
    const now = this.c.currentTime;
    p.cancelScheduledValues(now);
    p.setTargetAtTime(value, now, Math.max(0.001, time / 3));
  }

  /** Important sounds push the background down for a moment. Music gives way less than the wind. */
  push(amount: number, time: number): void {
    const now = this.c.currentTime;
    for (const [node, share] of [
      [this.duckAir, 1],
      [this.duckMusic, 0.5],
    ] as const) {
      node.gain.cancelScheduledValues(now);
      node.gain.setTargetAtTime(1 - amount * share, now, 0.015);
      node.gain.setTargetAtTime(1, now + time, 0.25);
    }
  }
}
