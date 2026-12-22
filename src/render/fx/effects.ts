import * as THREE from 'three';
import { ENEMIES } from '../../content/enemies.ts';
import { dirX, dirZ } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import type { World } from '../../sim/world.ts';
import type { CameraRig } from '../cameraRig.ts';
import type { HeroActor } from '../characters/heroActor.ts';
import type { WeaponSample } from '../characters/placement.ts';
import type { ModelLibrary } from '../models/library.ts';
import type { RoomLights } from '../scene/lights.ts';
import { Debris } from './debris.ts';
import { Ghosts } from './ghosts.ts';
import { GroundMarks, MARK } from './groundMarks.ts';
import { type ParticleSpec, Particles, SHAPE } from './particles.ts';
import { SwordTrail } from './swordTrail.ts';

type Rgb = readonly [number, number, number];
const STEEL: Rgb = [5.5, 2.9, 1.1];
const CURSE: Rgb = [1.5, 0.4, 3.4];
const HEAL: Rgb = [0.4, 2.4, 0.7];
const PALE: Rgb = [0.9, 1.3, 2.4];
const DUST: Rgb = [0.17, 0.145, 0.125];
const SOOT: Rgb = [0.05, 0.035, 0.065];
const DANGER = 0xff3a12;

const r = (a: number, b: number): number => a + Math.random() * (b - a);

/** Turns what happens in the simulation into light, sparks, dust and shaking. */
export class Effects {
  readonly group = new THREE.Group();
  readonly marks = new GroundMarks();
  readonly glow: Particles;
  readonly solid: Particles;
  private readonly debris: Debris;
  private readonly shards: Debris;
  private readonly trail = new SwordTrail();
  private readonly enemyTrails = [new SwordTrail(), new SwordTrail()];
  private readonly trailOwners = [-1, -1];
  private readonly ghosts: Ghosts;
  private readonly lights: RoomLights;
  private readonly camera: CameraRig;
  private readonly amount: number;
  private readonly spec: ParticleSpec = {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 1,
    size: 0.1,
    grow: 1,
    color: STEEL,
    alpha: 1,
    gravity: 0,
    drag: 0,
    shape: 0,
    streak: 0,
    bounce: 0,
  };
  private freshSwing = false;
  private ghostTimer = 0;
  private steps = 0;
  private emberTimer = 0;

  constructor(
    library: ModelLibrary,
    material: THREE.Material,
    crystal: THREE.Material,
    lights: RoomLights,
    camera: CameraRig,
    amount: number,
  ) {
    this.lights = lights;
    this.camera = camera;
    this.amount = amount;
    this.glow = new Particles(900, true);
    this.solid = new Particles(320, false);
    this.debris = new Debris(library.get('pebbleA').geometry, material);
    this.shards = new Debris(new THREE.OctahedronGeometry(0.11, 0).scale(0.55, 1.5, 0.55), crystal);
    this.ghosts = new Ghosts(library.get('hero'));
    this.group.add(
      this.marks.group,
      this.glow.mesh,
      this.solid.mesh,
      this.debris.mesh,
      this.shards.mesh,
      this.trail.mesh,
      this.ghosts.group,
    );
    for (const t of this.enemyTrails) this.group.add(t.mesh);
  }

  clear(): void {
    this.lights.clear();
    this.marks.clear();
    this.glow.clear();
    this.solid.clear();
    this.debris.clear();
    this.shards.clear();
    this.trail.clear();
    for (const t of this.enemyTrails) t.clear();
  }

  // ---- Building blocks

  private sparks(
    x: number,
    y: number,
    z: number,
    angle: number,
    spread: number,
    count: number,
    speed: number,
    color: Rgb,
  ): void {
    const s = this.spec;
    for (let i = 0; i < count * this.amount; i++) {
      const a = angle + r(-spread, spread);
      const v = speed * r(0.25, 1);
      Object.assign(s, {
        x,
        y,
        z,
        vx: dirX(a) * v,
        vy: r(0.2, 1) * speed * 0.5,
        vz: dirZ(a) * v,
        life: r(0.16, 0.42),
        size: r(0.018, 0.04),
        grow: 0.4,
        color,
        alpha: 1,
        gravity: 15,
        drag: 2.4,
        shape: SHAPE.spark,
        streak: 0.035,
        bounce: 0.35,
      });
      this.glow.emit(s);
    }
  }

