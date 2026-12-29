import * as THREE from 'three';
import { AudioEngine } from '../audio/audioEngine.ts';
import { CLASSES, type HeroClass } from '../content/classes.ts';
import { noWears } from '../content/cosmetics.ts';
import { firstGear, PIECES } from '../content/gear.ts';
import { POTION } from '../content/hazards.ts';
import type { GameMap } from '../content/map.ts';
import { LAYERS } from '../content/realm.ts';
import { RAIL_HUB, ROOM_LIST, ROOMS } from '../content/rooms.ts';
import { TEXT } from '../content/text/en.ts';
import { ENDING_TEXT, VILLAGE_TEXT } from '../content/text/village.ts';
import { FINALE } from '../content/village/finale.ts';
import { finish } from '../content/world/compose.ts';
import { InputReader } from '../input/input.ts';
import { storage } from '../platform/storage.ts';
import type { Attire } from '../render/characters/outfit.ts';
import { GameView } from '../render/gameView.ts';
import { LOOKS, ModelLibrary, TREASURES } from '../render/models/library.ts';
import { QUALITY, type QualityLevel } from '../render/quality.ts';
import type { WorldMesh } from '../render/scene/worldMesh.ts';
import { TILT } from '../render/stage.ts';
import { addRun, type Records } from '../save/records.ts';
import type { Settings } from '../save/settings.ts';
import { damp } from '../shared/math.ts';
import { idleInput } from '../sim/core/input.ts';
import type { Enemy } from '../sim/entities/enemy.ts';
import { become } from '../sim/items/actions.ts';
import {
  type Depth,
  deepest,
  depthOfCamp,
  digging,
  homeOf,
  type Level,
  levelsOf,
  openPlace,
  PLANS,
} from '../sim/realm/layers.ts';
import { type Arrival, lostGold, settled } from '../sim/realm/realm.ts';
import { newRun, type RunState } from '../sim/realm/state.ts';
import { RoomField } from '../sim/room/field.ts';
import { burning } from '../sim/room/gloom.ts';
import { openAshfold } from '../sim/village/ashfold.ts';
import { STEP, World } from '../sim/world.ts';
import { errandLine, taleSpeech } from '../ui/errandText.ts';
import { MapPainter } from '../ui/mapPainter.ts';
import { Overlay } from '../ui/overlay.ts';
import {
  announce,
  type Hud,
  hint,
  narrate,
  type Saved,
  type Screen,
  type Summary,
  useUi,
} from '../ui/store.ts';
import { Finale } from './finale.ts';
import { Ledger } from './ledger.ts';
import { Lessons } from './lessons.ts';
import { siegeLine } from './machines.ts';
import { menuSounds } from './menuSounds.ts';
import { Opening } from './opening.ts';
import { Remarks } from './remarks.ts';
import { Saver } from './saver.ts';
import { campName, fame, levelName, speech, tell } from './story.ts';
import { SOMEBODY, type Who } from './who.ts';

const MAX_FRAME = 0.1;
const FADE_TIME = 0.28;
/** Behind the title: the hero stands before a door that leads further down. Distances from the door. */
const TITLE_VIEW = 3.15;
const TITLE_HERO = 4.65;
const ZOOM: Partial<Record<Screen, number>> = {
  title: 1.42,
  camp: 1.4,
  trader: 1.6,
  found: 1.7,
  ending: 1.3,
};
const FIGHT_ZOOM = 1.1;
/** The open world shows a little more of the surroundings. */
const WORLD_ZOOM = 1.02;
/** Time to breathe between the last enemy and the next practice room. */
const LEAVE_AFTER = 2.3;
/** Share of a pause that is over, in steps that are worth a new picture. */
const ready = (left: number, whole: number): number => Math.round((1 - left / whole) * 40) / 40;
/** Metres from the fire to the middle of the picture while resting. */
const CAMP_VIEW = 3.1;
const TRADE_VIEW = 3.2;
/** Seconds of darkness on the way from fire to fire, enough for a name. */
const GLANCE = 0.9;
/** The next level is dug as soon as the hero is this close to its door, one step in so many pictures. */
const AHEAD = { near: 38, pace: 5 } as const;
/** Part of the full speed at which the hero walks through a door. */
const STROLL = 0.85;
/** So many levels stay in memory. Going back to one of them needs no digging. */
const KEPT = 4;
const nameOf = ({ seed, layer, level, scene }: Where): string =>
  scene ? `scene/${layer}/${level}` : `${seed}/${layer}/${level}`;
/** The level behind the title before anybody has begun a game. */
const FIRST_SIGHT: Where = { seed: 7, layer: 1, level: 1 };

/** One level of one game. `scene` is a handmade place without its surroundings. */
interface Where extends Depth {
  seed: number;
  scene?: boolean;
  /** Hidden rooms that were found in this game. */
  hollows?: readonly string[];
}

interface Point {
  x: number;
  z: number;
}
/** Screens on which the rules stand still but fires keep burning. */
const CALM: ReadonlySet<Screen> = new Set(['title', 'passage', 'camp', 'trader', 'forge', 'found', 'ending']);
/** Menus that hide everything the game has just said. */
const COVERS: ReadonlySet<Screen> = new Set(['map', 'quests', 'hero', 'camp', 'trader', 'forge', 'found']);
/** Here nobody plays, so the playing time stands still. */
const AWAY: ReadonlySet<Screen> = new Set(['loading', 'title', 'paused', 'error']);
/** What happens in a menu stays there: these effects would only burst out after it was closed. */
const INDOORS: ReadonlySet<string> = new Set(['equip', 'attribute', 'broken']);

/** Where a new game begins. Tests start right inside the mine. */
export type Beginning = 'opening' | 'village' | 'mine';

interface PracticeOptions {
  seed?: number;
  hero?: HeroClass;
}

/** The way to somewhere else: the picture fades, everything is swapped in the dark, the picture returns. */
interface Passage {
  /** Seconds until the picture fades. */
  wait: number;
  /** Seconds that the screen stays dark at least, so there is time to read. */
  least: number;
  ready: boolean;
  go: () => void;
  /** Starts the same way once more, for a new graphics card context. */
  again: () => void;
}

