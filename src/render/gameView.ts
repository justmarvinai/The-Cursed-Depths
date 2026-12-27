import * as THREE from 'three';
import { type EnemyKind, kindsOf } from '../content/enemies.ts';
import { GROWTH } from '../content/growth.ts';
import type { GameMap, Mood } from '../content/map.ts';
import { damp, lerp } from '../shared/math.ts';
import type { SimEvent } from '../sim/core/events.ts';
import { AncientRoot } from '../sim/entities/ancientRoot.ts';
import { Colossus } from '../sim/entities/colossus.ts';
import { Gravedigger } from '../sim/entities/gravedigger.ts';
import { UnquietOne } from '../sim/entities/unquietOne.ts';
import { FrostWarden } from '../sim/entities/warden.ts';
import type { BossFight } from '../sim/realm/bossFight.ts';
import type { Breakables } from '../sim/realm/breakables.ts';
import type { RoomField } from '../sim/room/field.ts';
import { World } from '../sim/world.ts';
import { CameraRig, WIDE } from './cameraRig.ts';
import { AncientActor } from './characters/ancientActor.ts';
import { ColossusActor } from './characters/colossusActor.ts';
import { EchoActor } from './characters/echoActor.ts';
import { createEnemyActor, poolSize } from './characters/enemyActors.ts';
import type { EnemyActor } from './characters/enemyLook.ts';
import { GolemActor, HunterActor, WraithActor } from './characters/frostEnemy.ts';
import { GravediggerActor } from './characters/gravediggerActor.ts';
import { HeroActor } from './characters/heroActor.ts';
import { DrillerActor, ForemanActor, LanternBearerActor, PowderManActor } from './characters/humanEnemy.ts';
import { RatActor } from './characters/ratActor.ts';
import { RootPartActor } from './characters/rootPartActor.ts';
import { UnquietActor } from './characters/unquietActor.ts';
import { WardenActor } from './characters/wardenActor.ts';
import { DebugShapes } from './debugShapes.ts';
import { Effects } from './fx/effects.ts';
import { type FinalScene, HomeEffects } from './fx/homeEffects.ts';
import { createSculptMaterial, SPYHOLE, TREADS } from './materials/sculptMaterial.ts';
import type { ModelLibrary } from './models/library.ts';
import { Portraits } from './portraits.ts';
import type { Quality } from './quality.ts';
import { BossView } from './scene/bossView.ts';
import { groundHeight } from './scene/ground.ts';
import { HeatView } from './scene/heatView.ts';
import { PLAIN_MOOD } from './scene/lights.ts';
import { LootView } from './scene/lootView.ts';
import { MarvelView } from './scene/marvelView.ts';
import { QuestView } from './scene/questView.ts';
import { RealmView } from './scene/realmView.ts';
import { RollingCarts } from './scene/rollingCarts.ts';
import { SmithView } from './scene/smithView.ts';
import { TombView } from './scene/tombView.ts';
import { Toppling } from './scene/toppling.ts';
import { TraderView } from './scene/traderView.ts';
import { TrapView } from './scene/trapView.ts';
import { VillageView } from './scene/villageView.ts';
import { behind, WITHERS, WildView } from './scene/wildView.ts';
import { WonderView } from './scene/wonderView.ts';
import { WorksView } from './scene/works/worksView.ts';
import { isFrozen, type WorldMesh } from './scene/worldMesh.ts';
import { Stage } from './stage.ts';

/** Height at which the mouse is read: chest level feels right from this camera. */
const AIM_HEIGHT = 0.75;

const [here, there] = [new THREE.Color(), new THREE.Color()];
/** The light between two stages. */
function blended(a: Mood, b: Mood, k: number): Mood {
  const color = (from: number, to: number): number => here.setHex(from).lerp(there.setHex(to), k).getHex();
  return {
    sky: color(a.sky, b.sky),
    ground: color(a.ground, b.ground),
    light: lerp(a.light, b.light, k),
    mist: lerp(a.mist, b.mist, k),
  };
}

/** The hall gets darker and redder with every phase of a boss. */
const RAGE: readonly Partial<Mood>[] = [
  {},
  { sky: 0x6b4a8c, ground: 0x5a2420, mist: 1.3 },
  { sky: 0x7c3a6a, ground: 0x7a2016, light: 0.95, mist: 1.6 },
];