  private dust(
    x: number,
    y: number,
    z: number,
    count: number,
    radius: number,
    speed: number,
    size: number,
    color: Rgb = DUST,
    alpha = 0.4,
    life = 0.9,
  ): void {
    const s = this.spec;
    for (let i = 0; i < count * this.amount; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * radius;
      Object.assign(s, {
        x: x + dirX(a) * d,
        y: y + r(0, 0.2),
        z: z + dirZ(a) * d,
        vx: dirX(a) * speed * r(0.4, 1),
        vy: r(0.1, 0.6),
        vz: dirZ(a) * speed * r(0.4, 1),
        life: life * r(0.6, 1.2),
        size: size * r(0.6, 1.2),
        grow: 2.3,
        color,
        alpha: alpha * r(0.6, 1),
        gravity: -0.15,
        drag: 2.6,
        shape: SHAPE.smoke,
        streak: 0,
        bounce: 0,
      });
      this.solid.emit(s);
    }
  }

  private motes(
    x: number,
    y: number,
    z: number,
    count: number,
    radius: number,
    rise: number,
    color: Rgb,
    life = 1.1,
    size = 0.05,
  ): void {
    const s = this.spec;
    for (let i = 0; i < count * this.amount; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * radius;
      Object.assign(s, {
        x: x + dirX(a) * d,
        y: y + r(0, 0.7),
        z: z + dirZ(a) * d,
        vx: r(-0.5, 0.5),
        vy: rise * r(0.4, 1.2),
        vz: r(-0.5, 0.5),
        life: life * r(0.5, 1.2),
        size: size * r(0.5, 1.3),
        grow: 0.2,
        color,
        alpha: r(0.5, 1),
        gravity: -0.6,
        drag: 1,
        shape: SHAPE.dot,
        streak: 0,
        bounce: 0,
      });
      this.glow.emit(s);
    }
  }

  private flare(x: number, y: number, z: number, size: number, color: Rgb, life: number, alpha = 0.8): void {
    this.glow.emit(
      Object.assign(this.spec, {
        x,
        y,
        z,
        vx: 0,
        vy: 0,
        vz: 0,
        life,
        size,
        grow: 1.5,
        color,
        alpha,
        gravity: 0,
        drag: 0,
        shape: SHAPE.dot,
        streak: 0,
        bounce: 0,
      }),
    );
  }

  private chunks(
    target: Debris,
    x: number,
    y: number,
    z: number,
    angle: number,
    count: number,
    speed: number,
    size: number,
  ): void {
    for (let i = 0; i < count * Math.min(1, this.amount); i++) {
      const a = angle + r(-1.1, 1.1);
      const v = speed * r(0.3, 1);
      target.emit(
        x + r(-0.15, 0.15),
        y,
        z + r(-0.15, 0.15),
        dirX(a) * v,
        r(1.6, 4.6),
        dirZ(a) * v,
        size * r(0.6, 1.5),
        r(0.9, 1.9),
      );
    }
  }

  // ---- Reactions

