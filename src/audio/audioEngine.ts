import { clamp } from '../shared/math.ts';
import type { SimEvent } from '../sim/core/events.ts';
import type { World } from '../sim/world.ts';
import { RATE } from './dsp.ts';
import { type PlayOptions, react } from './reactions.ts';
import { SOUNDS, type SoundDef, type SoundName } from './sounds.ts';
import type { SynthMessage } from './synth.worker.ts';

const MAX_VOICES = 28;

/** Plays our own synthesised sounds: effects placed left and right, cave echo, ambience and ducking. */
export class AudioEngine {
  private context: AudioContext | null = null;
  private readonly raw = new Map<SoundName, Float32Array<ArrayBuffer>[]>();
  private readonly buffers = new Map<SoundName, AudioBuffer[]>();
  private readonly pairs = new Map<string, [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>]>();
  private readonly lastVariant = new Map<SoundName, number>();
  private readonly lastTime = new Map<SoundName, number>();
  private master!: GainNode;
  private effects!: GainNode;
  private echo!: GainNode;
  private ambience!: GainNode;
  private duck!: GainNode;
  private tone!: BiquadFilterNode;
  private volumes = { master: 0.8, effects: 1, ambience: 0.7 };
  private voices = 0;
  private listenerX = 0;
  private steps = 0;
  private mood: 'title' | 'fight' | 'death' = 'title';
  private paused = false;
  private hidden = false;

  /** Computes every sound in the background. The game can start before it is finished. */
  prepare(): Promise<void> {
    return new Promise((resolve) => {
      const worker = new Worker(new URL('./synth.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<SynthMessage>) => {
        const m = e.data;
        if (m.type === 'sound') {
          const list = this.raw.get(m.name) ?? [];
          list[m.variant] = m.data;
          this.raw.set(m.name, list);
        } else if (m.type === 'pair') this.pairs.set(m.name, [m.left, m.right]);
        else {
          worker.terminate();
          resolve();
        }
      };
      // Without sound the game is still playable, so a failure here never stops it.
      worker.onerror = () => {
        worker.terminate();
        resolve();
      };
    });
  }

  /** Browsers allow sound only after a click or key press. */
  unlock(): void {
    if (this.context) {
      void this.context.resume();
      return;
    }
    let context: AudioContext;
    try {
      context = new AudioContext({ latencyHint: 'interactive' });
    } catch {
      return;
    }
    this.context = context;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -9;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.12;
    this.master = context.createGain();
    this.tone = context.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 20000;
    this.effects = context.createGain();
    this.ambience = context.createGain();
    this.duck = context.createGain();
    this.echo = context.createGain();
    this.effects.connect(this.tone);
    this.ambience.connect(this.duck).connect(this.tone);
    this.tone.connect(this.master).connect(limiter).connect(context.destination);
    const cave = this.pairs.get('cave');
    if (cave) {
      const reverb = context.createConvolver();
      reverb.normalize = false;
      reverb.buffer = this.stereo(cave);
      this.echo.connect(reverb).connect(this.effects);
    }
    for (const [name, list] of this.raw)
      this.buffers.set(
        name,
        list.map((data) => {
          const b = context.createBuffer(1, data.length, RATE);
          b.copyToChannel(data, 0);
          return b;
        }),
      );
    this.raw.clear();
    const air = this.pairs.get('ambience');
    if (air) {
      const source = context.createBufferSource();
      source.buffer = this.stereo(air);
      source.loop = true;
      source.connect(this.ambience);
      source.start();
    }
    this.pairs.clear();
    this.master.gain.value = 0;
    this.level(0.6);
  }

  private stereo([left, right]: [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>]): AudioBuffer | null {
    const b = this.context?.createBuffer(2, left.length, RATE) ?? null;
    b?.copyToChannel(left, 0);
    b?.copyToChannel(right, 1);
    return b;
  }

  setVolumes(master: number, effects: number, ambience: number): void {
    this.volumes = { master, effects, ambience };
    this.level(0.05);
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.level(0.15);
  }

  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.level(0.05);
  }

  setMood(mood: 'title' | 'fight' | 'death'): void {
    this.mood = mood;
    this.level(0.5);
  }

  /** Moves all volume controls to where they belong now. Loudness is squared, which feels even to the ear. */
  private level(time: number): void {
    const c = this.context;
    if (!c) return;
    const set = (p: AudioParam, v: number): void => {
      p.cancelScheduledValues(c.currentTime);
      p.setTargetAtTime(v, c.currentTime, time / 3);
    };
    const { master, effects, ambience } = this.volumes;
    set(this.master.gain, this.hidden ? 0 : master ** 2 * (this.paused ? 0.45 : 1));
    set(this.effects.gain, effects ** 2);
    set(this.ambience.gain, ambience ** 2 * 0.55);
    set(this.tone.frequency, this.paused ? 700 : this.mood === 'death' ? 1100 : 20000);
  }

  play(name: SoundName, options: PlayOptions = {}): void {
    const c = this.context;
    const list = this.buffers.get(name);
    if (!c || !list || c.state !== 'running' || this.voices >= MAX_VOICES) return;
    // Two identical sounds in the same instant only get louder, not better.
    if (c.currentTime - (this.lastTime.get(name) ?? -1) < 0.025) return;
    this.lastTime.set(name, c.currentTime);
    const def: SoundDef = SOUNDS[name];
    let v = Math.floor(Math.random() * list.length);
    if (list.length > 1 && v === this.lastVariant.get(name)) v = (v + 1) % list.length;
    this.lastVariant.set(name, v);
    const source = c.createBufferSource();
    source.buffer = list[v];
    source.playbackRate.value = (options.pitch ?? 1) * (0.95 + Math.random() * 0.1);
    const gain = c.createGain();
    const distance = options.x === undefined ? 0 : options.x - this.listenerX;
    gain.gain.value = def.gain * (options.gain ?? 1) * (1 - Math.min(0.45, Math.abs(distance) * 0.035));
    const pan = c.createStereoPanner();
    pan.pan.value = clamp(distance / 11, -0.75, 0.75);
    source.connect(gain).connect(pan).connect(this.effects);
    const send = c.createGain();
    send.gain.value = def.echo;
    pan.connect(send).connect(this.echo);
    this.voices++;
    source.onended = () => {
      this.voices--;
      send.disconnect();
      pan.disconnect();
    };
    source.start(c.currentTime + (options.delay ?? 0));
  }

  /** Important sounds push the background down for a moment. */
  push(amount: number, time: number): void {
    const c = this.context;
    if (!c) return;
    const g = this.duck.gain;
    g.cancelScheduledValues(c.currentTime);
    g.setTargetAtTime(1 - amount, c.currentTime, 0.015);
    g.setTargetAtTime(1, c.currentTime + time, 0.25);
  }

  follow(world: World, footfalls: number): void {
    this.listenerX = world.player.x * 0.75;
    if (footfalls !== this.steps) {
      this.steps = footfalls;
      if (world.player.state !== 'dash') this.play('step', { x: world.player.x });
    }
  }

  handle(e: SimEvent, world: World): void {
    react(this, e, world);
  }
}
