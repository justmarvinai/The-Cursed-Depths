import * as THREE from 'three';
import { AudioEngine } from '../audio/audioEngine.ts';
import { DASH } from '../content/balance.ts';
import { POTION } from '../content/hazards.ts';
import { RAIL_HUB, ROOM_LIST, ROOMS, type RoomTemplate } from '../content/rooms.ts';
import { TEXT } from '../content/text/en.ts';
import { InputReader } from '../input/input.ts';
import { storage } from '../platform/storage.ts';
import { GameView } from '../render/gameView.ts';
import { ModelLibrary } from '../render/models/library.ts';
import { QUALITY, type QualityLevel } from '../render/quality.ts';
import { type BuiltRoom, disposeRoom } from '../render/scene/roomMesh.ts';
import { addRun } from '../save/records.ts';
import type { Settings } from '../save/settings.ts';
import { damp } from '../shared/math.ts';
import { idleInput } from '../sim/core/input.ts';
import { RoomField } from '../sim/room/field.ts';
import { STEP, World } from '../sim/world.ts';
import { Overlay } from '../ui/overlay.ts';
import { type Screen, useUi } from '../ui/store.ts';

const MAX_FRAME = 0.1;
const FADE_TIME = 0.28;
/** Behind the title: the hero stands before the sealed gate. Distances from the gate. */
const TITLE_VIEW = 2.45;
const TITLE_HERO = 4.65;
const TITLE_ZOOM = 1.42;
const FIGHT_ZOOM = 1.1;
/** Time to breathe between the last enemy and the next room. */
const LEAVE_AFTER = 2.3;

/** On the way to another room. The next one is built while the hero still stands in the old one. */
interface Trip {
  template: RoomTemplate;
  room: BuiltRoom | null;
  /** Seconds until the picture fades. */
  wait: number;
}

/** Ties everything together: loads, runs the clock, and moves between the screens. */
export class Game {
  world: World;
  view!: GameView;
  readonly audio = new AudioEngine();
  readonly input: InputReader;
  /** Set by the developer menu and by tests. */
  timeScale = 1;
  manual = false;
  /** Seconds between two pictures. Tests raise it where no graphics card is present. */
  drawEvery = 0;
  private lastDrawn = 0;
  private canvas: HTMLCanvasElement;
  private readonly library = new ModelLibrary();
  private readonly fields = new Map<string, RoomField>();
  /** The room on screen. */
  private room: RoomTemplate = RAIL_HUB;
  private trip: Trip | null = null;
  private readonly overlay: Overlay;
  private readonly control = idleInput();
  private readonly aim = new THREE.Vector3(0, 0, 3);
  private accumulator = 0;
  private last = 0;
  private slow = { left: 0, scale: 1 };
  private fadeTarget = 1;
  private deadTime = 0;
  private bannerId = 0;
  private fpsTime = 0;
  private fpsFrames = 0;
  private busy = false;
  private screenBefore: Screen = 'title';
  private showZoom = TITLE_ZOOM;

  constructor(canvas: HTMLCanvasElement, ui: HTMLElement) {
    this.canvas = canvas;
    const { settings } = useUi.getState();
    this.input = new InputReader(settings.keys, ui);
    this.input.onKey = (code) => this.key(code);
    this.input.onBlur = () => {
      if (!this.manual && useUi.getState().screen === 'playing') this.pause();
    };
    this.overlay = new Overlay(ui);
    this.world = this.freshWorld();
    document.addEventListener('visibilitychange', () => this.audio.setHidden(document.hidden));
    window.addEventListener('resize', () => this.view?.stage.resize());
    useUi.subscribe((now, before) => {
      if (now.settings !== before.settings) this.apply(now.settings, before.settings);
    });
  }

  // ---- Loading