/** Ties everything together: loads, runs the clock, and moves between the screens. */
export class Game {
  world!: World;
  view!: GameView;
  readonly audio = new AudioEngine();
  readonly input: InputReader;
  /** Set by the developer menu and by tests. */
  timeScale = 1;
  manual = false;
  /** Seconds between two pictures. Tests raise it where no graphics card is present. */
  drawEvery = 0;
  /** The level on screen. */
  mine!: Level;
  painter!: MapPainter;
  /** The levels that were needed last. */
  private readonly dug = new Map<string, { level: Level; painter: MapPainter }>();
  private lastDrawn = 0;
  private canvas: HTMLCanvasElement;
  /** Where the equipment screen shows the hero, while it is open. */
  niche: HTMLCanvasElement | null = null;
  /** Runa has just given her old pickaxe away. */
  lent = false;
  /** Who stands in the niche of the creator. */
  private preview: (Attire & { version: number }) | null = null;
  /** Counts down, because the version of real equipment counts up. -1 stands for nobody. */
  private tries = -1;
  /** A saved game on its way in, before there is a world for it. */
  private coming: RunState | null = null;
  /** The weapon of the last practice. */
  private trained: HeroClass = 'knight';
  /** The screen below the equipment. */
  private below: Screen = 'playing';
  private readonly library = new ModelLibrary();
  private readonly icons = new Map<string, string>();
  private readonly fields = new Map<string, RoomField>();
  private passage: Passage | null = null;
  /** The hero walks on by themselves while the picture fades. */
  private onFoot = false;
  /** The next level: first it is dug, then its first cave is built. Nobody has seen it yet. */
  private digsAhead: { key: string; work: Generator<void, Level> } | null = null;
  private ahead: { level: Level; mesh: Promise<WorldMesh> } | null = null;
  private sinceDug = 0;
  /** The level whose models were asked for last. */
  private asked = '';
  /** The level on screen, on the graphics card. */
  private mineMesh: WorldMesh | null = null;
  /** The level that was left. */
  private leaving: WorldMesh | null = null;
  private readonly saver = new Saver(storage);
  private readonly ledger = new Ledger(storage);
  private readonly lessons = new Lessons(storage);
  private readonly remarks = new Remarks(storage);
  /** The scene that is shown instead of the game: the beginning or the end of the story. */
  private opening: Opening | Finale | null = null;
  /** The game whose story has just come to its end. */
  private ended: { run: RunState; summary: Summary } | null = null;
  /** The village, built when it is needed for the first time. */
  private village: { map: GameMap; field: RoomField } | null = null;
  /** The game that begins as soon as the hero has entered the mine. */
  private pending: RunState | null = null;
  private readonly overlay: Overlay;
  private readonly control = idleInput();
  private readonly aim = new THREE.Vector3(0, 0, 3);
  private accumulator = 0;
  private last = 0;
  private slow = { left: 0, scale: 1 };
  private fadeTarget = 1;
  private deadTime = 0;
  /** Something that waits for its turn. */
  private later: { time: number; go: () => void } | null = null;
  private fpsTime = 0;
  private fpsFrames = 0;
  private busy = false;
  private screenBefore: Screen = 'title';
  private showZoom = 1;

  constructor(canvas: HTMLCanvasElement, ui: HTMLElement) {
    this.canvas = canvas;
    const { settings } = useUi.getState();
    this.input = new InputReader(settings.keys, ui);
    this.input.onKey = (code) => this.key(code);
    this.input.onBlur = () => {
      if (!this.manual && useUi.getState().screen === 'playing') this.pause();
    };
    this.overlay = new Overlay(ui);
    document.addEventListener('visibilitychange', () => {
      this.audio.setHidden(document.hidden);
      if (document.hidden) this.save();
    });
    window.addEventListener('pagehide', () => this.save());
    window.addEventListener('resize', () => this.view?.stage.resize());
    // The first click or key anywhere wakes the sound, so the title has its music.
    for (const type of ['pointerdown', 'keydown'] as const)
      window.addEventListener(type, () => this.audio.unlock(), { capture: true });
    menuSounds(ui, this.audio);
    useUi.subscribe((now, before) => {
      if (now.settings !== before.settings) this.apply(now.settings, before.settings);
      if (now.screen !== before.screen && COVERS.has(now.screen) && now.talk) this.silence();
    });
  }

  /** Words that a menu covers have been read. Nobody wants to see them again after it was closed. */
  private silence(): void {
    const errands = this.world?.realm?.errands;
    if (errands && !errands.interrupt(this.world)) useUi.getState().set({ talk: null });
  }

  get travelling(): boolean {
    return this.passage !== null;
  }

  // ---- Loading

  async load(): Promise<void> {
    const ui = useUi.getState();
    const breathe = (): Promise<void> => new Promise((done) => setTimeout(done, 0));
    ui.set({ step: TEXT.loading.models, progress: 0.02 });
    const saved = this.saver.load();
    const layer = saved?.layer ?? 1;
    const sounds = this.audio.prepare(layer > 1);
    await this.library.need(1, (share) => ui.set({ progress: 0.02 + share * 0.33 }));
    // Whoever has been further down may carry things from there.
    if (saved) await Promise.all([this.library.need(TREASURES), this.library.need(LOOKS)]);
    const known = saved ? deepest(saved).layer : 1;
    for (let next = 2; next <= known; next++) await this.library.need(PLANS[next - 1].look);
    ui.set({ step: TEXT.loading.map, progress: 0.38 });
    await breathe();
    // Behind the title lies the level where the last game stopped.
    this.choose(saved?.entered ? saved : FIRST_SIGHT);
    await breathe();
    // The collision maps of all practice rooms, so no room change has to wait for one.
    for (const room of ROOM_LIST) {
      this.field(room);
      await breathe();
    }
    this.world = this.titleWorld();
    await this.build(ui.settings.quality);
    ui.set({ step: TEXT.loading.sound, progress: 0.9 });
    await sounds;
    this.apply(ui.settings);
    await this.firstPicture();
    ui.set({ step: TEXT.loading.ready, progress: 1 });
    this.showTitle();
    this.view.fade = 0;
    this.last = performance.now();
    requestAnimationFrame(this.frame);
    // Quietly, so neither a rare find nor the way down has to wait for the network later.
    const learn = (): void => this.view?.learn();
    // Whoever starts a new game wants to choose a face at once.
    void this.library
      .need(LOOKS)
      .then(learn)
      .then(() => this.library.need(TREASURES))
      .then(learn)
      .catch(() => undefined);
    for (const { look } of PLANS) void this.library.need(look).catch(() => undefined);
  }

  /**
   * Draws the title and the weapons of the practice menu behind the loading screen. Otherwise the title would
   * stand there while the graphics card is still busy, and the first click would have to wait for it.
   */
  private async firstPicture(): Promise<void> {
    const { view } = this;
    const { x, gateZ } = this.titleSpot();
    view.camera.focus = { x, z: gateZ + TITLE_VIEW };
    view.reset();
    view.update(this.world, 1, 0, x, gateZ);
    view.render(0);
    await view.stage.settled();
    for (const hero of CLASSES) {
      view.portraits.icon(hero, 'weapon', 1);
      await view.stage.settled();
    }
  }

  /** One level of one game. The first time, it has to be dug out. */
  private dig(where: Where): { level: Level; painter: MapPainter } {
    const { seed, layer, level, scene } = where;
    const key = nameOf(where);
    const known = this.dug.get(key);
    if (known) {
      // The last one in the list was used last.
      this.dug.delete(key);
      this.dug.set(key, known);
      return known;
    }
    if (scene) return this.remember(key, openPlace(layer, level));
    // Half of it may be done already.
    const begun = this.digsAhead?.key === key ? this.digsAhead.work : digging(seed, layer, level);
    this.digsAhead = null;
    return this.remember(key, finish(begun));
  }

  private remember(key: string, level: Level): { level: Level; painter: MapPainter } {
    const known = { level, painter: new MapPainter(level.map, level.realm, level.field) };
    this.dug.set(key, known);
    for (const old of this.dug.keys()) if (this.dug.size > KEPT) this.dug.delete(old);
    return known;
  }

  /** The level behind the next door, if there is one. */
  private deeper(): Depth | null {
    const { layer, realm } = this.world;
    if (!realm) return null;
    if (realm.level < levelsOf(layer)) return { layer, level: realm.level + 1 };
    return layer < LAYERS ? { layer: layer + 1, level: 1 } : null;
  }

  /** The deepest stage that something the hero wears was made for. Its models have to be here, too. */
  private get tier(): number {
    const gear = (this.coming ?? this.world.player.kit).gear;
    return Math.max(...PIECES.map((p) => gear[p].tier));
  }

