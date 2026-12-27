import { clamp, smoothstep } from '../shared/math.ts';
import type { SimEvent } from '../sim/core/events.ts';
import type { World } from '../sim/world.ts';
import { Air } from './air.ts';
import type { HeroSound } from './heroVoice.ts';
import { Mixer, type Volumes, type Weather } from './mixer.ts';
import { Conductor, type Stage } from './music/conductor.ts';
import { Music } from './music/player.ts';
import type { TrackName } from './music/scores.ts';
import { type PlayOptions, react } from './reactions.ts';
import { Samples } from './samples.ts';
import { SOUNDS, type SoundDef, type SoundName } from './sounds.ts';
import { type Bed, surroundings } from './surroundings.ts';
import { Throat } from './throat.ts';

const MAX_VOICES = 28;
/** Metres. */
const HEARING = 21;
const FIRE_HEARD = 11;
const BOARDS_HEARD = 15;
const HEARD_EVERYWHERE: ReadonlySet<SimEvent['type']> = new Set(['gate', 'ambush']);
/** Under the open sky almost nothing comes back. */
const ECHO_OUTSIDE = 0.35;

/** Movements of the picture that make a sound. All of them count up. */
export interface Seen {
  footfalls: number;
  giant: { steps: number; strokes: number };
  /** Blows from behind the boards in the village. */
  knocks: number;
  /** Where the picture looks, when it does not look at the hero. */
  ear: { x: number; z: number } | null;
}

/** Plays our own synthesised sounds: effects placed left and right, echo, surroundings and music. */
export class AudioEngine {
  private context: AudioContext | null = null;
  private readonly samples = new Samples();
  private ready = false;
  private broken = false;
  private mixer: Mixer | null = null;
  private music: Music | null = null;
  private air: Air | null = null;
  private readonly conductor = new Conductor();
  private readonly throat = new Throat();
  private readonly lastVariant = new Map<SoundName, number>();
  private readonly lastTime = new Map<SoundName, number>();
  private volumes: Volumes = { master: 0.8, music: 0.7, effects: 1, ambience: 0.7, interface: 0.8 };
  private readonly weather: Weather = { paused: false, dull: false, hidden: false };
  /** The ears of the hero are below the surface. */
  private under = false;
  private voices = 0;
  private listenerX = 0;
  private ear: Seen['ear'] = null;
  /** How loud the event is that is being played, by its distance. */
  private nearness = 1;
  private nextCrackle = 0;
  private readonly heard = { footfalls: 0, steps: 0, strokes: 0, knocks: 0 };
  private stage: Stage = 'title';

  /** Computes every sound in the background. Whoever goes on in a deeper layer needs all of them at once. */
  async prepare(all: boolean): Promise<void> {
    await this.samples.make(all);
    this.ready = true;
    this.build();
  }

  /** Browsers allow sound only after a click or key press. */
  unlock(): void {
    if (!this.context)
      try {
        this.context = new AudioContext({ latencyHint: 'interactive' });
      } catch {
        return;
      }
    if (!this.weather.hidden) void this.context.resume();
    this.build();
  }

  /** Needs both: the first click of the player and the finished sounds. */
  private build(): void {
    const { context: c, samples } = this;
    if (!c || !this.ready || this.mixer || this.broken) return;
    try {
      samples.load(c);
      const mixer = new Mixer(c, { cave: samples.pair('echoCave'), hall: samples.pair('echoHall') });
      this.music = new Music(c, mixer.music, mixer.hall, samples.notes);
      const air = new Air(c, mixer.ambience, (bed) => samples.pair(bed));
      samples.onLate = (name) => !name.startsWith('echo') && air.add(name as Bed);
      this.air = air;
      this.mixer = mixer;
    } catch (e) {
      // A click that starts the game also starts the sound. A silent game is better than none.
      this.broken = true;
      console.error('No sound:', e);
    }
    this.level(1);
  }

  setVolumes(volumes: Volumes): void {
    this.volumes = volumes;
    this.level(0.05);
  }

  setPaused(paused: boolean): void {
    this.weather.paused = paused;
    this.level(0.15);
  }

  /** Nothing is heard and nothing runs on while the player looks at another tab. */
  setHidden(hidden: boolean): void {
    this.weather.hidden = hidden;
    this.level(0.1);
    if (!hidden) void this.context?.resume();
    else setTimeout(() => this.weather.hidden && void this.context?.suspend(), 250);
  }

  setStage(stage: Stage): void {
    this.stage = stage;
    this.muffle(0.5);
  }

  /** After a death, and below the surface, everything sounds far away. */
  private muffle(time: number): void {
    this.weather.dull = this.stage === 'death' || this.under;
    this.level(time);
  }

  /** Sounds that are still being computed. */
  get missing(): number {
    return (Object.keys(SOUNDS) as SoundName[]).filter(
      (name) => this.samples.sounds.get(name)?.filter(Boolean).length !== SOUNDS[name].variants,
    ).length;
  }

  /** The piece of music that plays now. */
  get playing(): TrackName | null {
    return this.music?.track ?? null;
  }

  private level(time: number): void {
    this.mixer?.set(this.volumes, this.weather, time);
  }

