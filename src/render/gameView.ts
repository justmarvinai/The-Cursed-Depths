import * as THREE from 'three';
import { ENEMY_KINDS, type EnemyKind } from '../content/enemies.ts';
import type { RoomTemplate } from '../content/rooms.ts';
import { lerp } from '../shared/math.ts';
import type { SimEvent } from '../sim/core/events.ts';
import type { RoomField } from '../sim/room/field.ts';
import { World } from '../sim/world.ts';
import { CameraRig } from './cameraRig.ts';
import { createEnemyActor, poolSize } from './characters/enemyActors.ts';
import type { EnemyActor } from './characters/enemyLook.ts';
import { HeroActor } from './characters/heroActor.ts';
import { LanternBearerActor, PowderManActor } from './characters/humanEnemy.ts';
import { DebugShapes } from './debugShapes.ts';
import { Effects } from './fx/effects.ts';
import { createSculptMaterial } from './materials/sculptMaterial.ts';
import type { ModelLibrary } from './models/library.ts';
import type { Quality } from './quality.ts';
import { type BuiltRoom, groundHeight } from './scene/roomMesh.ts';
import { TrapView } from './scene/trapView.ts';
import { Stage } from './stage.ts';

/** Height at which the mouse is read: chest level feels right from this camera. */
const AIM_HEIGHT = 0.75;

/** Draws one simulated world: actors, effects and camera. It never changes the simulation. */
export class GameView {
  readonly stage: Stage;
  readonly camera = new CameraRig();
  readonly debug = new DebugShapes();
  hero!: HeroActor;
  effects!: Effects;
  traps!: TrapView;
  /** 0 to 1, from the settings: how strongly the screen reddens and flashes. */
  flashScale = 1;
  fade = 1;
  private readonly free: Record<EnemyKind, EnemyActor[]> = {
    rat: [],
    miner: [],
    bat: [],
    powder: [],
    guard: [],
    lantern: [],
  };
  private readonly active = new Map<number, { actor: EnemyActor; kind: EnemyKind }>();
  private readonly seen = new Set<number>();
  private readonly projected = new THREE.Vector3();
  private readonly ray = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -AIM_HEIGHT);
  private hurt = 0;

  constructor(canvas: HTMLCanvasElement, library: ModelLibrary, quality: Quality) {
    this.stage = new Stage(canvas, library, quality);
  }

  async load(template: RoomTemplate, field: RoomField, particles: number): Promise<void> {
    const { stage } = this;
    await stage.load(template, field);
    const { library, detail } = stage;
    this.hero = new HeroActor(library, detail);
    this.traps = new TrapView(library, detail);
    stage.scene.add(this.hero.group, this.traps.group, this.debug.mesh);
    for (const kind of ENEMY_KINDS)
      for (let i = 0; i < poolSize(kind); i++) this.free[kind].push(this.createActor(kind));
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
    );
    stage.scene.add(this.effects.group);
    this.warmUp(template, field);
  }

  /** Builds another room in the background. */
  prepare(template: RoomTemplate, field: RoomField): Promise<BuiltRoom> {
    return this.stage.prepare(template, field);
  }

  /** Moves into a room that is ready. */
  enter(template: RoomTemplate, room: BuiltRoom): void {
    this.stage.show(template, room);
    this.reset();
  }

  private createActor(kind: EnemyKind): EnemyActor {
    const actor = createEnemyActor(kind, this.stage.library, this.stage.detail);
    actor.group.visible = false;
    this.stage.scene.add(actor.group);
    return actor;
  }

  /** Shows everything once, so nothing has to be prepared for the first time in the middle of a fight. */
  private warmUp(template: RoomTemplate, field: RoomField): void {
    const world = new World(1, template, field);
    ENEMY_KINDS.forEach((kind, i) => {
      world.spawn(kind, -5 + i * 2, (i % 2) * 2);
    });
    this.effects.handle({ type: 'swing', attack: 'slash', weight: 'light', x: 0, z: 0, facing: 0 }, world);
    this.effects.handle(
      {
        type: 'hit',
        enemy: 1,
        kind: 'miner',
        x: 1,
        z: 1,
        angle: 0,
        amount: 1,
        crit: true,
        weight: 'heavy',
        killed: true,
        elite: false,
        by: 'player',
        element: null,
        shielded: false,
      },
      world,
    );
    this.effects.handle({ type: 'blast', kind: 'keg', x: 0, z: 0, radius: 2 }, world);
    this.camera.snap(0, 0);
    this.update(world, 1, 1 / 60, 0, 0);
    this.traps.showSamples();
    this.stage.render(1 / 60);
    this.reset();
  }

  /** Start of a new fight: no traces of the last one. */
  reset(): void {
    for (const [id, a] of this.active) this.release(id, a);
    this.effects.clear();
    this.hero.reset();
    this.hurt = 0;
    if (this.camera.focus) this.camera.snap(0, 0);
  }

  private release(id: number, a: { actor: EnemyActor; kind: EnemyKind }): void {
    a.actor.group.visible = false;
    this.free[a.kind].push(a.actor);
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
    this.effects.handle(event, world);
  }

  update(world: World, alpha: number, dt: number, aimX: number, aimZ: number): void {
    const p = world.player;
    this.hero.update(p, alpha, dt);
    this.effects.heroTrail(this.hero);
    const x = lerp(p.px, p.x, alpha);
    const z = lerp(p.pz, p.z, alpha);
    this.effects.footstep(this.hero, x, z);
    // Above and in front, so it lights faces and the floor around the hero instead of burning the hood.
    this.stage.lights.hero.position.set(x, 3.7, z + 1.9);

    this.seen.clear();
    const { cursed } = this.stage.lights;
    cursed.intensity = 0;
    for (const e of world.enemies) {
      this.seen.add(e.id);
      let slot = this.active.get(e.id);
      if (!slot) {
        const actor = this.free[e.def.kind].pop() ?? this.createActor(e.def.kind);
        slot = { actor, kind: e.def.kind };
        actor.begin(e);
        actor.group.visible = true;
        this.active.set(e.id, slot);
      }
      const { actor } = slot;
      actor.update(e, alpha, dt);
      if (actor instanceof PowderManActor && actor.burning) this.effects.fuse(actor.fuse, dt);
      if (actor instanceof LanternBearerActor && e.state !== 'dead' && e.state !== 'spawn') {
        this.effects.soul(actor.light);
        cursed.position.set(actor.light.x, actor.light.y + 0.2, actor.light.z + 0.4);
        cursed.intensity = e.state === 'windup' ? 30 : 17;
      }
      if (actor.trail)
        this.effects.enemyTrail(
          e.id,
          e.state === 'attack' || (e.state === 'recover' && e.t < 0.05),
          actor.trail,
        );
    }
    for (const [id, a] of this.active) if (!this.seen.has(id)) this.release(id, a);

    this.traps.update(world, alpha, dt);
    this.effects.update(world, this.hero, this.traps, alpha, dt);
    if (this.debug.mesh.visible) this.debug.update(world);
    this.camera.update(this.stage, x, z, aimX, aimZ, dt);
    this.hurt = Math.max(0, this.hurt - dt * 2.2);
    const share = p.health / p.maxHealth;
    this.stage.post.set('uHurt', this.hurt * this.flashScale);
    this.stage.post.set('uLow', share < 0.35 ? (0.35 - share) / 0.35 : 0);
    this.stage.post.set('uFade', this.fade);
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
