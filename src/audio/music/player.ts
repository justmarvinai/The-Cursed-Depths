import { clamp } from '../../shared/math.ts';
import { instrument } from './instruments.ts';
import { noteKey } from './notes.ts';
import { TRACKS, type TrackName } from './scores.ts';
import type { Layer, Note, Track } from './writing.ts';

export type Levels = Readonly<Partial<Record<Layer, number>>>;

/** What should be heard now. */
export interface Cue {
  track: TrackName | null;
  levels: Levels;
  /** Seconds until the track before it is gone. */
  fade: number;
}

/** Seconds of music that are prepared ahead. More than the longest pause between two pictures. */
const AHEAD = 0.45;

interface Bus {
  dry: GainNode;
  wet: GainNode;
  level: number;
}

/** One track while it is heard. */
class Playing {
  readonly name: TrackName;
  private readonly out: GainNode;
  /** What goes into the echo of the hall. It fades together with the rest. */
  private readonly echoOut: GainNode;
  private readonly track: Track;
  private readonly c: BaseAudioContext;
  private readonly buffers: ReadonlyMap<string, AudioBuffer>;
  private readonly buses = new Map<Layer, Bus>();
  private readonly sources = new Set<AudioBufferSourceNode>();
  private readonly start: number;
  /** Beats from the start that have been prepared. */
  private done = 0;
  private count = 0;

  constructor(
    c: BaseAudioContext,
    buffers: ReadonlyMap<string, AudioBuffer>,
    name: TrackName,
    out: AudioNode,
    hall: AudioNode,
    levels: Levels,
  ) {
    this.c = c;
    this.buffers = buffers;
    this.name = name;
    this.track = TRACKS[name];
    this.start = c.currentTime + 0.12;
    this.out = c.createGain();
    this.out.gain.value = this.track.gain;
    this.out.connect(out);
    this.echoOut = c.createGain();
    this.echoOut.gain.value = this.track.gain;
    this.echoOut.connect(hall);
    for (const layer of Object.keys(this.track.layers) as Layer[]) {
      const level = levels[layer] ?? 0;
      const bus: Bus = { dry: c.createGain(), wet: c.createGain(), level };
      bus.dry.gain.value = bus.wet.gain.value = level;
      bus.dry.connect(this.out);
      bus.wet.connect(this.echoOut);
      this.buses.set(layer, bus);
    }
  }

  private get beatLength(): number {
    return 60 / this.track.tempo;
  }

  private get beat(): number {
    return (this.c.currentTime - this.start) / this.beatLength;
  }

  /** Louder on the next beat, quieter from the next bar on. */
  balance(levels: Levels): void {
    for (const [layer, bus] of this.buses) {
      const level = levels[layer] ?? 0;
      if (level === bus.level) continue;
      const up = level > bus.level;
      const grid = up ? 1 : 4;
      const when = this.start + Math.max(0, Math.ceil(this.beat / grid) * grid) * this.beatLength;
      const silent = bus.level === 0;
      bus.level = level;
      for (const g of [bus.dry.gain, bus.wet.gain]) {
        g.cancelScheduledValues(this.c.currentTime);
        g.setTargetAtTime(level, when, up ? 0.35 : 1.1);
      }
      if (silent) this.wake(layer, when);
    }
  }

  /** A silent layer has not played anything. Whatever is held at the moment starts in the middle. */
  private wake(layer: Layer, when: number): void {
    const now = this.done;
    const bar = Math.floor(now / 4);
    for (let b = Math.max(0, bar - 8); b <= bar; b++)
      for (const n of this.notes(layer, b)) {
        const from = b * 4 + n.at;
        const left = from + n.length - now;
        if (instrument(n.play).held && from < now && left > 1)
          this.sound(layer, { ...n, length: left }, Math.max(when, this.c.currentTime));
      }
  }

  private notes(layer: Layer, bar: number): Note[] {
    const { bars, layers } = this.track;
    return layers[layer]?.(bar % bars, Math.floor(bar / bars)) ?? [];
  }