  /** Music and surroundings. Runs in every screen, also while the game stands still. */
  update(world: World, dt: number): void {
    const { mixer, stage } = this;
    if (!mixer) return;
    this.music?.follow(this.conductor.cue(stage, world, dt));
    if (world.player.dives !== this.under) {
      this.under = world.player.dives;
      this.muffle(0.25);
    }
    const outside = stage !== 'title' && world.prologue !== null;
    mixer.cave.gain.value = outside ? ECHO_OUTSIDE : 1;
    const village = world.prologue?.morning ? 'morning' : 'ashfold';
    const place = stage === 'title' ? 'title' : outside ? village : (world.realm?.place.id ?? '');
    const call = this.air?.follow(
      surroundings(place),
      world.fighting || world.works.tense || this.weather.paused,
    );
    if (call && stage !== 'death')
      this.play(call, {
        x: this.listenerX + (Math.random() - 0.5) * 18,
        gain: 0.7 + Math.random() * 0.6,
      });
  }

  /** The hero makes a sound. */
  private readonly voice = (name: HeroSound, options: PlayOptions = {}): void => this.play(name, options);

  play(name: SoundName, options: PlayOptions = {}): void {
    const { context: c, mixer } = this;
    const list = this.samples.sounds.get(name);
    if (!c || !mixer || !list || c.state !== 'running' || this.voices >= MAX_VOICES) return;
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
    gain.gain.value =
      def.gain * this.nearness * (options.gain ?? 1) * (1 - Math.min(0.45, Math.abs(distance) * 0.035));
    const pan = c.createStereoPanner();
    pan.pan.value = clamp(distance / 11, -0.75, 0.75);
    source.connect(gain).connect(pan);
    let send: GainNode | null = null;
    if (options.menu) pan.connect(mixer.menus);
    else {
      send = c.createGain();
      send.gain.value = def.echo;
      pan.connect(mixer.effects);
      pan.connect(send).connect(mixer.cave);
    }
    this.voices++;
    source.onended = () => {
      this.voices--;
      send?.disconnect();
      pan.disconnect();
    };
    source.start(c.currentTime + (options.delay ?? 0));
  }

  /** Important sounds push the background down for a moment. */
  push(amount: number, time: number): void {
    this.mixer?.push(amount, time);
  }

  follow(world: World, seen: Seen): void {
    this.ear = seen.ear;
    // Practice rooms do not scroll all the way, so the ears stay a little behind.
    this.listenerX = seen.ear?.x ?? world.player.x * (world.realm || world.prologue ? 1 : 0.75);
    this.fires(world);
    const { heard } = this;
    if (seen.footfalls !== heard.footfalls && world.player.state !== 'dash')
      this.play('step', { x: world.player.x });
    this.giant(world, seen.giant);
    if (seen.knocks !== heard.knocks && world.prologue) {
      const { x, z } = world.prologue.data.boards;
      const gain = 1 - smoothstep(3, BOARDS_HEARD, this.far(world, x, z));
      if (gain > 0) this.play('behindBoards', { x, gain });
    }
    heard.footfalls = seen.footfalls;
    heard.knocks = seen.knocks;
  }

  private far({ player }: World, x: number, z: number): number {
    const ear = this.ear ?? player;
    return Math.hypot(x - ear.x, z - ear.z);
  }

  /** Things far away are quiet, and beyond hearing they are not played at all. */
  handle(e: SimEvent, world: World): void {
    if ('x' in e && 'z' in e && !HEARD_EVERYWHERE.has(e.type)) {
      const d = this.far(world, e.x, e.z);
      if (d > HEARING) return;
      this.nearness = 1 - smoothstep(HEARING * 0.35, HEARING, d) * 0.92;
    }
    react(this, e, world);
    this.throat.handle(e, world, this.voice);
    this.nearness = 1;
  }

  /** The heavy steps of a boss, and his hammer while he still works. */
  private giant(world: World, seen: Seen['giant']): void {
    const body = world.realm?.bosses.find((b) => b.body)?.body;
    const { heard } = this;
    if (body && body.state !== 'dead') {
      const gain = 1 - smoothstep(4, 30, this.far(world, body.x, body.z));
      if (seen.steps !== heard.steps && gain > 0) this.play('bossStep', { x: body.x, gain });
      if (seen.strokes !== heard.strokes && gain > 0)
        this.play(body.def.kind === 'gravedigger' ? 'spadeDigs' : 'bossWork', { x: body.x, gain });
    }
    heard.steps = seen.steps;
    heard.strokes = seen.strokes;
  }

  /** Burning camps nearby, and the fire in the village. */
  private fires(world: World): void {
    const c = this.context;
    if (!c || c.currentTime < this.nextCrackle) return;
    this.nextCrackle = c.currentTime + 0.12 + Math.random() * 0.35;
    const crackle = (x: number, z: number): void => {
      const d = this.far(world, x, z);
      if (d < FIRE_HEARD) this.play('crackle', { x, gain: (1 - d / FIRE_HEARD) * 1.4 });
    };
    for (const { spot, done } of world.realm?.camps ?? []) if (done) crackle(spot.x, spot.z);
    if (world.prologue) crackle(...world.prologue.data.fire);
  }
}