  async load(): Promise<void> {
    const ui = useUi.getState();
    ui.set({ step: TEXT.loading.models, progress: 0.02 });
    const sounds = this.audio.prepare();
    await this.library.load((share) => ui.set({ progress: 0.02 + share * 0.33 }));
    await this.build(ui.settings.quality);
    ui.set({ step: TEXT.loading.sound, progress: 0.9 });
    // The collision maps of all rooms, so no room change has to wait for one.
    for (const room of ROOM_LIST) {
      this.field(room);
      await new Promise((done) => setTimeout(done, 0));
    }
    await sounds;
    ui.set({ step: TEXT.loading.ready, progress: 1, screen: 'title' });
    this.apply(ui.settings);
    this.showTitle();
    this.view.fade = 0;
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  private async build(quality: QualityLevel): Promise<void> {
    useUi.getState().set({ step: TEXT.loading.room, progress: 0.4 });
    // Let the browser show the text before the heavy work begins.
    await new Promise((done) => setTimeout(done, 30));
    const { canvas } = this;
    canvas.addEventListener('webglcontextlost', () => {
      // Our own cleanup also ends in a lost context. Only the canvas on screen matters.
      if (canvas === this.canvas && this.view && !this.busy) void this.recover();
    });
    const view = new GameView(canvas, this.library, QUALITY[quality]);
    await view.load(this.room, this.field(this.room), Math.min(1, QUALITY[quality].particles));
    this.view = view;
    view.reset();
  }

  /** A new quality level needs a new graphics context, so the canvas is replaced. */
  private async rebuild(quality: QualityLevel): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const { screen, set } = useUi.getState();
    if (screen !== 'loading') this.screenBefore = screen;
    set({ screen: 'loading', progress: 0.3 });
    // A room that was being built belongs to the old graphics context.
    const goal = this.trip?.template;
    this.trip = null;
    const canvas = document.createElement('canvas');
    canvas.id = this.canvas.id;
    this.view.dispose();
    this.canvas.replaceWith(canvas);
    this.canvas = canvas;
    await this.build(quality);
    this.apply(useUi.getState().settings);
    this.view.update(this.world, 1, 0, this.aim.x, this.aim.z);
    set({ screen: this.screenBefore });
    this.busy = false;
    if (goal) this.travel(goal, 0.3);
  }

  /** The driver restarted or the computer slept. Everything on the graphics card is gone, so build it again. */
  private async recover(): Promise<void> {
    if (useUi.getState().screen === 'playing') this.pause();
    for (let attempt = 1; ; attempt++) {
      await new Promise((done) => setTimeout(done, 400 * attempt));
      try {
        return await this.rebuild(useUi.getState().settings.quality);
      } catch (e) {
        this.busy = false;
        if (attempt === 4) return this.fail(e);
      }
    }
  }

  private apply(s: Settings, before?: Settings): void {
    this.input.keys = s.keys;
    this.overlay.numbersOn = s.damageNumbers;
    this.audio.setVolumes(s.master, s.effects, s.ambience);
    if (!this.view) return;
    this.view.camera.shakeScale = s.shake;
    this.view.flashScale = s.flash;
    if (before && before.quality !== s.quality) void this.rebuild(s.quality).catch((e) => this.fail(e));
  }

  // ---- Moving between screens

  private freshWorld(seed = Math.floor(Math.random() * 1e9)): World {
    const world = new World(seed, this.room, this.field(this.room));
    world.waves.route = ROOM_LIST.map((r) => r.id);
    world.waves.startAt(this.room.id);
    return world;
  }

  private field(room: RoomTemplate): RoomField {
    const known = this.fields.get(room.id);
    if (known) return known;
    const field = new RoomField(room);
    this.fields.set(room.id, field);
    return field;
  }

  /** Goes to another room right away (developer menu). */
  visit(id: string): void {
    const room = ROOMS.get(id);
    if (!room || this.trip) return;
    this.world.waves.startAt(id);
    this.world.waves.phase = 'travel';
    this.travel(room, 0);
  }

  private travel(template: RoomTemplate, wait: number): void {
    const trip: Trip = { template, room: null, wait };
    this.trip = trip;
    this.view.prepare(template, this.field(template)).then(
      (room) => {
        if (this.trip === trip) trip.room = room;
        else disposeRoom(room);
      },
      (e) => {
        // A lost graphics card is handled elsewhere: the picture is built again and the trip starts over.
        if (this.trip === trip && !this.view.stage.renderer.getContext().isContextLost()) this.fail(e);
      },
    );
  }

  private cancelTrip(): void {
    if (this.trip?.room) disposeRoom(this.trip.room);
    this.trip = null;
  }

  private stepTrip(dt: number): void {
    const { trip } = this;
    if (!trip) return;
    trip.wait -= dt;
    if (trip.wait > 0 || !trip.room) return;
    this.fadeTarget = 0;
    if (this.view.fade > 0.001) return;
    this.trip = null;
    this.room = trip.template;
    this.view.enter(trip.template, trip.room);
    this.world.enterRoom(trip.template, this.field(trip.template));
    this.world.drainEvents();
    this.overlay.clear();
    this.view.camera.snap(this.world.player.x, this.world.player.z);
    this.fadeTarget = 1;
    this.banner(TEXT.room[trip.template.id] ?? '', 'room');
  }