  /** Prepares the next level while somebody still plays in this one, so its door leads there without a pause. */
  private lookAhead(): void {
    const { world } = this;
    const { realm, player } = world;
    const to = this.deeper();
    if (!realm || !to || ++this.sinceDug < AHEAD.pace) return;
    this.sinceDug = 0;
    const where = { seed: world.seed, ...to };
    const key = nameOf(where);
    if (this.asked !== key) {
      // Whoever has no connection right now hears about it at the door.
      this.library.needFor(to.layer, to.level, this.tier).catch(() => {});
      this.asked = key;
    }
    const { door } = realm;
    const close = door
      ? Math.hypot(door.spot.x - player.x, door.spot.z - player.z) < AHEAD.near
      : realm.bosses.some((b) => b.phase === 'won');
    if (!close || realm.threatened(world)) return;
    const known = this.dug.get(key);
    if (!known) {
      if (this.digsAhead?.key !== key)
        this.digsAhead = { key, work: digging(where.seed, to.layer, to.level) };
      const step = this.digsAhead.work.next();
      if (!step.done) return;
      this.digsAhead = null;
      this.remember(key, step.value);
      return;
    }
    if (
      this.ahead?.level === known.level ||
      (door && !door.done) ||
      !this.library.hasFor(to.layer, to.level, this.tier)
    )
      return;
    this.leaveAhead();
    const { map, field } = known.level;
    this.ahead = { level: known.level, mesh: this.view.prepare(map, field) };
  }

  /** Somebody has gone another way than expected. */
  private leaveAhead(): void {
    void this.ahead?.mesh.then((m) => m.dispose());
    this.ahead = null;
  }

  /** Makes one level the current one. */
  private choose(where: Where): void {
    const known = this.dig(where);
    const { field, realm } = known.level;
    // The rock has to be right before it is drawn.
    for (const { id } of realm.hollows) field.setBuried(id, !where.hollows?.includes(id));
    if (this.mine === known.level) return;
    this.mine = known.level;
    this.painter = known.painter;
    // Two levels at once would be a lot for a graphics card. The old one leaves as soon as the new one is shown.
    if (this.mineMesh === this.view?.stage.world) this.leaving = this.mineMesh;
    else this.mineMesh?.dispose();
    this.mineMesh = null;
  }

  private async build(quality: QualityLevel): Promise<void> {
    useUi.getState().set({ step: TEXT.loading.room, progress: 0.45 });
    // Let the browser show the text before the heavy work begins.
    await new Promise((done) => setTimeout(done, 30));
    const { canvas, world } = this;
    // Whatever way led here: no map is built before its models are there.
    await this.library.needFor(world.layer, this.mine.level, this.tier);
    canvas.addEventListener('webglcontextlost', () => {
      // Our own cleanup also ends in a lost context. Only the canvas on screen matters.
      if (canvas === this.canvas && this.view && !this.busy) void this.recover();
    });
    const view = new GameView(canvas, this.library, QUALITY[quality], this.icons);
    view.stage.onError = (e) => {
      if (!view.stage.renderer.getContext().isContextLost()) this.fail(e);
    };
    const { x, z } = world.player;
    await view.load(world.map, world.field, Math.min(1, QUALITY[quality].particles), x, z);
    this.mineMesh = world.map === this.mine.map ? view.stage.world : null;
    this.leaving = null;
    this.view = view;
    view.reset();
    view.jump(x, z);
    await view.stage.settled();
  }