/** Everybody who stands in the plants bends them. */
function tread(world: World, x: number, z: number): void {
  const { value: feet } = TREADS;
  feet[0].set(x, z, 1);
  let n = 1;
  for (const e of world.enemies)
    if (n < feet.length && e.state !== 'dead' && Math.abs(e.x - x) < 12 && Math.abs(e.z - z) < 9)
      feet[n++].set(e.x, e.z, Math.min(1, e.def.radius * 2));
  for (; n < feet.length; n++) feet[n].z = 0;
}

/** The camera follows everywhere except in the small practice rooms. */
const roomy = (map: GameMap): boolean => map.realm !== undefined || map.village !== undefined;

/** Metres that somebody falls in the first second, times two. */
const FALL = 11;
/** Metres that the feet hang below the surface while somebody swims, and while they dive. */
const FLOATS = 0.72;
const DIVES = 1.5;
/** Seconds of the last part after which Lene hums back, and Karin says something. */
const HUMS = 12;
const MEETS = 20;

/** With more enemies than this around, each is drawn with fewer triangles. */
const CROWD = 4;
/** With more than this in the picture, tools cast no shadow. */
const THRONG = 14;
/**
 * Whoever is this many metres outside the picture only moves every so many seconds. In a full level that is most of
 * them. Those who are closer may carry a lamp or burn, and their light still falls into the picture.
 */
const UNSEEN = { far: 9, every: 0.12 } as const;
/** A figure is handed out this many metres outside the picture, and taken back a bit further away. */
const FIGURE = { gets: 12, leaves: 17 } as const;

const NOWHERE = { x: 0, z: 0 } as const;
/** Machines, or only deep water in a cave. */
const hasWorks = (map: GameMap): boolean => map.realm?.works !== undefined || (map.basins?.length ?? 0) > 0;