  handle(e: SimEvent, world: World): void {
    switch (e.type) {
      case 'swing': {
        this.freshSwing = true;
        const heavy = e.weight === 'heavy';
        this.trail.start(
          heavy ? 0xffe2b0 : e.weight === 'finisher' ? 0xf4ecff : 0xcfe0ff,
          heavy ? 1.7 : e.weight === 'finisher' ? 1.35 : 1,
        );
        if (heavy) {
          this.camera.kick(e.facing, 0.12);
          this.dust(e.x, 0.05, e.z, 6, 0.5, 2.2, 0.3);
        } else this.camera.kick(e.facing, 0.03);
        break;
      }
      case 'heavyWindup':
        this.marks.add(MARK.ring, e.x, e.z, 1.1, e.duration, 0x9db8ff, { power: 0.35 });
        break;
      case 'hit':
        this.hit(e);
        break;
      case 'dash':
        this.dust(e.x, 0.05, e.z, 9, 0.35, 1.8, 0.32, DUST, 0.5, 0.7);
        this.ghostTimer = 0;
        break;
      case 'dodge':
        this.marks.add(MARK.ring, e.x, e.z, 1.7, 0.45, 0x9cc4ff, { power: 1.4 });
        this.motes(e.x, 0.6, e.z, 14, 0.5, 1.2, PALE, 0.6);
        this.lights.flash(e.x, 1.4, e.z, 0x8fb4ff, 14, 0.25);
        break;
      case 'playerHurt':
        this.sparks(e.x, 1.25, e.z, e.angle, 0.9, e.heavy ? 22 : 12, 6, [3.4, 0.35, 0.2]);
        this.lights.flash(e.x, 1.6, e.z, 0xff4020, e.heavy ? 26 : 15, 0.22);
        this.camera.shake(e.heavy ? 0.75 : 0.45);
        this.camera.kick(e.angle, e.heavy ? 0.4 : 0.22);
        if (e.killed) this.dust(e.x, 0.1, e.z, 12, 0.7, 1.2, 0.5);
        break;
      case 'heal':
        this.motes(e.x, 0.2, e.z, 24, 0.55, 1.6, HEAL, 1.1, 0.055);
        this.lights.flash(e.x, 1, e.z, 0x50ff80, 9, 0.6);
        break;
      case 'spawn': {
        const size = e.kind === 'miner' ? 1.5 : 0.95;
        this.marks.add(MARK.curse, e.x, e.z, size, e.duration + 0.5, 0x8a34ff, { power: 1.2 });
        this.dust(e.x, 0.05, e.z, e.kind === 'miner' ? 12 : 6, size * 0.45, 1, 0.42, DUST, 0.5, 1.2);
        this.chunks(this.debris, e.x, 0.15, e.z, Math.random() * 6, e.kind === 'miner' ? 7 : 3, 2, 0.6);
        this.lights.flash(e.x, 0.8, e.z, 0x7a2cff, 11, e.duration);
        break;
      }
      case 'windup':
        this.windup(e, world);
        break;
      case 'strike':
        this.strike(e);
        break;
      case 'stagger':
        this.marks.cancel(e.enemy);
        this.sparks(e.x, 1.2, e.z, Math.random() * 6, 3, 8, 4, PALE);
        break;
    }
  }

  private hit(e: Extract<SimEvent, { type: 'hit' }>): void {
    const small = e.kind === 'rat';
    const y = small ? 0.45 : 1.25;
    const power = e.weight === 'heavy' ? 1.8 : e.weight === 'finisher' ? 1.4 : 1;
    const x = e.x - dirX(e.angle) * 0.25;
    const z = e.z - dirZ(e.angle) * 0.25;
    this.flare(x, y, z, (small ? 0.3 : 0.4) * power, [1.7, 1.3, 0.95], 0.09, 0.7);
    this.sparks(x, y, z, e.angle, 0.75, 13 * power, 9 * power, STEEL);
    this.sparks(x, y, z, e.angle, 1.2, 9 * power, 6, CURSE);
    this.dust(x, y - 0.2, z, 3 * power, 0.2, 1.3, 0.34, SOOT, 0.5, 0.6);
    this.lights.flash(x, y + 0.4, z, e.crit ? 0xffd890 : 0xffb070, (small ? 8 : 12) * power, 0.16);
    this.camera.shake(0.16 * power + (e.crit ? 0.12 : 0));
    this.camera.kick(e.angle, 0.07 * power);
    if (e.weight !== 'light' || e.crit) {
      this.marks.add(MARK.ring, e.x, e.z, 1.5 * power, 0.32, 0xffc890, { power: 0.8 });
      this.camera.hit(0.018 * power);
    }
    if (e.weight === 'heavy') this.chunks(this.debris, e.x, 0.3, e.z, e.angle, 5, 5, 0.6);
    if (!e.killed) return;
    this.marks.cancel(e.enemy);
    this.chunks(this.shards, e.x, y, e.z, e.angle, small ? 4 : 9, 5.5, small ? 0.7 : 1);
    this.motes(e.x, small ? 0.2 : 0.6, e.z, small ? 12 : 26, small ? 0.3 : 0.5, 2, CURSE, 1.3, 0.06);
    this.sparks(e.x, y, e.z, e.angle, 1.5, small ? 10 : 22, 8, CURSE);
    this.marks.add(MARK.burst, e.x, e.z, small ? 1.1 : 1.9, 0.5, 0x8030ff, { power: 0.9 });
    this.marks.add(
      MARK.ash,
      e.x + dirX(e.angle) * 0.7,
      e.z + dirZ(e.angle) * 0.7,
      small ? 0.75 : 1.35,
      26,
      0x1c1418,
    );
    this.lights.flash(e.x, 1, e.z, 0x8a3cff, small ? 12 : 22, 0.4);
    this.camera.shake(small ? 0.08 : 0.2);
  }