  /** A new quality level needs a new graphics context, so the canvas is replaced. */
  private async rebuild(quality: QualityLevel): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const { screen, set } = useUi.getState();
    if (screen !== 'loading') this.screenBefore = screen;
    set({ screen: 'loading', progress: 0.3 });
    const canvas = document.createElement('canvas');
    canvas.id = this.canvas.id;
    const { focus } = this.view.camera;
    this.view.dispose();
    this.canvas.replaceWith(canvas);
    this.canvas = canvas;
    await this.build(quality);
    this.view.camera.focus = focus;
    const under = this.screenBefore === 'hero' ? this.below : this.screenBefore;
    this.view.hero.resting = under === 'camp';
    this.apply(useUi.getState().settings);
    this.view.jump(this.world.player.x, this.world.player.z);
    this.view.update(this.world, 1, 0, this.aim.x, this.aim.z);
    set({ screen: this.screenBefore });
    this.busy = false;
    // Whoever was on the way arrives now: the old destination was built for the old graphics context.
    this.passage?.again();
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
    this.overlay.useKey = s.keys.interact;
    this.audio.setVolumes(s);
    if (!this.view) return;
    this.view.camera.shakeScale = s.shake;
    if (before && !before.hints && s.hints) this.lessons.forget();
    this.lessons.on = s.hints;
    if (!s.hints) this.lessons.clear();
    this.remarks.on = s.remarks;
    if (!s.remarks) this.overlay.hush();
    this.view.flashScale = s.flash;
    if (before && before.quality !== s.quality) void this.rebuild(s.quality).catch((e) => this.fail(e));
  }

  private field(room: GameMap): RoomField {
    const known = this.fields.get(room.id);
    if (known) return known;
    const field = new RoomField(room);
    this.fields.set(room.id, field);
    return field;
  }

  // ---- On the way to somewhere else

  private pass(ready: Promise<unknown>, go: () => void, again: () => void, wait = 0, least = 0): void {
    const passage: Passage = { wait, least, ready: false, go, again };
    this.passage = passage;
    ready.then(
      () => {
        passage.ready = true;
      },
      (e) => {
        // A lost graphics card is handled elsewhere: the picture is built again.
        if (this.passage === passage && !this.view.stage.renderer.getContext().isContextLost()) this.fail(e);
      },
    );
  }

  private stepPassage(dt: number): void {
    const { passage } = this;
    if (!passage) return;
    passage.wait -= dt;
    if (passage.wait > 0) return;
    this.fadeTarget = 0;
    if (this.view.fade > 0.001) return;
    passage.least -= dt;
    if (!passage.ready || passage.least > 0) return;
    this.passage = null;
    passage.go();
    this.overlay.clear();
    this.fadeTarget = 1;
  }

  /**
   * Goes to a point of a level. `go` runs in the dark, as soon as the surroundings are there.
   * Another level is dug out while the screen is black. Nobody notices that the picture stands still then.
   */
  private arrive(where: Where | null, spot: (to: Level) => Point, go: () => void, least = 0): void {
    this.input.enabled = false;
    this.input.release();
    const { view } = this;
    const get = async (): Promise<void> => {
      if (where) {
        while (view.fade > 0.001) await new Promise((done) => setTimeout(done, 16));
        await this.library.needFor(where.layer, where.level, this.tier);
        this.choose(where);
      }
      const { mine } = this;
      const { x, z } = spot(mine);
      if (this.mineMesh) await this.mineMesh.ready(x, z);
      else if (this.ahead?.level === mine) {
        const mesh = await this.ahead.mesh;
        this.ahead = null;
        await mesh.ready(x, z);
        this.mineMesh = mesh;
      } else {
        this.leaveAhead();
        this.mineMesh = await view.prepare(mine.map, mine.field, x, z);
      }
    };
    this.pass(
      get(),
      () => {
        const { mine } = this;
        if (this.mineMesh && view.stage.world !== this.mineMesh)
          view.enter(mine.map, mine.field, this.mineMesh);
        this.leaving?.dispose();
        this.leaving = null;
        // Behind the last level of a stage waits another one, with its own enemies.
        const next = mine.level === levelsOf(mine.layer) ? PLANS[mine.layer] : null;
        if (next && mine.layer < LAYERS - 1) view.expect(next.look, mine.field);
        go();
      },
      () => this.arrive(where, spot, go),
      0,
      least,
    );
  }

  /** Everything a new fight or a new place needs, once the world has been chosen. */
  private begin(): void {
    const { x, z } = this.world.player;
    this.world.drainEvents();
    this.view.camera.focus = null;
    this.view.hero.resting = false;
    this.view.reset();
    this.view.jump(x, z);
    this.overlay.clear();
    this.input.release();
    this.input.enabled = true;
    this.onFoot = false;
    this.accumulator = 0;
    this.slow.left = 0;
    this.deadTime = 0;
    this.later = null;
    this.opening = this.view.finale = null;
    this.lessons.clear();
    this.remarks.clear();
    this.ledger.open(this.world);
    this.audio.setPaused(false);
    this.audio.setStage('play');
    useUi.getState().set({
      screen: 'playing',
      summary: null,
      banner: null,
      toast: null,
      scene: null,
      descent: null,
      tidings: null,
      talk: null,
      lesson: null,
      settingsOpen: false,
    });
    this.publish();
  }

  // ---- The open world

  private startWorld(run: RunState, arrival: () => void): void {
    this.audio.unlock();
    useUi.getState().set({ screen: 'passage', settingsOpen: false });
    const at = (level: Level): Point => settled(run, level);
    this.coming = run;
    this.arrive(run, at, () => {
      this.coming = null;
      this.world = new World(run.seed, this.mine.map, this.mine.field, settled(run, this.mine));
      this.begin();
      arrival();
    });
  }

  /** The same hero in another level: at one of its fires, at its beginning, or back at its door. */
  private changeLevel(to: Depth, how: Arrival = {}): void {
    const { world } = this;
    const { realm } = world;
    if (!realm || realm.threatened(world)) return;
    const walks = !how.camp;
    const deeper = to.layer > world.layer && walks;
    useUi.getState().set({
      screen: 'passage',
      settingsOpen: false,
      descent: { ...to, name: homeOf(to), walks },
    });
    this.onFoot = walks && !how.up && realm.door !== null;
    this.view.hero.resting = false;
    // What has happened here so far decides where the hero stands there.
    const spot = (goal: Level): Point => realm.elsewhere(world, goal, how);
    const go = (): void => {
      const run = realm.elsewhere(world, this.mine, how);
      this.world = new World(run.seed, this.mine.map, this.mine.field, run);
      Object.assign(this.world.cheats, world.cheats);
      this.begin();
      const place = TEXT.places[homeOf(to)] ?? '';
      if (walks) this.comeIn(how.up === true);
      if (deeper) {
        announce(TEXT.layers[to.layer] ?? '', 'place', place);
        narrate(TEXT.descent[to.layer] ?? '');
      } else if (walks) announce(place, 'place', levelName(to.layer, to.level));
      else announce(campName(run.camp), 'place', place);
      this.save();
    };
    this.arrive({ seed: world.seed, ...to }, spot, go, walks ? 0 : GLANCE);
  }

  /** The first steps behind a door, or on the way back up. */
  private comeIn(up: boolean): void {
    const { realm, player } = this.world;
    realm?.comeIn(this.world, up);
    this.view.jump(player.x, player.z);
  }

  /** For testing: the same hero at the beginning of another level, no matter what is open. */
  visitLevel(layer: number, level: number): void {
    if (layer !== this.world.layer || level !== this.world.realm?.level)
      this.changeLevel({ layer, level: Math.min(level, levelsOf(layer)) });
  }

  /** Through the door, or down the shaft behind a boss. */
  descend(): void {
    const to = this.deeper();
    if (to) this.changeLevel(to);
  }

  /** Back through the door behind the hero. The first level of a layer has none. */
  ascend(): void {
    const { layer, realm } = this.world;
    if (realm && realm.level > 1) this.changeLevel({ layer, level: realm.level - 1 }, { up: true });
    // The last layer has only one level, and its door leads into the layer above.
    else if (realm && layer > 1)
      this.changeLevel({ layer: layer - 1, level: levelsOf(layer - 1) }, { up: true });
  }

  /** Tests and the developer menu may begin in a deeper level. */
  newGame(
    hard: boolean,
    seed = Math.floor(Math.random() * 1e9),
    where: Beginning = 'opening',
    { layer, level }: Depth = { layer: 1, level: 1 },
    who: Who = SOMEBODY,
  ): void {
    this.saver.erase();
    useUi.getState().set({ records: this.ledger.started() });
    const run = { ...newRun(seed, hard, this.dig({ seed, layer, level }).level), ...who };
    if (where === 'mine') {
      this.startWorld(run, () => this.save());
      return;
    }
    // Written down at once: whoever closes the page now still finds the game.
    this.saver.write(run);
    this.enterVillage(run, where === 'opening');
  }

  /** The night before: the village, with or without the scene that leads to it. */
  enterVillage(run: RunState, scene: boolean): void {
    this.audio.unlock();
    this.village ??= openAshfold();
    const { map, field } = this.village;
    this.fields.set(map.id, field);
    this.pending = run;
    this.input.enabled = false;
    this.input.release();
    useUi.getState().set({ screen: 'passage', settingsOpen: false });
    this.enterRoom(
      map,
      () => {
        this.world = new World(run.seed, map, field);
        this.wear(run);
        this.begin();
        if (scene) this.startScene();
        else announce(TEXT.places[map.id] ?? '', 'place');
      },
      0,
    );
  }

  /** In the village there is no realm that knows who the hero is. */
  private wear(run: RunState): void {
    const { player } = this.world;
    become(this.world, run.hero, run.look);
    Object.assign(player.kit.gear, run.gear);
    Object.assign(player.kit.wears, run.wears);
    player.refresh();
  }

  /** Somebody in the creator, who does not exist yet. `close`: only the face. */
  tryOn(who: Who | null, close: boolean): void {
    const { portraits } = this.view;
    const other = who?.hero !== this.preview?.hero;
    this.preview = who && { ...who, gear: firstGear(), wears: noWears(), version: --this.tries };
    portraits.close = close ? 1 : 0;
    if (who && other) portraits.flourish();
  }

  /** Shows the beginning or the end without touching the saved game (developer menu). */
  stage(where: 'opening' | 'village' | 'ending'): void {
    if (this.passage) return;
    if (where === 'ending') {
      void this.library.need(PLANS[LAYERS - 1].look).then(() => this.conclude());
      return;
    }
    const run = this.world.realm?.snapshot(this.world) ?? this.pending ?? newRun(7, false, this.mine);
    this.enterVillage(run, where === 'opening');
  }

  private startScene(): void {
    this.opening = new Opening();
    this.input.enabled = false;
    useUi.getState().set({ screen: 'opening', scene: { line: '', out: false } });
  }

  skipScene(): void {
    this.opening?.skip();
  }

  /** Camera, captions and darkness of the opening scene. */
  private stepScene(scene: Opening | Finale, dt: number): void {
    const { camera } = this.view;
    const { set } = useUi.getState();
    const over = scene.done;
    const cut = scene.step(this.world, dt);
    // On the way out of the last picture the passage decides how dark it is.
    if (!this.passage) this.view.fade = this.fadeTarget = scene.fade;
    this.showZoom = scene.zoom;
    camera.focus = scene.focus;
    camera.tilt = (scene.tilt * Math.PI) / 180;
    if (cut) {
      set({ scene: { line: scene.line, out: false } });
      this.view.jump(scene.focus.x, scene.focus.z);
    }
    if (scene instanceof Finale) {
      this.view.finale = scene;
      if (scene.done && !over) this.proceed(scene);
      return;
    }
    if (!scene.done) return;
    this.opening = null;
    this.fadeTarget = 1;
    camera.focus = null;
    // After a skipped scene the camera is somewhere else in the village.
    if (scene.fade === 0) this.view.jump(this.world.player.x, this.world.player.z);
    this.input.release();
    this.input.enabled = true;
    set({ screen: 'playing', scene: { line: '', out: true } });
    // The black bars leave first.
    this.later = { time: 0.8, go: () => announce(TEXT.places.ashfold, 'place') };
  }

  // ---- The end of the story

  /** The last seal lies. From here on the story tells itself: in the tomb, in the mine above it, and in the village. */
  private conclude(): void {
    const { world } = this;
    const { realm, kills, time } = world;
    if (!realm || this.passage) return;
    const { place, deaths, hard } = realm;
    this.ended = {
      run: realm.snapshot(world),
      summary: { mode: 'world', place: place.id, kills, time, deaths, lost: 0, hard },
    };
    // Whoever closes the page during the scene sees it again.
    this.saver.write({ ...this.ended.run, finished: false });
    this.count();
    if (realm.bosses.some((b) => b.spot.kind === 'unquietOne'))
      this.show(new Finale('tomb', this.mine.middle));
    else this.above();
  }

  private show(scene: Finale): void {
    this.opening = scene;
    this.input.enabled = false;
    this.input.release();
    this.lessons.clear();
    useUi.getState().set({
      screen: 'opening',
      scene: { line: '', out: false },
      talk: null,
      banner: null,
      toast: null,
    });
    this.audio.setStage(scene.last ? 'ending' : 'farewell');
  }

  /** One part of the end is over. The next one is somewhere else. */
  private proceed({ part, skipped, last }: Finale): void {
    useUi.getState().set({ scene: { line: '', out: false } });
    if (last && !skipped) this.ending(true);
    else if (part === 'tomb' && !skipped) this.above();
    else this.home(skipped);
  }

  /** The same light goes out in the mine, where nobody is left to fight. */
  private above(): void {
    const [x, z] = FINALE.mine.shots[0].from;
    this.arrive(
      { seed: 1, ...depthOfCamp('camp-crystal'), scene: true },
      ({ middle }) => ({ x: x + middle[0], z: z + middle[1] }),
      () => {
        const { map, field, middle } = this.mine;
        // The hero is still far below. Somebody has to stand somewhere, so they wait at a fire.
        this.world = new World(1, map, field, newRun(1, false, this.mine));
        this.world.realm?.forsake();
        this.begin();
        this.show(new Finale('mine', middle));
      },
    );
  }

  /** The village, when nobody is missing any more. */
  private home(over: boolean): void {
    this.village ??= openAshfold();
    const { map, field } = this.village;
    this.fields.set(map.id, field);
    this.enterRoom(
      map,
      () => {
        this.world = new World(1, map, field);
        if (this.ended) this.wear(this.ended.run);
        this.begin();
        const scene = new Finale('village', [0, 0], over);
        this.show(scene);
        if (!over) return;
        scene.rest(this.world);
        this.view.finale = scene;
        this.view.jump(scene.focus.x, scene.focus.z);
        this.ending(false);
      },
      0,
    );
  }

  /** The last picture stays, and next to it stands what it has cost. */
  private ending(roll: boolean): void {
    if (!this.ended) return;
    const { run, summary } = this.ended;
    this.saver.write(run);
    useUi.getState().set({ screen: 'ending', summary, scene: null, roll });
  }

  /** Back into the depths. The curse is gone, but not everybody down there has heard of it. */
  goOn(): void {
    if (this.ended) this.startWorld(this.ended.run, () => hint(ENDING_TEXT.goesOn));
  }

  /** The way in has come down. The game goes on inside. */
  private swallowed(): void {
    const run = this.pending;
    if (!run) return;
    this.startWorld(run, () => {
      this.pending = null;
      hint(VILLAGE_TEXT.shut);
      this.save();
    });
  }

  /** After the boards have broken, the hero walks in and turns around when the roof comes down. */
  /** Through a door: `way` is -1 on the way in and 1 on the way out. */
  private stroll(way: number): void {
    const { x, z } = this.world.player;
    Object.assign(this.control, idleInput(), { aimX: x, aimZ: z + way * 3, moveZ: way * STROLL });
  }

  private walkIn(inside: number): void {
    const { control } = this;
    const { x, z } = this.world.player;
    Object.assign(control, idleInput(), { aimX: x, aimZ: inside < 0.85 ? z - 3 : z + 3 });
    if (inside < 0.85) control.moveZ = -0.8;
  }

  /** `who`: a game from before there were classes, and somebody has decided. */
  continueGame(who?: Who): void {
    const saved = this.saver.load();
    if (!saved) return;
    const run: RunState = who ? { ...saved, ...who, chosen: true } : saved;
    if (!run.entered) {
      this.enterVillage(run, false);
      return;
    }
    this.startWorld(run, () => {
      const place = this.world.realm?.place.id ?? '';
      announce(TEXT.places[place] ?? '', 'place');
    });
  }

  /** The player opens their eyes where the level begins. */
  wake(): void {
    const { world } = this;
    const { realm } = world;
    if (!realm || realm.hard) return;
    useUi.getState().set({ screen: 'passage' });
    this.arrive(
      null,
      () => ({ x: realm.start[0], z: realm.start[1] }),
      () => {
        realm.wakeUp(world);
        this.begin();
        this.remarks.woke();
        announce(TEXT.places[realm.place.id] ?? '', 'place', levelName(world.layer, realm.level));
        this.save();
      },
    );
  }

  private openCamp(): void {
    this.input.enabled = false;
    this.input.release();
    this.view.hero.resting = true;
    const fire = this.world.realm?.camps.find((c) => c.spot.id === this.world.realm?.camp)?.spot;
    // The fire moves to the left half of the picture, the right half belongs to the panel.
    if (fire) this.view.camera.focus = { x: fire.x + CAMP_VIEW, z: fire.z + 0.4 };
    this.save();
    this.publish();
    useUi.getState().set({ screen: 'camp' });
  }

  travel(camp: string): void {
    const { realm } = this.world;
    if (!realm || realm.camp === camp || !realm.fires.includes(camp)) return;
    const to = depthOfCamp(camp);
    if (to.layer !== this.world.layer || to.level !== realm.level) {
      this.changeLevel(to, { camp });
      return;
    }
    const goal = realm.camps.find((c) => c.spot.id === camp);
    if (!goal) return;
    this.view.hero.resting = false;
    useUi.getState().set({ screen: 'passage' });
    this.arrive(
      null,
      () => goal.spot,
      () => {
        realm.travel(this.world, camp);
        const events = this.world.drainEvents();
        this.begin();
        for (const e of events) this.handle(e);
      },
    );
  }

  /** Next to the cart. The trader moves to the left half of the picture. */
  private openTrader(): void {
    const spot = this.world.realm?.trader?.spot;
    if (!spot) return;
    this.input.enabled = false;
    this.input.release();
    this.view.camera.focus = { x: spot.x + TRADE_VIEW, z: spot.z + 0.1 };
    this.publish();
    useUi.getState().set({ screen: 'trader' });
  }

  /** In front of the anvil. */
  private openForge(): void {
    const spot = this.world.realm?.forge;
    if (!spot) return;
    this.input.enabled = false;
    this.input.release();
    this.view.camera.focus = { x: spot.x + TRADE_VIEW * 2, z: spot.z + 0.2 };
    this.publish();
    useUi.getState().set({ screen: 'forge' });
  }

  /** Does what the player decided in a menu, and lets everybody know. */
  act(action: (world: World) => unknown): void {
    action(this.world);
    this.react();
    this.publish();
    const { set, changes } = useUi.getState();
    set({ changes: changes + 1 });
    this.saver.soon();
  }

  /** Equipment and character. Opens over the game, a camp or the trader, and leads back there. */
  toggleHero(): boolean {
    const { screen, set } = useUi.getState();
    if (screen === 'hero') {
      if (this.below === 'playing') this.resume();
      else set({ screen: this.below });
      return true;
    }
    if (!['playing', 'camp', 'trader'].includes(screen)) return false;
    if (this.world.player.state === 'dead' || this.passage || this.world.prologue) return false;
    this.below = screen;
    this.input.enabled = false;
    this.input.release();
    this.lessons.learn('inventory');
    set({ screen: 'hero', settingsOpen: false });
    return true;
  }

  /**
   * Three steps with one key: the sheet of paper, the clear map that lies over the game, and nothing.
   */
  toggleMap(): boolean {
    const { screen, set, wideMap } = useUi.getState();
    if (screen === 'map') {
      this.resume();
      set({ wideMap: true });
    } else if (screen === 'playing' && wideMap) set({ wideMap: false });
    else if (screen === 'playing' && this.world.realm && this.world.player.state !== 'dead') {
      this.input.enabled = false;
      this.input.release();
      this.audio.setPaused(true);
      this.lessons.learn('map');
      set({ screen: 'map' });
    } else return false;
    return true;
  }

  /** The quest log. Opens over the game, a camp or the pause menu, and leads back there. */
  toggleQuests(): boolean {
    const { screen, set } = useUi.getState();
    const { realm, player } = this.world;
    if (screen === 'quests') {
      if (this.below === 'playing') this.resume();
      else set({ screen: this.below });
      return true;
    }
    if (!['playing', 'camp', 'paused'].includes(screen) || !realm) return false;
    if (player.state === 'dead' || this.passage) return false;
    this.below = screen;
    if (screen === 'playing') {
      this.input.enabled = false;
      this.input.release();
      this.audio.setPaused(true);
    }
    this.lessons.learn('quests');
    set({ screen: 'quests' });
    return true;
  }

  save(): void {
    this.note(this.ledger.remember());
    const { screen } = useUi.getState();
    if (!this.world?.realm || screen === 'title' || screen === 'loading' || screen === 'dead') return;
    // The world of a scene is only a picture.
    if (this.opening) return;
    if (this.passage && screen === 'passage') return;
    this.saver.now(this.world);
    this.count();
  }

  /** Adds what has happened since the last time to the records. */
  private count(death = false): void {
    this.note(this.ledger.note(this.world, death));
  }

  private note(records: Records | null): void {
    if (records) useUi.getState().set({ records });
  }

  /** Jumps to a point of the open world (developer menu and tests). */
  teleport(x: number, z: number): void {
    if (!this.world.realm) return;
    const { screen, set } = useUi.getState();
    if (screen !== 'passage') set({ screen: 'passage' });
    this.arrive(
      null,
      () => ({ x, z }),
      () => {
        const at = { x, z };
        this.world.field.resolve(at, 0.45);
        this.world.realm?.abandon(this.world);
        this.world.dismiss(() => true);
        for (const p of this.world.realm?.packs ?? []) p.awake = false;
        this.world.player.place(at.x, at.z);
        this.begin();
      },
    );
  }

  // ---- Practice

  /** Endless waves in small rooms. Trying again after a death takes well under a second. */
  practice({ seed = Math.floor(Math.random() * 1e9), hero = this.trained }: PracticeOptions = {}): void {
    this.trained = hero;
    this.audio.unlock();
    const here = this.world.realm || this.world.prologue ? null : this.world.map;
    const room = here ?? RAIL_HUB;
    const go = (): void => {
      const world = new World(seed, room, this.field(room));
      world.waves.route = ROOM_LIST.map((r) => r.id);
      world.waves.startAt(room.id);
      become(world, hero, this.world.player.kit.look);
      this.world = world;
      this.begin();
    };
    if (here && this.view.stage.world && !this.passage) {
      go();
      this.view.fade = 0;
      this.fadeTarget = 1;
      return;
    }
    useUi.getState().set({ screen: 'passage' });
    this.enterRoom(room, go, 0);
  }

  private enterRoom(room: GameMap, go: () => void, wait: number): void {
    const field = this.field(room);
    let mesh: WorldMesh | null = null;
    this.pass(
      this.view.prepare(room, field).then((m) => {
        mesh = m;
      }),
      () => {
        if (mesh) this.view.enter(room, field, mesh);
        go();
      },
      () => this.enterRoom(room, go, 0.3),
      wait,
    );
  }

  private travelPractice(id: string, wait: number): void {
    const room = ROOMS.get(id);
    if (!room) return;
    this.enterRoom(
      room,
      () => {
        this.world.enterRoom(room, this.field(room));
        this.world.drainEvents();
        this.view.jump(this.world.player.x, this.world.player.z);
        announce(TEXT.room[room.id] ?? '', 'room');
      },
      wait,
    );
  }

  /** Goes to another practice room right away (developer menu). */
  visit(id: string): void {
    if (!ROOMS.has(id) || this.passage || this.world.realm || this.world.prologue) return;
    this.world.waves.startAt(id);
    this.world.waves.phase = 'travel';
    this.travelPractice(id, 0);
  }

  // ---- Moving between screens

  private key(code: string): boolean {
    const { screen, set, settingsOpen, devOpen } = useUi.getState();
    const { keys } = this.input;
    if (__DEV_TOOLS__ && code === 'F1' && screen !== 'loading' && screen !== 'title') {
      set({ devOpen: !devOpen });
      return true;
    }
    if (screen === 'dead' && (code === 'KeyR' || code === 'Enter' || code === 'Space')) {
      if (this.deadTime > 0.9) this.again();
      return true;
    }
    if (screen === 'opening') {
      if (code === keys.pause || ['Escape', 'Space', 'Enter'].includes(code)) this.skipScene();
      return true;
    }
    if (code === keys.map && !settingsOpen && this.toggleMap()) return true;
    if (code === keys.quests && !settingsOpen && this.toggleQuests()) return true;
    if (code === keys.inventory && !settingsOpen && this.toggleHero()) return true;
    if (screen === 'found' && (code === keys.interact || code === 'Enter' || code === 'Space')) {
      this.resume();
      return true;
    }
    if (['camp', 'trader', 'forge'].includes(screen) && code === keys.interact) {
      this.resume();
      return true;
    }
    if (code === keys.pause || code === 'Escape') {
      if (settingsOpen) set({ settingsOpen: false });
      else if (screen === 'playing') this.pause();
      else if (screen === 'hero') this.toggleHero();
      else if (screen === 'quests') this.toggleQuests();
      else if (['paused', 'camp', 'trader', 'forge', 'map', 'found', 'ending'].includes(screen))
        this.resume();
      else return false;
      return true;
    }
    return false;
  }

  /** The button on the death screen. */
  again(): void {
    const { realm } = this.world;
    if (!realm) this.practice();
    else if (realm.hard) this.toTitle();
    else this.wake();
  }

  pause(): void {
    this.input.enabled = false;
    this.input.release();
    this.audio.setPaused(true);
    this.save();
    useUi.getState().set({ screen: 'paused' });
  }

  /** Back to the game from any screen that has stopped it. */
  resume(): void {
    this.input.release();
    this.input.enabled = true;
    this.audio.setPaused(false);
    this.audio.setStage('play');
    this.view.hero.resting = false;
    this.view.camera.focus = null;
    useUi.getState().set({ screen: 'playing', settingsOpen: false });
  }

  toTitle(): void {
    this.save();
    this.audio.setPaused(false);
    useUi.getState().set({ screen: 'passage', settingsOpen: false, devOpen: false });
    this.arrive(
      // The scenes of the end have no door to stand in front of.
      this.mine.realm.door || this.mine.realm.gates.length > 0 ? null : FIRST_SIGHT,
      () => this.titleSpot(),
      () => this.showTitle(),
    );
  }

  /** Before the door that leads further down, or the last gate if there is a boss in front of it. */
  private titleSpot(): { x: number; z: number; gateZ: number } {
    const { realm, map } = this.mine;
    const [x, z] = map.start;
    const gate = realm.door ?? realm.gates[0] ?? { x, z: z - TITLE_HERO };
    return { x: gate.x, z: gate.z + TITLE_HERO, gateZ: gate.z };
  }

  private titleWorld(): World {
    const { map, field } = this.mine;
    const { x, z } = this.titleSpot();
    const run = newRun(1, false, this.mine);
    const saved = this.saver.load();
    // The hero of the last game waits behind the title.
    if (saved) {
      const { hero, look, gear, wears } = saved;
      Object.assign(run, { hero, look, gear, wears });
    }
    // Every fire burns, so the hero stands beside a warm one.
    const camps = this.mine.realm.camps.map((c) => c.id);
    return new World(1, map, field, { ...run, x, z, camps });
  }

  private showTitle(): void {
    const { x, gateZ } = this.titleSpot();
    this.world = this.titleWorld();
    this.world.drainEvents();
    this.view.hero.resting = false;
    this.opening = this.view.finale = null;
    this.pending = null;
    this.lessons.clear();
    this.view.camera.focus = { x, z: gateZ + TITLE_VIEW };
    this.view.reset();
    this.showZoom = ZOOM.title ?? 1;
    this.overlay.clear();
    this.input.enabled = false;
    this.fadeTarget = 1;
    this.audio.setStage('title');
    useUi.getState().set({
      screen: 'title',
      saved: this.savedGame(),
      settingsOpen: false,
      devOpen: false,
      summary: null,
      banner: null,
      toast: null,
      scene: null,
      talk: null,
      lesson: null,
    });
  }

  private savedGame(): Saved | null {
    const run = this.saver.load();
    if (!run) return null;
    const { time, hard, chosen, hero, look } = run;
    const place = run.entered ? TEXT.places[homeOf(run)] : TEXT.places.ashfold;
    return { place: place ?? '', time, hard, who: chosen ? null : { hero, look } };
  }

  fail(error: unknown): void {
    this.manual = true;
    const text = error instanceof Error ? `${error.message}\n${error.stack ?? ''}` : String(error);
    console.error(error);
    useUi.getState().set({ screen: 'error', error: `${text}\nseed ${this.world?.seed ?? 0}` });
  }

  // ---- The clock

  private readonly frame = (now: number): void => {
    requestAnimationFrame(this.frame);
    const passed = Math.max(0, (now - this.last) / 1000);
    const dt = Math.min(MAX_FRAME, passed);
    this.countFrames(passed);
    this.last = now;
    if (this.manual || this.busy) return;
    try {
      if (!AWAY.has(useUi.getState().screen)) this.note(this.ledger.lives(passed));
      this.tick(dt);
      if (now - this.lastDrawn < this.drawEvery * 1000) return;
      this.draw(dt);
      this.lastDrawn = performance.now();
    } catch (e) {
      this.fail(e);
    }
  };

  /** Paints the picture, and the hero in the equipment screen. */
  draw(dt: number): void {
    const { portraits } = this.view;
    const { screen } = useUi.getState();
    if (this.niche && (screen === 'hero' || this.preview)) portraits.show(this.niche);
    else if (screen !== 'playing') portraits.prepare(this.world.player.kit.hero);
    this.view.render(dt);
  }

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
    const playing =
      screen === 'playing' ||
      screen === 'dead' ||
      screen === 'opening' ||
      (screen === 'passage' && this.onFoot);
    const calm = CALM.has(screen) && !playing;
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
        this.direct();
        this.world.step(this.control);
        this.react();
        // An event may have opened another screen.
        if (useUi.getState().screen !== screen) this.accumulator = 0;
      }
    } else time = calm ? dt : 0;

    const { view } = this;
    const wide = this.world.realm || this.world.prologue;
    const zoom = ZOOM[screen] ?? (wide ? WORLD_ZOOM : FIGHT_ZOOM);
    this.showZoom += (zoom - this.showZoom) * damp(3.2, dt);
    if (this.opening) this.stepScene(this.opening, time);
    else view.camera.tilt += (TILT - view.camera.tilt) * damp(1.6, dt);
    view.camera.zoom = this.showZoom;
    const speed = dt / FADE_TIME;
    // A room begins anew behind closed eyes.
    const { restarts } = this.world.player;
    const light = restarts !== null && restarts < FADE_TIME * 1.1 ? 0 : this.fadeTarget;
    view.fade += Math.max(-speed, Math.min(speed, light - view.fade));
    const { player } = this.world;
    view.update(
      this.world,
      this.accumulator / STEP,
      time,
      calm ? player.x : this.aim.x,
      calm ? player.z : this.aim.z,
    );
    if (screen === 'hero') view.portraits.update(player, dt);
    else if (this.preview) view.portraits.update(player, dt, this.preview);
    this.audio.update(this.world, dt);
    if (playing)
      this.audio.follow(this.world, {
        footfalls: view.hero.animator.footfalls,
        giant: view.giant,
        knocks: view.village.knocks,
        ear: this.opening && view.camera.focus,
      });
    this.overlay.visible = (playing && !this.opening) || screen === 'paused';
    this.overlay.update(this.world, view, time);
    if (playing && this.later) {
      this.later.time -= dt;
      if (this.later.time <= 0) {
        this.later.go();
        this.later = null;
      }
    }
    if (screen === 'playing') {
      this.saver.tick(this.world, time);
      this.lessons.update(this.world, dt);
      this.muse(dt);
      this.publish();
      this.lookAhead();
    }
    if (screen !== 'paused' && screen !== 'map') this.stepPassage(time);
    if (this.world.player.state === 'dead') this.afterDeath(dt);
  }

  /** The hero says something, unless somebody else speaks or large words are on the screen. */
  private muse(dt: number): void {
    const { talk, banner, lesson, tidings } = useUi.getState();
    const { world } = this;
    if (talk) this.overlay.hush();
    const busy = talk || banner || tidings || this.onFoot;
    const said = this.remarks.update(world, dt, busy ? 'none' : lesson ? 'little' : 'plenty');
    if (!said) return;
    this.overlay.think(said.text, said.stays);
    if (said.sound !== 'none') this.audio.play(said.sound ?? 'heroHums', { x: world.player.x });
  }

  /** In a few moments the hero does not listen to the player. */
  private direct(): void {
    const { opening, control, world } = this;
    const inside = world.prologue?.inside ?? 0;
    if (opening) opening.control(world, Object.assign(control, idleInput()));
    else if (inside > 0) this.walkIn(inside);
    else if (this.onFoot) this.stroll(-1);
    else if (world.realm?.entrance.walks) this.stroll(1);
  }

  /** Passes everything that just happened to picture, sound and interface. */
  private react(): void {
    for (const e of this.world.drainEvents()) this.handle(e);
  }

  private handle(e: ReturnType<World['drainEvents']>[number]): void {
    const { screen } = useUi.getState();
    if (screen !== 'hero' || !INDOORS.has(e.type)) this.view.handle(e, this.world);
    this.audio.handle(e, this.world);
    // The first big blow comes slowly, so there is time to read how to escape it.
    if (this.lessons.handle(e, this.world)) this.slow = { left: 0.9, scale: 0.3 };
    this.remarks.handle(e, this.world);
    this.overlay.handle(e, this.world);
    switch (tell(e, this.world)) {
      case 'camp':
        this.openCamp();
        break;
      case 'trader':
        this.openTrader();
        break;
      case 'forge':
        this.lent = e.type === 'forge' && e.lends;
        this.openForge();
        break;
      case 'found':
      case 'descend':
      case 'ascend':
        this.input.enabled = false;
        this.input.release();
        this.save();
        if (e.type === 'descend') this.descend();
        else if (e.type === 'ascend') this.ascend();
        else useUi.getState().set({ screen: 'found' });
        break;
      case 'peace':
        this.conclude();
        break;
      case 'victory':
        this.slow = { left: 0.42, scale: 0.3 };
        this.saver.soon();
        break;
      case 'triumph':
        this.slow = { left: 1.7, scale: 0.22 };
        if (e.type === 'boss') this.triumph(e.boss);
        this.saver.soon();
        break;
      case 'save':
        this.saver.soon();
        break;
      default:
        break;
    }
    if (e.type === 'waveStart') announce(TEXT.wave(e.wave), 'wave');
    else if (e.type === 'waveCleared') {
      announce(TEXT.waveCleared, 'cleared');
      this.slow = { left: 0.42, scale: 0.3 };
    } else if (e.type === 'roomDone') {
      announce(TEXT.roomCleared, 'cleared');
      this.travelPractice(e.next, LEAVE_AFTER);
    } else if (e.type === 'heavyNotReady') {
      const { set, tooEarly } = useUi.getState();
      set({ tooEarly: tooEarly + 1 });
    } else if (e.type === 'noPotion') {
      const { set, emptyPotion } = useUi.getState();
      set({ emptyPotion: emptyPotion + 1 });
    } else if (e.type === 'levelUp') {
      const { points } = this.world.player.growth;
      const words = (): void => announce(TEXT.item.charLevel(e.charLevel), 'place', TEXT.item.levelUp);
      // A victory over a boss has the screen for itself first.
      if (this.world.realm?.bosses.some((b) => b.phase === 'won' && b.seal.t < 1))
        this.later = { time: 3.4, go: words };
      else words();
      // Later the mark beside the health bar is enough.
      if (e.charLevel === 2) hint(TEXT.item.levelUpHint(points, TEXT.keyName(this.input.keys.inventory)));
    } else if (e.type === 'champion')
      announce(TEXT.championBeaten(TEXT.champion[e.champion].name), 'cleared', TEXT.strongLeft(e.left));
    else if (e.type === 'talk') {
      const { records } = useUi.getState();
      const words = speech(e.who, e.line, fame(records.games, records.bosses));
      const { names, roles } = VILLAGE_TEXT;
      const talk = { name: names[e.who], role: roles[e.who], key: `${e.who}${e.line}`, ...words };
      useUi.getState().set({ talk });
    } else if (e.type === 'tell') useUi.getState().set({ talk: taleSpeech(e) });
    else if (e.type === 'talkEnd' || e.type === 'enterMine') useUi.getState().set({ talk: null });
    else if (e.type === 'swallowed') this.swallowed();
    else if (e.type === 'heroReturns' && e.again) this.view.jump(e.x, e.z);
    else if (e.type === 'dodge') this.slow = { left: 0.14, scale: 0.35 };
    else if (e.type === 'gameOver') {
      this.slow = { left: 0.9, scale: 0.28 };
      // Whoever falls in the last explosion stays here.
      this.passage = null;
      this.fadeTarget = 1;
    }
  }

  private triumph(boss: string): void {
    this.note(this.ledger.beaten(this.world, boss));
  }

  private afterDeath(dt: number): void {
    const before = this.deadTime;
    this.deadTime += dt;
    const at = 1.35;
    if (before >= at || this.deadTime < at) return;
    const { world } = this;
    const { realm, kills, time } = world;
    const { set, records } = useUi.getState();
    this.fadeTarget = 0.42;
    this.audio.setStage('death');
    if (realm) {
      if (realm.hard) this.saver.erase();
      else this.saver.fallen(world);
      this.count(true);
      const lost = lostGold(world.player.gold);
      const { hard, deaths, place } = realm;
      set({
        screen: 'dead',
        summary: { mode: 'world', place: place.id, kills, time, deaths: deaths + 1, lost, hard },
        banner: null,
        toast: null,
      });
      return;
    }
    const run = { wave: world.waves.wave, kills, time };
    const result = world.cheats.used ? { records, best: false } : addRun(storage, run);
    set({
      screen: 'dead',
      records: result.records,
      summary: { mode: 'practice', ...run, best: result.best && run.kills > 0 },
      banner: null,
    });
  }

  /** The named enemy that is after the player. */
  private champion(): Enemy | undefined {
    const { enemies, player: p } = this.world;
    return enemies.find((e) => e.elite?.champion && e.engaged && Math.hypot(e.x - p.x, e.z - p.z) < 24);
  }

  /** Hands the numbers to the interface, but only when one of them changed. */
  private publish(): void {
    const { world } = this;
    const p = world.player;
    const { hud, set } = useUi.getState();
    const boss = world.realm?.bosses.find((b) => b.active);
    const champion = boss ? undefined : this.champion();
    const foe = boss?.body ?? champion;
    const { gloom } = world;
    const hall = gloom.hallAt(p.x, p.z);
    const next: Hud = {
      health: Math.max(0, Math.ceil(p.health)),
      maxHealth: p.maxHealth,
      venom: Math.ceil((p.venom.pending / p.maxHealth) * 100) / 100,
      dread: Math.ceil(p.dread.left),
      lantern: gloom.halls.length + gloom.clouds.length > 0 ? Math.ceil(gloom.oil * 40) / 40 : null,
      candles: hall ? `${Math.min(hall.needs, burning(hall))} / ${hall.needs}` : '',
      grace: p.stats.powers.has('grace') ? p.grace : null,
      dash: ready(p.dashCooldown, p.stats.dashCooldown),
      heavy: ready(p.heavyCooldown, p.weapon.heavyCooldown),
      potions: p.potions,
      drinking: p.state === 'drink' ? Math.round((p.t / POTION.time) * 30) / 30 : -1,
      wave: world.waves.wave,
      kills: world.kills,
      gold: p.gold,
      place: world.realm?.place.id ?? (world.prologue ? world.map.id : ''),
      level: world.realm && levelsOf(world.layer) > 1 ? world.realm.level : 0,
      goals: world.realm?.door && world.player.state !== 'ride' ? world.realm.goals : null,
      air: p.air < 1 ? Math.ceil(p.air * 60) / 60 : null,
      siege: siegeLine(world),
      ride: world.player.state === 'ride' ? (world.works.ride?.spot.style ?? '') : '',
      errands: world.realm?.errands.open.map(errandLine).join('\n') ?? '',
      shards: p.pick || p.shards > 0 ? p.shards : null,
      scraps: p.kit.scraps,
      cores: p.kit.cores,
      gift: p.blessing.id,
      giftLeft: Math.ceil(p.blessing.share * 60) / 60,
      giftHolds: p.blessing.holds,
      charLevel: p.growth.charLevel,
      xp: Math.round((p.growth.xp / p.growth.needed) * 200) / 200,
      points: p.growth.points,
      boss: boss ? boss.spot.id : (champion?.elite?.champion ?? ''),
      bossHealth: foe ? Math.ceil(Math.max(0, foe.health / foe.maxHealth) * 400) / 400 : 1,
      bossOpen: boss?.body?.open ?? false,
    };
    for (const k of Object.keys(next) as (keyof Hud)[])
      if (hud[k] !== next[k]) {
        set({ hud: next });
        break;
      }
    const { lesson } = useUi.getState();
    const { now } = this.lessons;
    if (lesson?.id !== now?.id) set({ lesson: now && { id: now.id, keys: now.keys } });
  }
}