  /** Prepares the next beats. */
  update(): void {
    // After a long pause, for example in another window, the music goes on with the next beat.
    if (this.beat > this.done + 2) this.done = Math.ceil(this.beat);
    while (this.start + this.done * this.beatLength < this.c.currentTime + AHEAD) {
      const beat = this.done++;
      const bar = Math.floor(beat / 4);
      const first = beat % 4;
      for (const [layer, bus] of this.buses) {
        if (bus.level === 0) continue;
        for (const n of this.notes(layer, bar))
          if (n.at >= first && n.at < first + 1)
            this.sound(layer, n, this.start + (bar * 4 + n.at) * this.beatLength);
      }
    }
  }

  private sound(layer: Layer, n: Note, when: number): void {
    const bus = this.buses.get(layer);
    const def = instrument(n.play);
    const near = def.notes.reduce((a, b) => (Math.abs(b - n.pitch) < Math.abs(a - n.pitch) ? b : a));
    const buffer = this.buffers.get(noteKey(n.play, near, this.count++ % def.variants));
    if (!bus || !buffer) return;
    const { c } = this;
    const source = c.createBufferSource();
    source.buffer = buffer;
    // Drums have no pitch of their own: they play as they are.
    source.playbackRate.value = def.notes.length > 1 ? 2 ** ((n.pitch - near) / 12) : 1;
    const g = c.createGain();
    const pan = c.createStereoPanner();
    pan.pan.value = clamp(n.pan, -1, 1);
    const loud = def.gain * n.gain;
    let end = when;
    if (def.held) {
      const [rise, fall] = [def.rise ?? 0.5, def.fall ?? 1];
      const length = n.length * this.beatLength;
      end = when + length;
      g.gain.setValueAtTime(0, when);
      g.gain.setTargetAtTime(loud, when, rise / 2.5);
      g.gain.setTargetAtTime(0, Math.max(when + rise * 0.5, end - fall * 0.35), fall / 2.5);
      source.loop = true;
      source.start(when, (this.count * 0.37) % buffer.duration);
      source.stop(end + fall * 2.2);
    } else {
      // Nobody plays like a machine.
      const late = ((this.count * 7) % 5) * 0.0018;
      g.gain.value = loud * (0.94 + ((this.count * 3) % 7) * 0.02);
      source.start(when + late);
    }
    const send = c.createGain();
    send.gain.value = def.echo;
    source.connect(g).connect(pan);
    pan.connect(bus.dry);
    pan.connect(send).connect(bus.wet);
    this.sources.add(source);
    source.onended = () => {
      this.sources.delete(source);
      pan.disconnect();
      send.disconnect();
    };
  }

  /** Fades out and takes everything along. */
  leave(fade: number): void {
    const now = this.c.currentTime;
    for (const g of [this.out.gain, this.echoOut.gain]) g.setTargetAtTime(0, now, fade / 3);
    for (const s of this.sources) s.stop(now + fade * 1.6);
    setTimeout(
      () => {
        this.out.disconnect();
        this.echoOut.disconnect();
      },
      (fade * 1.6 + 5) * 1000,
    );
  }
}

/** Plays our own scores with our own instruments. */
export class Music {
  private readonly c: BaseAudioContext;
  private readonly out: AudioNode;
  private readonly hall: AudioNode;
  private readonly buffers: ReadonlyMap<string, AudioBuffer>;
  private now: Playing | null = null;

  constructor(c: BaseAudioContext, out: AudioNode, hall: AudioNode, notes: ReadonlyMap<string, AudioBuffer>) {
    this.c = c;
    this.out = out;
    this.hall = hall;
    this.buffers = notes;
  }

  get track(): TrackName | null {
    return this.now?.name ?? null;
  }

  follow({ track, levels, fade }: Cue): void {
    if (this.track !== track) {
      this.now?.leave(fade);
      this.now = track && new Playing(this.c, this.buffers, track, this.out, this.hall, levels);
    }
    this.now?.balance(levels);
    this.now?.update();
  }
}