/** Draws one simulated world: actors, effects and camera. It never changes the simulation. */
export class GameView {
  readonly stage: Stage;
  readonly camera = new CameraRig();
  readonly debug = new DebugShapes();
  hero!: HeroActor;
  effects!: Effects;
  traps!: TrapView;
  heat!: HeatView;
  realm!: RealmView;
  loot!: LootView;
  trader!: TraderView;
  quests!: QuestView;
  smith!: SmithView;
  wonders!: WonderView;
  marvels!: MarvelView;
  boss!: BossView;
  village!: VillageView;
  toppling!: Toppling;
  carts!: RollingCarts;
  portraits!: Portraits;
  /** The end of the story, while it is told. */
  finale: FinalScene | null = null;
  /** Levers, plates, bridges, traps and deep water. Comes with the first level that has any. */
  works: WorksView | null = null;
  private readonly clock: THREE.IUniform<number> = { value: 0 };
  /** 0 to 1, from the settings: how strongly the screen reddens and flashes. */
  flashScale = 1;
  fade = 1;
  private readonly frustum = new THREE.Frustum();
  private readonly sight = new THREE.Matrix4();
  private readonly ball = new THREE.Sphere();
  private readonly free = new Map<EnemyKind, EnemyActor[]>();
  /** The figure of each enemy near the picture, and for how many seconds it has not moved. */
  private readonly active = new Map<number, { actor: EnemyActor; kind: EnemyKind; still: number }>();
  private readonly seen = new Set<number>();
  private readonly lamp = new THREE.Vector3();
  private readonly projected = new THREE.Vector3();
  private readonly ray = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -AIM_HEIGHT);
  private readonly icons: Map<string, string>;
  private hurt = 0;
  /** Footsteps and hammer strokes of a boss, for the ears. */
  readonly giant = { steps: 0, strokes: 0 };
  private slow = 0;
  private floats = 0;
  private cold = 0;
  /** Layers whose shaders are ready. */
  private readonly warm = new Set<number>();
  /** Looks that were prepared before anybody has seen them. */
  private readonly expected = new Set<number>();
  /** What the drawn world knows about broken things, and which one that is. */
  private known: { mesh: WorldMesh; brittle: Breakables } | null = null;
  /** The place whose light and air are shown. */
  private place = '';
  private grown = 0;

  /** `icons` holds the painted pictures of all pieces. They outlive a change of the quality. */
  constructor(
    canvas: HTMLCanvasElement,
    library: ModelLibrary,
    quality: Quality,
    icons: Map<string, string>,
  ) {
    this.icons = icons;
    this.stage = new Stage(canvas, library, quality);
  }

  /** Builds everything. The surroundings of the point come first. */
  async load(map: GameMap, field: RoomField, particles: number, x: number, z: number): Promise<void> {
    const { stage } = this;
    this.camera.roomy = roomy(map);
    await stage.load(map, field, x, z);
    const { library, detail } = stage;
    this.hero = new HeroActor(library, detail);
    this.traps = new TrapView(library, detail);
    this.heat = new HeatView(library, detail);
    this.realm = new RealmView(library, stage.look.sculpt, stage.lights);
    this.loot = new LootView(library, detail);
    this.trader = new TraderView(library, detail, stage.lights);
    this.quests = new QuestView(library, stage.look.sculpt, detail, stage.lights);
    this.wonders = new WonderView(library, stage.look.sculpt, stage.lights);
    this.marvels = new MarvelView(library, stage.look.sculpt);
    this.smith = new SmithView(library, stage.look.sculpt, detail);
    this.smith.onStrike = (x, y, z) => this.effects.anvil(x, y, z);
    this.boss = new BossView(library, stage.look.sculpt, detail);
    this.village = new VillageView(library, detail, stage.look.sculpt);
    this.toppling = new Toppling(library, stage.look.sculpt);
    this.carts = new RollingCarts(library, stage.look.sculpt);
    stage.scene.add(
      this.hero.group,
      this.traps.group,
      this.heat.group,
      this.realm.group,
      this.loot.group,
      this.trader.group,
      this.quests.group,
      this.smith.group,
      this.wonders.group,
      this.marvels.group,
      this.boss.group,
      this.village.group,
      this.toppling.group,
      this.carts.group,
      this.debug.mesh,
    );
    const crystal = new THREE.MeshStandardMaterial({
      color: 0x5a2a99,
      emissive: 0x7a2cff,
      emissiveIntensity: 1.6,
      roughness: 0.25,
      metalness: 0,
    });
    this.effects = new Effects(
      library,
      createSculptMaterial(detail),
      crystal,
      stage.lights,
      this.camera,
      particles,
      this.boss,
      this.hero,
    );
    stage.scene.add(this.effects.group);
    this.portraits = new Portraits(stage.renderer, library, detail, stage.scene.environment, this.icons);
    this.people(map);
    this.warmUp(map, field);
  }

  /** Metres above the bed of the water. */
  private float({ field, player: p }: World, dt: number): number {
    const deep = p.swims ? field.waterDepth(p.x, p.z) : 0;
    const goal = p.swims ? Math.max(0.1, deep - (p.dives ? DIVES : FLOATS)) : 0;
    this.floats = lerp(this.floats, goal, damp(p.swims ? 9 : 14, dt));
    const { water } = this.hero;
    water.share += ((p.swims ? 1 : 0) - water.share) * damp(p.swims ? 6 : 12, dt);
    water.under = p.dives;
    if (p.swims) water.y = groundHeight(p.x, p.z) + deep - this.floats + 0.04;
    return this.floats;
  }

  /** Prepares everybody who lives in this map. */
  private people(map: GameMap): void {
    for (const kind of kindsOf(map.look))
      if (!this.free.has(kind))
        this.free.set(
          kind,
          Array.from({ length: poolSize(kind) }, () => this.createActor(kind)),
        );
    if (isFrozen(map)) this.effects.frost.build(this.stage.library, this.stage.detail);
    if (map.look === 4 && !this.effects.jungle.view) {
      const view = new WildView(this.stage.library, this.stage.detail);
      this.effects.jungle.view = view;
      this.stage.scene.add(view.group);
    }
    if (map.look === 5 && !this.effects.tomb.view) {
      const view = new TombView(this.stage.library, this.stage.detail, this.stage.lights);
      this.effects.tomb.view = view;
      this.stage.scene.add(view.group);
    }
    if (map.look === 5) this.callHome();
    if (hasWorks(map) && !this.works) {
      this.works = new WorksView(this.stage.library, this.stage.detail, this.clock);
      this.stage.scene.add(this.works.group);
      // Its shaders are not ready yet, whatever has been drawn before.
      this.warm.clear();
    }
    this.learn();
    this.boss.freeze(isFrozen(map));
    this.effects.fx.enter(map.look ?? 1);
  }

  /**
   * The next stage is one door away. Whoever lives there is prepared now, in the dark in front of the last level,
   * so nobody has to wait between two stages.
   */
  expect(look: number, field: RoomField): void {
    const map = this.stage.shows;
    if (!map || this.expected.has(look) || this.warm.has(look)) return;
    this.expected.add(look);
    const there = { ...map, look: look as GameMap['look'] };
    this.people(there);
    this.warmUp(there, field);
    this.warm.delete(look);
    this.people(map);
  }

  /** The nine souls of the end. They come with the last layer, so their shaders are ready long before. */
  private callHome(): void {
    if (this.effects.home) return;
    this.effects.home = new HomeEffects(this.effects.fx, this.stage.library);
    this.stage.scene.add(this.effects.home.procession.group);
  }

  /** More models have arrived: the hero and the pictures of the bag may use them from now on. */
  learn(): void {
    this.hero.wardrobe.learn();
    this.portraits?.learn();
  }

  /** Builds another map in the background. */
  prepare(map: GameMap, field: RoomField, x = map.start[0], z = map.start[1]): Promise<WorldMesh> {
    return this.stage.prepare(map, field, x, z);
  }

  /** Moves into a map that is ready. */
  enter(map: GameMap, field: RoomField, mesh: WorldMesh): void {
    this.camera.roomy = roomy(map);
    this.stage.show(map, field, mesh);
    this.people(map);
    // Somewhere new. The screen is black now, so this is the time to prepare everything that lives there.
    if (this.warm.has(map.look ?? 1)) this.reset();
    else this.warmUp(map, field);
  }

  /** The hero is suddenly somewhere else. */
  jump(x: number, z: number): void {
    this.camera.snap(x, z);
    this.stage.jump();
  }

  /** Another game or another level: whatever is broken there is broken in the picture as well. */
  private recall({ realm, map, field }: World): void {
    const mesh = this.stage.world;
    if (!realm || !mesh || mesh.id !== map.id) return;
    mesh.dig(field);
    const { brittle } = realm;
    if (this.known?.mesh === mesh && this.known.brittle === brittle) return;
    mesh.restore(brittle.list);
    this.known = { mesh, brittle };
  }

  private createActor(kind: EnemyKind): EnemyActor {
    const actor = createEnemyActor(kind, this.stage.library, this.stage.detail);
    actor.group.visible = false;
    this.stage.scene.add(actor.group);
    return actor;
  }

  /** Shows everything once, so nothing has to be prepared for the first time in the middle of a fight. */
  private warmUp(map: GameMap, field: RoomField): void {
    this.warm.add(map.look ?? 1);
    const world = new World(1, map, field);
    const { x, z } = world.player;
    kindsOf(map.look).forEach((kind, i) => {
      world.spawn(kind, x - 5 + i * 2, z + (i % 2) * 2);
    });
    this.camera.snap(x, z);
    this.update(world, 1, 1 / 60, x, z);
    // Whatever is hidden now will be needed at some point. Drawing it once prepares its shader.
    const hidden: THREE.Object3D[] = [];
    const culled: THREE.Object3D[] = [];
    this.stage.scene.traverse((o) => {
      if (!o.visible) hidden.push(o);
      if (o.frustumCulled) culled.push(o);
    });
    for (const o of hidden) o.visible = true;
    for (const o of culled) o.frustumCulled = false;
    this.stage.render(1 / 60);
    for (const o of hidden) o.visible = false;
    for (const o of culled) o.frustumCulled = true;
    this.portraits.warmUp(world.player);
    this.reset();
  }

  /** Start of a new fight: no traces of the last one. */
  reset(): void {
    for (const [id, a] of this.active) this.release(id, a);
    this.effects.clear();
    this.hero.reset();
    this.trader.reset();
    this.hurt = this.cold = 0;
    this.stage.post.dark.forget();
    this.place = '';
    if (this.camera.focus) this.jump(0, 0);
  }

  private readonly carrier = (id: number): unknown => this.active.get(id)?.actor ?? null;

  private release(id: number, a: { actor: EnemyActor; kind: EnemyKind }): void {
    a.actor.group.visible = false;
    this.free.get(a.kind)?.push(a.actor);
    this.active.delete(id);
  }

  handle(event: SimEvent, world: World): void {
    if (event.type === 'hit') {
      const enemy = world.enemies.find((e) => e.id === event.enemy);
      this.active
        .get(event.enemy)
        ?.actor.hit(event.angle, enemy?.facing ?? 0, event.weight === 'light' ? 9 : 15);
    } else if (event.type === 'playerHurt') {
      this.hero.hurt(event.angle, world.player.facing, event.heavy);
      this.hurt = Math.min(1, this.hurt + (event.heavy ? 0.9 : 0.55));
    }
    if (event.type === 'block') {
      const actor = this.active.get(event.enemy)?.actor;
      if (actor instanceof WardenActor) actor.knock();
    }
    if (event.type === 'smash' && event.broken) {
      const broken = world.realm?.brittle.list.find((b) => b.prop === event.prop);
      if (broken) this.stage.world?.smash(broken);
    }
    if (event.type === 'cart' && this.stage.world) {
      if (event.phase === 'rolls') this.stage.world.show(event.cart, false);
      else if (event.phase === 'crashes')
        this.carts.break(this.stage.world, event.cart, event.x, event.z, event.angle);
    }
    if (event.type === 'trader') this.trader.greet();
    else if (event.type === 'bought' || event.type === 'sold') this.trader.deal();
    this.quests.handle(event);
    this.smith.handle(event);
    this.wonders.handle(event);
    this.marvels.handle(event);
    this.effects.handle(event, world);
  }

  update(world: World, alpha: number, dt: number, aimX: number, aimZ: number): void {
    const p = world.player;
    this.hero.riding = p.state === 'ride' ? (world.works.ride ?? null) : null;
    this.hero.deck = this.hero.riding ? (this.works?.ride.deck ?? 0) : 0;
    this.hero.update(p, alpha, dt);
    // Whoever has nothing below their feet goes down faster and faster.
    this.hero.group.position.y =
      p.state === 'fall'
        ? -FALL * lerp(p.pt, p.t, alpha) ** 2
        : lerp(p.plift, p.lift, alpha) + this.float(world, dt) + this.hero.deck;
    this.effects.heroTrail(this.hero);
    const x = lerp(p.px, p.x, alpha);
    const z = lerp(p.pz, p.z, alpha);
    if (p.state !== 'fall' && !p.swims) this.effects.footstep(this.hero, x, z);
    // Above and in front, so it lights faces and the floor around the hero instead of burning the hood.
    this.stage.lights.hero.position.set(x, 3.7, z + 1.9);
    // In the dark the lantern is all there is.
    this.stage.lights.hero.intensity = 15 + 17 * lerp(world.gloom.pdark, world.gloom.dark, alpha);
    const lead = this.camera.lead;
    if (lead && lead.on > 0.01) {
      // Whoever rides has a lantern in front of them.
      this.stage.lights.hero.position.x += lead.x * 2.6 * lead.on;
      this.stage.lights.hero.position.z += lead.z * 2.6 * lead.on;
      this.stage.lights.hero.intensity += 16 * lead.on;
    }
    this.stage.post.dark.watch(world, this.stage.camera, x, z, this.stage.time.value, dt);
    this.tell(this.finale, p, dt);

    this.effects.lava.begin(dt);
    this.seen.clear();
    this.stage.camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(
      this.sight.multiplyMatrices(this.stage.camera.projectionMatrix, this.stage.camera.matrixWorldInverse),
    );
    const crowd = world.enemies.length > CROWD;
    let shown = 0;
    for (const { actor } of this.active.values()) if (actor.group.visible) shown++;
    const throng = shown > THRONG;
    const { cursed } = this.stage.lights;
    cursed.intensity = 0;
    let steps = 0;
    for (const e of world.enemies) {
      let slot = this.active.get(e.id);
      // The shadow of somebody just outside may still fall into the picture.
      const boss = e.def.role === 'boss';
      const body = 2.6 * e.size;
      this.ball.center.set(e.x, 1.2, e.z);
      this.ball.radius = body + (slot ? FIGURE.leaves : FIGURE.gets);
      // A level has more people than anybody could draw. Without a figure they still walk around.
      if (!boss && !this.frustum.intersectsSphere(this.ball)) continue;
      this.seen.add(e.id);
      if (!slot) {
        const actor = this.free.get(e.def.kind)?.pop() ?? this.createActor(e.def.kind);
        slot = { actor, kind: e.def.kind, still: 0 };
        actor.begin(e);
        actor.group.visible = true;
        this.active.set(e.id, slot);
      }
      const { actor } = slot;
      const { trail } = actor;
      if (actor instanceof ColossusActor && e instanceof Colossus) {
        actor.watch(x, z);
        actor.carry(e);
      }
      this.ball.radius = body;
      actor.group.visible = boss || this.frustum.intersectsSphere(this.ball);
      slot.still += dt;
      this.ball.radius += UNSEEN.far;
      if (slot.still < UNSEEN.every && !actor.group.visible && !this.frustum.intersectsSphere(this.ball))
        continue;
      actor.update(e, alpha, slot.still);
      slot.still = 0;
      actor.group.position.y = e.fell ? -FALL * e.t ** 2 : 0;
      actor.look.simple = crowd && !boss;
      actor.look.throng = throng;
      if (world.map.look === 5) {
        const shine = this.effects.tomb.follow(e, actor, dt, this.lamp);
        if (shine > cursed.intensity) {
          cursed.color.setHex(0x8a50ff);
          cursed.position.set(this.lamp.x, this.lamp.y + 0.2, this.lamp.z + 0.4);
          cursed.intensity = shine;
        }
      }
      if (actor instanceof PowderManActor && actor.burning) this.effects.fuse(actor.fuse, dt);
      else if (actor instanceof RatActor && actor.fused && e.state !== 'dead')
        this.effects.fuse(actor.fuse, dt);
      else if (actor instanceof DrillerActor && actor.power > 0.5)
        this.effects.drill(actor.point, actor.power, e.state === 'attack', dt);
      if (actor instanceof LanternBearerActor && e.state !== 'dead' && e.state !== 'spawn') {
        this.effects.soul(actor.light);
        cursed.color.setHex(0x9440ff);
        cursed.position.set(actor.light.x, actor.light.y + 0.2, actor.light.z + 0.4);
        cursed.intensity = e.state === 'windup' ? 30 : 17;
      }
      if (actor instanceof WraithActor && e.state !== 'dead') {
        cursed.color.setHex(0x58b4ff);
        cursed.position.set(actor.palms.x, actor.palms.y + 0.2, actor.palms.z + 0.4);
        cursed.intensity = 9 + actor.power * 18;
      } else if (actor instanceof GolemActor && e.state !== 'dead' && e.plates <= 0)
        this.effects.heart(actor.heart, dt);
      else if (actor instanceof HunterActor && actor.aim > 0.1) this.effects.aim(actor.muzzle, actor.aim);
      const fire = e.def.hot ? this.effects.lava.bodies.show(actor, e, dt, this.lamp) : 0;
      // Many burn, but there is only one lamp for them: the brightest gets it.
      if (fire > cursed.intensity) {
        cursed.color.setHex(0xff7a28);
        cursed.position.copy(this.lamp);
        cursed.intensity = fire;
      }
      if (actor instanceof ForemanActor) {
        cursed.color.setHex(0x9440ff);
        steps = actor.animator.footfalls;
        if (actor.strokes !== this.giant.strokes) {
          this.giant.strokes = actor.strokes;
          this.effects.boss.stroke(e.x, e.z, e.facing);
        }
        cursed.position.set(e.x, 2.9, e.z + 0.9);
        cursed.intensity = actor.glow;
      } else if (actor instanceof ColossusActor && e instanceof Colossus) {
        this.effects.boss.colossus.follow(e, actor, dt);
        cursed.color.setHex(0xff7a30);
        cursed.position.set(actor.cores[1].x, Math.max(1.6, actor.cores[1].y * 0.7), actor.cores[1].z + 2.4);
        cursed.intensity = actor.glow;
      } else if (actor instanceof AncientActor && e instanceof AncientRoot) {
        this.effects.boss.ancient.follow(e, actor, dt);
        actor.material.u.uGhost.value = behind(p, e.x, e.z);
        cursed.color.setHex(0xff4a90);
        cursed.position.set(actor.heart.x, actor.heart.y + 1.3, actor.heart.z + 0.7);
        cursed.intensity = actor.glow;
      } else if (actor instanceof GravediggerActor && e instanceof Gravedigger) {
        const { digger } = this.effects.boss;
        steps = actor.animator.footfalls;
        digger.follow(e, actor, dt);
        const { x, y, z, w } = digger.lamp;
        cursed.color.setHex(0xffa858);
        cursed.position.set(x, Math.max(1, y + 0.35), z + 0.35);
        // In the last phase it is the only light there is.
        cursed.intensity = w * (e.phase === 2 ? 40 : 20);
      } else if (actor instanceof UnquietActor && e instanceof UnquietOne) {
        this.effects.boss.unquiet.follow(e, actor, dt);
        const outside = e.husk !== null;
        const at = outside ? actor.spirit.heart : actor.lamp.lamp;
        // His lamp is the last warm light of the tomb. What comes out of him is not warm.
        cursed.color.setHex(outside ? 0x8a58ff : 0xffb070);
        cursed.position.set(at.x, Math.max(1.2, at.y + 0.3), at.z + 0.5);
        cursed.intensity = actor.glow;
      } else if (actor instanceof EchoActor) {
        if (actor.glow > cursed.intensity) {
          cursed.color.setHex(0x9a6cff);
          cursed.position.set(e.x, 2.4, e.z + 1);
          cursed.intensity = actor.glow;
        }
      } else if (actor instanceof RootPartActor)
        actor.material.u.uGhost.value = behind(p, actor.hole.x, actor.hole.z);
      else if (actor instanceof WardenActor) {
        const { warden } = this.effects.boss;
        warden.follow(world, e, actor, alpha, dt);
        cursed.color.setHex(0x68bcff);
        if (e instanceof FrostWarden && e.beam.on) {
          cursed.position.copy(warden.touch);
          cursed.intensity = 34;
        } else {
          cursed.position.set(actor.heart.x, 2.5, actor.heart.z + 1);
          cursed.intensity = actor.glow + actor.charge * 16;
        }
      }
      if (trail)
        this.effects.enemyTrail(e.id, e.state === 'attack' || (e.state === 'recover' && e.t < 0.05), trail);
    }
    for (const [id, a] of this.active) if (!this.seen.has(id)) this.release(id, a);
    const lamp = this.finale && this.effects.home?.procession.lamp;
    if (lamp && lamp.w > 0) {
      cursed.color.setHex(0xffb468);
      cursed.position.set(lamp.x, lamp.y + 0.1, lamp.z);
      cursed.intensity = 7 * lamp.w;
    }

    this.recall(world);
    this.toppling.update(world);
    this.carts.update(world, this.stage.world, alpha, dt);
    this.traps.update(world, alpha, dt);
    this.heat.update(world, dt);
    this.realm.update(world, dt);
    this.trader.update(world, dt);
    this.quests.update(world, this.carrier, dt);
    this.smith.update(world, dt);
    this.wonders.update(world, dt);
    this.marvels.update(world, dt);
    this.clock.value += dt;
    if (this.works) this.works.group.visible = hasWorks(world.map);
    if (this.works?.group.visible) {
      this.works.update(world, alpha, dt);
      for (const part of world.works.parts)
        if (part.spot.kind === 'brazier') this.stage.lights.setHollow(part.id, part.on);
      this.effects.hearths = this.works.fires;
    } else if (this.effects.hearths.length > 0) this.effects.hearths = [];
    const freed = this.works?.lamp;
    const soul = freed && freed.w > this.quests.lamp.w ? freed : this.quests.lamp;
    // A soul only shines where no enemy needs the light.
    if (soul.w > 0 && cursed.intensity === 0) {
      cursed.color.copy(this.quests.lampColor);
      // Whoever cowers close to the ground would be a white blot under a lamp that hangs so low.
      const low = soul === freed ? 1.3 : 0.4;
      cursed.position.set(soul.x, soul.y + low, soul.z + 0.5);
      cursed.intensity = (soul === freed ? 6 : 10) * soul.w;
    }
    this.village.update(world, dt, this.camera.focus);
    this.effects.beams.begin(dt);
    this.loot.update(world, this.effects.beams, this.stage.time.value);
    this.boss.update(world, this.effects.beams, dt);
    this.giant.steps = steps;
    this.effects.boss.update(world, steps, dt);
    this.breathe(world);
    this.effects.update(world, this.hero, this.traps, alpha, dt);
    this.effects.beams.end();
    if (this.debug.mesh.visible) this.debug.update(world);
    this.camera.drawn =
      world.realm?.bosses.find((b) => b.phase === 'intro')?.spot ?? world.prologue?.speaker ?? null;
    const fight = world.realm?.bosses.find((b) => b.active);
    // The camera stays until the last of a large boss is gone.
    this.camera.stand = this.hallOf(
      fight ?? world.realm?.bosses.find((b) => b.phase === 'won' && (b.body?.t ?? 9) < WITHERS),
    );
    // A giant is seen as a whole from the first moment. For everybody else the camera leans over.
    if (this.camera.stand) this.camera.drawn = null;
    this.camera.foe = !this.camera.stand && fight && fight.phase !== 'intro' ? fight.body : null;
    this.camera.lead = world.works.rides.length > 0 ? (this.works?.ride.lead ?? null) : null;
    this.camera.update(this.stage, x, z, aimX, aimZ, dt);
    this.stage.spy(SPYHOLE.value, x, z);
    tread(world, x, z);
    this.hurt = Math.max(0, this.hurt - dt * 2.2);
    const share = p.health / p.maxHealth;
    this.stage.post.set('uHurt', this.hurt * this.flashScale);
    this.stage.post.set('uLow', share < 0.35 ? (0.35 - share) / 0.35 : 0);
    this.cold += (p.chill.value - this.cold) * Math.min(1, dt * (p.chill.frozen > 0 ? 14 : 6));
    this.stage.post.set('uFrost', this.cold);
    const { beyond } = this.marvels;
    this.stage.post.set('uBeyond', beyond);
    this.hero.material.u.uVeil.value = Math.max(p.hidden * 0.72, beyond * 0.2);
    this.hero.material.u.uAura.value.setRGB(0.42, 0.72, 1.5).multiplyScalar(beyond);
    this.hero.material.u.uFrost.value = this.cold * (p.chill.frozen > 0 ? 0.95 : 0.6);
    this.stage.post.set('uFade', this.fade);
    this.slow += ((world.slow > 0 ? 1 : 0) - this.slow) * Math.min(1, dt * 9);
    this.stage.post.set('uSlow', this.slow);
  }

  /** The last scene: the light that goes out, those who go home, and the morning. */
  private tell(scene: FinalScene | null, hero: { x: number; z: number }, dt: number): void {
    const { stage, village } = this;
    const { lights, post, atmosphere } = stage;
    this.hero.group.visible = !scene?.alone;
    const { x, z } = scene?.plan.calm ?? NOWHERE;
    post.dark.calm(stage.camera, x, z, scene?.calm ?? 0);
    lights.setDawn(scene?.dawn ?? 0);
    lights.setCalm(x, z, scene?.calm ?? 0);
    atmosphere.setDawn(scene?.dawn ?? 0);
    post.set('uDawn', scene?.dawn ?? 0);
    if (scene) this.callHome();
    this.effects.home?.update(scene, dt);
    if (!scene) return;
    if (scene.alone) lights.hero.intensity = 0;
    const { procession } = this.effects.home ?? {};
    if (!procession || scene.part !== 'village') return;
    // Whoever has waited sees nobody else.
    const [father, mats] = procession.at;
    if (!scene.alone) {
      for (const id of ['lene', 'karin', 'odo'] as const) village.watch(id, hero);
      return;
    }
    village.watch('lene', father.w > 0.05 ? father : null, scene.t > HUMS);
    village.watch('karin', mats.w > 0.05 ? mats : null, mats.w > 0.05 && scene.t > MEETS);
    village.watch('odo', father.w > 0.05 ? father : null);
  }

  private hallOf(fight: BossFight | undefined): CameraRig['stand'] {
    if (!fight) return null;
    const { spot } = fight;
    if (spot.lake) {
      const [x0, z0, x1, z1] = spot.hall;
      return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, view: WIDE.giant };
    }
    if (spot.kind === 'unquietOne') {
      const [x0, z0, x1, z1] = spot.hall;
      return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, view: WIDE.middle };
    }
    return spot.kind === 'ancientRoot' ? { x: spot.x, z: spot.z, view: WIDE.middle } : null;
  }

  /** Every place has its own light and air. They change slowly while walking. */
  private breathe(world: World): void {
    const place = world.realm?.place;
    const rage = world.realm?.bosses.find((b) => b.active)?.body?.phase ?? 0;
    const id = `${place?.id ?? world.map.id}${rage}`;
    const { growth } = world.map;
    // Where another stage grows in, its light comes along step by step.
    const grown = growth ? Math.round(this.stage.breathe(world.player.x, world.player.z) * 24) / 24 : 0;
    if (id === this.place && grown === this.grown) return;
    const own = place?.mood ?? world.map.village?.mood ?? PLAIN_MOOD;
    const mood = {
      ...(growth?.visits ? blended(own, GROWTH[growth.kind].air, grown * 0.75) : own),
      ...RAGE[rage],
    };
    const now = this.place === '';
    this.grown = grown;
    this.stage.lights.setMood(mood, now);
    this.stage.atmosphere.setMist(mood.mist, now);
    this.place = id;
  }

  render(dt: number): void {
    this.stage.render(dt);
  }

  /** Where on the floor the mouse points. Coordinates from -1 to 1. */
  aim(ndcX: number, ndcY: number, out: THREE.Vector3): void {
    this.stage.camera.updateMatrixWorld();
    this.ray.setFromCamera(this.pointer.set(ndcX, ndcY), this.stage.camera);
    this.ray.ray.intersectPlane(this.aimPlane, out);
  }

  /** Screen position of a point in the room, in CSS pixels. */
  project(x: number, y: number, z: number): THREE.Vector3 {
    const v = this.projected.set(x, y + groundHeight(x, z), z).project(this.stage.camera);
    v.x = (v.x * 0.5 + 0.5) * window.innerWidth;
    v.y = (0.5 - v.y * 0.5) * window.innerHeight;
    return v;
  }

  dispose(): void {
    this.stage.dispose();
  }
}