  private windup(e: Extract<SimEvent, { type: 'windup' }>, world: World): void {
    const enemy = world.enemies.find((n) => n.id === e.enemy);
    const attack = ENEMIES[e.kind].attacks.find((a) => a.id === e.attack);
    if (!enemy || !attack) return;
    if (e.heavy) {
      this.marks.add(MARK.sector, e.x, e.z, attack.reach + attack.lunge, e.duration, DANGER, {
        angle: enemy.facing,
        arc: attack.arc,
        owner: e.enemy,
        power: 1.15,
      });
    }
    const y = e.kind === 'rat' ? 0.55 : 1.95;
    this.flare(
      e.x + dirX(enemy.facing) * 0.3,
      y,
      e.z + dirZ(enemy.facing) * 0.3,
      e.heavy ? 0.42 : 0.28,
      [3, 0.7, 0.3],
      0.2,
      0.9,
    );
  }

  private strike(e: Extract<SimEvent, { type: 'strike' }>): void {
    if (e.heavy) {
      const x = e.x + dirX(e.facing) * 1.75;
      const z = e.z + dirZ(e.facing) * 1.75;
      this.marks.add(MARK.crack, x, z, 1.05, 9, 0x0c090b, { power: 1 });
      this.marks.add(MARK.ring, x, z, 1.6, 0.35, 0xff9050, { power: 0.8 });
      this.dust(x, 0.05, z, 12, 0.35, 2.6, 0.4, DUST, 0.55, 0.9);
      this.sparks(x, 0.15, z, e.facing, 2.4, 14, 6, STEEL);
      this.chunks(this.debris, x, 0.15, z, e.facing, 9, 3.4, 0.65);
      this.lights.flash(x, 0.7, z, 0xff8840, 13, 0.2);
      this.camera.shake(0.3);
    } else if (e.kind === 'miner') {
      const i = this.trailOwners[0] === -1 ? 0 : 1;
      this.trailOwners[i] = e.enemy;
      this.enemyTrails[i].start(0xff6a3a, 0.9);
    } else this.dust(e.x, 0.05, e.z, 4, 0.2, 1.2, 0.24, DUST, 0.4, 0.5);
  }

  // ---- Every frame

  heroTrail(hero: HeroActor): void {
    this.trail.add(hero.trail, hero.trailCount, this.freshSwing);
    if (hero.trailCount > 0) this.freshSwing = false;
  }

  /** The enemy's weapon leaves a red arc while it is dangerous. */
  enemyTrail(id: number, active: boolean, sample: WeaponSample): void {
    const i = this.trailOwners.indexOf(id);
    if (i < 0) return;
    if (active) this.enemyTrails[i].add([sample], 1, false);
    else this.trailOwners[i] = -1;
  }

  footstep(hero: HeroActor, x: number, z: number): void {
    if (hero.animator.footfalls === this.steps) return;
    this.steps = hero.animator.footfalls;
    this.dust(x, 0.03, z, 2, 0.12, 0.5, 0.17, DUST, 0.3, 0.55);
  }

  update(world: World, hero: HeroActor, dt: number): void {
    for (const e of world.enemies) if (e.state === 'windup') this.marks.follow(e.id, e.x, e.z, e.facing);
    if (world.player.state === 'dash') {
      this.ghostTimer -= dt;
      if (this.ghostTimer <= 0) {
        this.ghosts.leave(hero);
        this.ghostTimer = 0.045;
      }
    }
    // The curse seeps out of everything it holds.
    this.emberTimer -= dt;
    if (this.emberTimer <= 0) {
      this.emberTimer = 0.09;
      const e = world.enemies[Math.floor(Math.random() * world.enemies.length)];
      if (e && e.state !== 'dead')
        this.motes(e.x, e.def.kind === 'rat' ? 0.35 : 1.4, e.z, 1, 0.25, 0.7, CURSE, 0.9, 0.035);
    }
    this.marks.update(dt);
    this.glow.update(dt);
    this.solid.update(dt);
    this.debris.update(dt);
    this.shards.update(dt);
    this.trail.update(dt);
    for (const t of this.enemyTrails) t.update(dt);
    this.ghosts.update(dt);
  }
}