  private key(code: string): boolean {
    const { screen, set, settingsOpen, devOpen } = useUi.getState();
    if (__DEV_TOOLS__ && code === 'F1' && screen !== 'loading' && screen !== 'title') {
      set({ devOpen: !devOpen });
      return true;
    }
    if (screen === 'title' && !settingsOpen) {
      if (code.startsWith('F') && code.length <= 3) return false;
      this.start();
      return true;
    }
    if (screen === 'dead' && (code === 'KeyR' || code === 'Enter' || code === 'Space')) {
      if (this.deadTime > 0.9) this.start();
      return true;
    }
    if (code === this.input.keys.pause || code === 'Escape') {
      if (settingsOpen) set({ settingsOpen: false });
      else if (screen === 'playing') this.pause();
      else if (screen === 'paused') this.resume();
      else return false;
      return true;
    }
    return false;
  }

  /** Begins a new fight. From death to swinging again takes well under a second. */
  start(seed?: number): void {
    this.audio.unlock();
    const ui = useUi.getState();
    if (ui.screen === 'loading') return;
    const fromTitle = ui.screen === 'title';
    this.cancelTrip();
    this.world = this.freshWorld(seed);
    this.view.reset();
    this.overlay.clear();
    this.input.release();
    this.input.enabled = true;
    this.accumulator = 0;
    this.slow.left = 0;
    this.deadTime = 0;
    this.fadeTarget = 1;
    this.view.camera.focus = null;
    if (!fromTitle) {
      this.view.fade = 0;
      this.view.camera.snap(this.world.player.x, this.world.player.z);
    }
    this.audio.setMood('fight');
    ui.set({ screen: 'playing', summary: null, banner: null, settingsOpen: false });
    this.publish();
  }

  pause(): void {
    this.input.enabled = false;
    this.input.release();
    this.audio.setPaused(true);
    useUi.getState().set({ screen: 'paused' });
  }

  restart(): void {
    this.audio.setPaused(false);
    this.start();
  }

  resume(): void {
    this.input.enabled = true;
    this.audio.setPaused(false);
    useUi.getState().set({ screen: 'playing', settingsOpen: false });
  }

  toTitle(): void {
    this.cancelTrip();
    this.showTitle();
    this.overlay.clear();
    this.input.enabled = false;
    this.view.fade = 0;
    this.fadeTarget = 1;
    this.audio.setPaused(false);
    this.audio.setMood('title');
    useUi
      .getState()
      .set({ screen: 'title', settingsOpen: false, devOpen: false, summary: null, banner: null });
  }

  private showTitle(): void {
    this.world = this.freshWorld();
    const p = this.world.player;
    const gate = this.room.props.find((g) => g.kind === 'gate') ?? { x: 0, z: -6.75 };
    p.x = p.px = gate.x;
    p.z = p.pz = gate.z + TITLE_HERO;
    this.view.camera.focus = { x: gate.x, z: gate.z + TITLE_VIEW };
    this.view.reset();
  }

  fail(error: unknown): void {
    this.manual = true;
    const text = error instanceof Error ? `${error.message}\n${error.stack ?? ''}` : String(error);
    console.error(error);
    useUi.getState().set({ screen: 'error', error: `${text}\nseed ${this.world.seed}` });
  }

  // ---- The clock

  private readonly frame = (now: number): void => {
    requestAnimationFrame(this.frame);
    const dt = Math.min(MAX_FRAME, Math.max(0, (now - this.last) / 1000));
    this.countFrames((now - this.last) / 1000);
    this.last = now;
    if (this.manual || this.busy) return;
    try {
      this.tick(dt);
      if (now - this.lastDrawn < this.drawEvery * 1000) return;
      this.view.render(dt);
      this.lastDrawn = performance.now();
    } catch (e) {
      this.fail(e);
    }
  };

  private countFrames(dt: number): void {
    this.fpsTime += dt;
    this.fpsFrames++;
    if (this.fpsTime < 0.5) return;
    const { settings, devOpen, set } = useUi.getState();
    if (settings.showFps || devOpen) set({ fps: Math.round(this.fpsFrames / this.fpsTime) });
    this.fpsTime = this.fpsFrames = 0;
  }

  /** Moves everything forward by `dt` seconds, without drawing. */
  tick(dt: number): void {
    const { screen } = useUi.getState();
    const playing = screen === 'playing' || screen === 'dead';
    let time = dt * this.timeScale;
    if (this.slow.left > 0) {
      this.slow.left -= dt;
      time *= this.slow.scale;
    }
    this.view.aim(this.input.ndcX, this.input.ndcY, this.aim);
    if (playing) {
      this.accumulator += time;
      while (this.accumulator >= STEP) {
        this.accumulator -= STEP;
        this.input.read(this.control, this.aim.x, this.aim.z);
        this.world.step(this.control);
        this.react();
      }
    } else if (screen === 'title') time = dt;
    else time = 0;

    const { view } = this;
    this.showZoom += ((screen === 'title' ? TITLE_ZOOM : FIGHT_ZOOM) - this.showZoom) * damp(3.2, dt);
    view.camera.zoom = this.showZoom;
    const speed = dt / FADE_TIME;
    view.fade += Math.max(-speed, Math.min(speed, this.fadeTarget - view.fade));
    const calm = screen === 'title';
    view.update(
      this.world,
      this.accumulator / STEP,
      time,
      calm ? this.world.player.x : this.aim.x,
      calm ? this.world.player.z : this.aim.z,
    );
    if (playing) this.audio.follow(this.world, view.hero.animator.footfalls);
    this.overlay.visible = playing || screen === 'paused';
    this.overlay.update(this.world, view, time);
    if (screen === 'playing') {
      this.stepTrip(time);
      this.publish();
    }
    if (this.world.player.state === 'dead') this.afterDeath(dt);
  }

  /** Passes everything that just happened to picture, sound and interface. */
  private react(): void {
    for (const e of this.world.drainEvents()) {
      this.view.handle(e, this.world);
      this.audio.handle(e, this.world);
      this.overlay.handle(e, this.world);
      if (e.type === 'waveStart') this.banner(TEXT.wave(e.wave), 'wave');
      else if (e.type === 'waveCleared') {
        this.banner(TEXT.waveCleared, 'cleared');
        this.slow = { left: 0.42, scale: 0.3 };
      } else if (e.type === 'roomDone') {
        const next = ROOMS.get(e.next);
        this.banner(TEXT.roomCleared, 'cleared');
        if (next) this.travel(next, LEAVE_AFTER);
      } else if (e.type === 'noPotion') {
        const { set, emptyPotion } = useUi.getState();
        set({ emptyPotion: emptyPotion + 1 });
      } else if (e.type === 'dodge') this.slow = { left: 0.14, scale: 0.35 };
      else if (e.type === 'gameOver') {
        this.slow = { left: 0.9, scale: 0.28 };
        // Whoever falls in the last explosion stays here.
        this.cancelTrip();
        this.fadeTarget = 1;
      }
    }
  }

  private banner(text: string, kind: 'wave' | 'cleared' | 'room'): void {
    useUi.getState().set({ banner: { id: ++this.bannerId, text, kind } });
  }

  private afterDeath(dt: number): void {
    const before = this.deadTime;
    this.deadTime += dt;
    const at = 1.35;
    if (before >= at || this.deadTime < at) return;
    const { world } = this;
    const run = { wave: world.waves.wave, kills: world.kills, time: world.time };
    const { set, records } = useUi.getState();
    const result = world.cheats.used ? { records, best: false } : addRun(storage, run);
    this.fadeTarget = 0.42;
    this.audio.setMood('death');
    set({
      screen: 'dead',
      records: result.records,
      summary: { ...run, best: result.best && run.kills > 0 },
      banner: null,
    });
  }

  /** Hands the numbers to the interface, but only when one of them changed. */
  private publish(): void {
    const { world } = this;
    const p = world.player;
    const { hud, set } = useUi.getState();
    const next = {
      health: Math.max(0, Math.ceil(p.health)),
      maxHealth: p.maxHealth,
      dash: Math.round((1 - p.dashCooldown / DASH.cooldown) * 40) / 40,
      potions: p.potions,
      drinking: p.state === 'drink' ? Math.round((p.t / POTION.time) * 30) / 30 : -1,
      wave: world.waves.wave,
      kills: world.kills,
    };
    if (
      hud.health !== next.health ||
      hud.maxHealth !== next.maxHealth ||
      hud.dash !== next.dash ||
      hud.potions !== next.potions ||
      hud.drinking !== next.drinking ||
      hud.wave !== next.wave ||
      hud.kills !== next.kills
    )
      set({ hud: next });
  }
}
