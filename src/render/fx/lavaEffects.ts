import * as THREE from 'three';
import { BLAZE, GEYSER, JET, TICK_BOMB } from '../../content/fire.ts';
import { clamp, dirX, dirZ, lerp } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import type { Enemy } from '../../sim/entities/enemy.ts';
import type { World } from '../../sim/world.ts';
import { BODY } from '../characters/enemyActors.ts';
import { groundHeight } from '../scene/ground.ts';
import { BodyFires } from './bodyFires.ts';
import { BurningGround } from './burningGround.ts';
import { DANGER, type Emitter, FIRE, type Rgb, r } from './emitter.ts';
import { FlameField } from './flames.ts';
import { MARK } from './groundMarks.ts';

type EventOf<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>;

const OWNER = { jet: 8e6, geyser: 9e6, lump: 10e6, tick: 11e6 } as const;
/** Grey flakes of ash. */
export const CINDER: Rgb = [0.13, 0.115, 0.108];
const SMOKE: Rgb = [0.045, 0.038, 0.036];
const GLOW: Rgb = [3.6, 0.95, 0.12];
const GOLD: Rgb = [3.4, 2.1, 0.6];
/** What the hero sets on fire burns in the colour of the hero. */
const OWN: Rgb = [0.5, 1.6, 3.6];
/** Height at which balls of fire fly. */
const FLIGHT = 1.1;
const FLAMES = 340;

/** Everything made of fire and lava that is not alive: burning ground, balls of fire, jets, and the burning hero. */
export class LavaEffects {
  readonly group = new THREE.Group();
  readonly flames = new FlameField(FLAMES);
  readonly ground = new BurningGround();
  readonly bodies: BodyFires;
  private readonly fx: Emitter;
  private timer = 0;
  private time = 0;

  constructor(fx: Emitter) {
    this.fx = fx;
    this.bodies = new BodyFires(fx, this.flames);
    this.group.add(this.ground.mesh, this.flames.mesh);
  }

  clear(): void {
    this.ground.clear();
  }

  /** Paints the warning on the floor. True if nothing else has to be shown. */
  windup(e: EventOf<'windup'>, enemy: Enemy, world: World): boolean {
    const { fx } = this;
    const { marks } = fx;
    switch (e.attack) {
      case 'fan': {
        for (const offset of [-0.29, 0, 0.29]) {
          let far = 1;
          const a = enemy.facing + offset;
          while (far < 11 && world.field.distance(e.x + dirX(a) * far, e.z + dirZ(a) * far) > 0.08)
            far += 0.25;
          marks.add(MARK.lane, e.x, e.z, 0.4, e.duration, DANGER, {
            angle: enemy.facing,
            offset,
            length: far / 2,
            owner: e.enemy,
            power: 1.1,
          });
        }
        return true;
      }
      case 'lump':
        // The mark appears where it lands, as soon as it flies.
        return true;
      case 'kindle':
        marks.add(MARK.ring, e.x, e.z, 2.1, e.duration, 0xff8a30, { power: 0.8 });
        return true;
      case 'raise':
        marks.add(MARK.curse, e.x, e.z, 2.3, e.duration, 0x9a40ff, { power: 1.5 });
        return true;
      case 'houndLeap':
        marks.add(MARK.lane, e.x, e.z, 0.95 * enemy.size, e.duration, DANGER, {
          angle: enemy.facing,
          length: 2.9,
          owner: e.enemy,
          power: 1,
        });
        return true;
    }
    return false;
  }

  strike(e: EventOf<'strike'>): boolean {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    const ahead = (d: number): [number, number] => [e.x + dirX(e.facing) * d, e.z + dirZ(e.facing) * d];
    switch (e.attack) {
      case 'swell':
        return true;
      case 'dart':
        fx.fireball(e.x, 0.3, e.z, 0.7, 10);
        fx.dust(e.x, 0.05, e.z, 9, 0.4, 2, 0.36, CINDER, 0.6, 0.8);
        return true;
      case 'tail':
      case 'slagWhirl': {
        const wide = e.attack === 'slagWhirl' ? 2.9 : 2.4;
        marks.add(MARK.ring, e.x, e.z, wide * 1.1, 0.34, 0xff8a40, { power: 1.4 });
        fx.dust(e.x, 0.05, e.z, 14, wide * 0.6, 2.8, 0.38, CINDER, 0.55, 0.8);
        for (let i = 0; i < 8; i++) fx.sparks(e.x, 0.5, e.z, (i / 8) * 6.28, 0.3, 4, 8, FIRE);
        camera.shake(0.2);
        return true;
      }
      case 'fan': {
        const [x, z] = ahead(0.7);
        fx.flare(x, FLIGHT, z, 0.7, [4, 1.6, 0.4], 0.12, 0.9);
        fx.sparks(x, FLIGHT, z, e.facing, 0.6, 16, 8, FIRE);
        lights.flash(x, 1.5, z, 0xff7a28, 18, 0.2);
        return true;
      }
      case 'houndLeap':
        fx.dust(e.x, 0.05, e.z, 9, 0.4, 2, 0.34, CINDER, 0.55, 0.7);
        fx.sparks(e.x, 0.4, e.z, e.facing + Math.PI, 0.7, 8, 5, FIRE);
        return true;
      case 'bite':
      case 'snap': {
        const [x, z] = ahead(0.9);
        fx.sparks(x, 0.6, z, e.facing, 0.9, 7, 5, FIRE);
        return true;
      }
      case 'slam': {
        const [x, z] = ahead(1.5);
        marks.add(MARK.crack, x, z, 2.1, 10, 0x0c090b);
        marks.add(MARK.ring, x, z, 3, 0.4, 0xff9040, { power: 1.6 });
        fx.dust(x, 0.05, z, 22, 0.9, 3.4, 0.5, CINDER, 0.6, 1);
        fx.chunks(fx.debris, x, 0.2, z, e.facing, 14, 5, 0.9);
        fx.sparks(x, 0.2, z, e.facing, 3.1, 34, 9, FIRE);
        fx.fireball(x, 0.2, z, 1.4, 16);
        lights.flash(x, 1, z, 0xff7020, 32, 0.35);
        camera.shake(0.55);
        return true;
      }
      case 'lump':
        fx.sparks(e.x, 2, e.z, e.facing, 0.8, 12, 5, FIRE);
        return true;
      case 'emberRing':
        this.ring(e.x, e.z, 2.75, 0xff8030);
        return true;
      case 'kindle':
      case 'raise':
        return true;
    }
    return false;
  }

  /** A ring of fire that runs outwards. */
  ring(x: number, z: number, radius: number, color: number): void {
    const { fx } = this;
    fx.marks.add(MARK.ring, x, z, radius * 1.12, 0.42, color, { power: 2 });
    fx.marks.add(MARK.burst, x, z, radius, 0.45, 0xff5a10, { power: 1.3 });
    fx.fireball(x, 0.25, z, radius * 0.62, 26);
    for (let i = 0; i < 10; i++) fx.sparks(x, 0.4, z, (i / 10) * 6.28, 0.3, 5, 10, FIRE);
    fx.lights.flash(x, 1.2, z, 0xff7a28, 30, 0.35);
    fx.camera.shake(0.32);
  }

  handle(e: SimEvent, world: World): boolean {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    switch (e.type) {
      case 'scorch':
        fx.sparks(e.x, r(0.3, 1.1), e.z, r(0, 6), 2, 5, 3, FIRE);
        lights.flash(e.x, 1.2, e.z, 0xff5a18, 9, 0.14);
        if (e.from !== 'burn') camera.shake(0.2);
        break;
      case 'heroBurns':
        fx.fireball(e.x, 0.5, e.z, 0.7, 12);
        lights.flash(e.x, 1.4, e.z, 0xff7020, 18, 0.3);
        break;
      case 'heroDoused':
        fx.dust(e.x, 0.6, e.z, 12, 0.35, 1.5, 0.4, SMOKE, 0.55, 0.9);
        marks.add(MARK.ring, e.x, e.z, 1.4, 0.35, 0x9cc4ff, { power: 1 });
        break;
      case 'lavaHiss':
        fx.dust(e.x, 0.1, e.z, 12, 0.5, 1.4, 0.5, SMOKE, 0.6, 1.2);
        fx.sparks(e.x, 0.1, e.z, 0, 3.1, 18, 6, FIRE);
        fx.fireball(e.x, 0.1, e.z, 0.6, 8);
        lights.flash(e.x, 0.8, e.z, 0xff6a18, 20, 0.3);
        break;
      case 'shotEnd':
        if (!e.fire) return false;
        fx.fireball(e.x, FLIGHT, e.z, e.broken ? 0.75 : 0.55, e.broken ? 14 : 9);
        fx.sparks(e.x, FLIGHT, e.z, e.angle + Math.PI, 1.3, e.broken ? 22 : 12, e.broken ? 9 : 6, FIRE);
        lights.flash(e.x, 1.4, e.z, e.broken ? 0xffe0b0 : 0xff7a28, e.broken ? 18 : 11, 0.18);
        if (e.broken) {
          marks.add(MARK.ring, e.x, e.z, 1.2, 0.28, 0xffe0b0, { power: 1.2 });
          camera.kick(e.angle + Math.PI, 0.1);
        }
        break;
      case 'fire':
        if (e.own) fx.sparks(e.x, 0.1, e.z, 0, 3.1, 5, 3, OWN);
        else {
          fx.fireball(e.x, 0.1, e.z, e.radius * 0.6, 5 + e.radius * 4);
          fx.sparks(e.x, 0.1, e.z, 0, 3.1, 6, 4, FIRE);
        }
        break;
      case 'jet':
        if (e.phase === 'warn')
          marks.add(MARK.lane, e.x, e.z, JET.half, e.duration, DANGER, {
            angle: e.angle,
            length: JET.length / 2,
            owner: OWNER.jet + e.jet,
            power: 0.85,
          });
        else {
          marks.cancel(OWNER.jet + e.jet);
          lights.flash(e.x + dirX(e.angle) * 1.6, 1, e.z + dirZ(e.angle) * 1.6, 0xff7424, 26, e.duration);
        }
        break;
      case 'geyser':
        if (e.phase === 'warn')
          marks.add(MARK.sector, e.x, e.z, e.radius, e.duration, DANGER, {
            owner: OWNER.geyser + e.geyser,
            power: 1,
          });
        else {
          marks.cancel(OWNER.geyser + e.geyser);
          marks.add(MARK.ring, e.x, e.z, e.radius * 1.4, 0.4, 0xff9040, { power: 1.6 });
          fx.fireball(e.x, 0.3, e.z, 1.1, 14);
          fx.chunks(fx.debris, e.x, 0.4, e.z, r(0, 6), 8, 4, 0.6);
          for (let i = 0; i < 4; i++) fx.sparks(e.x, 1 + i * 0.7, e.z, i * 1.6, 1.6, 10, 8, FIRE);
          lights.flash(e.x, 1.6, e.z, 0xff7424, 34, e.duration);
          camera.shake(0.28);
        }
        break;
      case 'slab':
        if (e.phase === 'crack') {
          fx.dust(e.x, 0.05, e.z, 6, 0.8, 1, 0.24, CINDER, 0.5, 0.6);
          fx.sparks(e.x, 0.05, e.z, 0, 3.1, 8, 3, FIRE);
        } else if (e.phase === 'sink') {
          fx.fireball(e.x, 0, e.z, 1, 14);
          fx.dust(e.x, 0.05, e.z, 12, 0.9, 1.2, 0.5, SMOKE, 0.55, 1.1);
          fx.chunks(fx.debris, e.x, 0.1, e.z, r(0, 6), 6, 2.4, 0.7);
          lights.flash(e.x, 0.8, e.z, 0xff6a18, 20, 0.35);
        } else fx.sparks(e.x, 0.05, e.z, 0, 3.1, 14, 4, FIRE);
        break;
      case 'lump':
        marks.add(MARK.sector, e.x, e.z, e.radius, e.duration, DANGER, {
          owner: OWNER.lump + e.lump,
          power: 1.1,
        });
        break;
      case 'lumpLands':
        marks.cancel(OWNER.lump + e.lump);
        marks.add(MARK.ring, e.x, e.z, e.radius * 1.4, 0.36, 0xff9040, { power: 1.5 });
        fx.fireball(e.x, 0.2, e.z, 1.2, 18);
        fx.chunks(fx.debris, e.x, 0.3, e.z, r(0, 6), 10, 5, 0.7);
        fx.sparks(e.x, 0.2, e.z, 0, 3.1, 26, 8, FIRE);
        lights.flash(e.x, 1, e.z, 0xff7020, 26, 0.3);
        camera.shake(0.26);
        break;
      case 'tickLit':
        marks.add(MARK.sector, e.x, e.z, e.radius, e.duration, DANGER, {
          owner: OWNER.tick + e.enemy,
          power: 1.15,
        });
        break;
      case 'blink':
        this.vanish(e.x, e.z);
        marks.add(MARK.curse, e.toX, e.toZ, 1.3, e.duration + 0.3, 0xff5a18, { power: 1.4 });
        lights.flash(e.toX, 1, e.toZ, 0xff6020, 14, e.duration);
        break;
      case 'kindle':
        if (e.up) {
          marks.add(MARK.ring, e.x, e.z, 1.9, 0.5, 0xff8a30, { power: 1.4 });
          fx.fireball(e.x, 0.8, e.z, 0.8, 12);
          lights.flash(e.x, 1.4, e.z, 0xff7a28, 18, 0.4);
          this.thread(e.by, e.enemy, world, 34, FIRE);
        } else fx.dust(e.x, 1, e.z, 6, 0.3, 0.9, 0.34, SMOKE, 0.5, 0.9);
        break;
      case 'raised':
        marks.add(MARK.curse, e.x, e.z, 1.7, 1.6, 0x9a40ff, { power: 1.6 });
        marks.add(MARK.ring, e.x, e.z, 2.4, 0.6, 0xc080ff, { power: 1.6 });
        fx.motes(e.x, 0.2, e.z, 40, 0.8, 2.6, [1.5, 0.4, 3.4], 1.4, 0.07);
        fx.dust(e.x, 0.05, e.z, 16, 0.7, 1.4, 0.44, CINDER, 0.6, 1.1);
        lights.flash(e.x, 1.3, e.z, 0x9040ff, 28, 0.7);
        this.thread(e.by, e.enemy, world, 44, [1.5, 0.4, 3.4]);
        camera.shake(0.3);
        break;
      case 'core': {
        const x = e.x - dirX(e.angle) * 0.7;
        const z = e.z - dirZ(e.angle) * 0.7;
        if (e.weak) {
          fx.flare(x, 1.6, z, 0.8, [5, 2.6, 0.7], 0.12, 0.9);
          fx.sparks(x, 1.6, z, e.angle + Math.PI, 1, 26, 10, FIRE);
          fx.fireball(x, 1.4, z, 0.6, 8);
          lights.flash(x, 1.8, z, 0xff8a30, 22, 0.2);
        } else {
          // It rings like stone: this was the wrong side.
          fx.sparks(x, 1.4, z, e.angle + Math.PI, 1.1, 14, 7, [2.4, 1.6, 1]);
          fx.chunks(fx.debris, x, 1.2, z, e.angle + Math.PI, 3, 3, 0.4);
          fx.dust(x, 1.2, z, 4, 0.2, 1.4, 0.3, CINDER, 0.5, 0.6);
        }
        break;
      }
      // ---- Pieces of the third layer
      case 'charge':
        fx.flare(e.x, 1.4, e.z, 0.35 + e.step * 0.22, [2 + e.step, 0.9 + e.step * 0.5, 0.3], 0.18, 0.8);
        marks.add(MARK.ring, e.x, e.z, 0.9 + e.step * 0.35, 0.35, 0x9cc4ff, { power: 0.7 + e.step * 0.3 });
        fx.motes(e.x, 1.2, e.z, 6 * e.step, 0.4, 1.4, e.step === 3 ? GOLD : FIRE, 0.6, 0.05);
        lights.flash(e.x, 1.6, e.z, 0xffa040, 8 * e.step, 0.25);
        break;
      case 'emberBurst':
        marks.add(MARK.ring, e.x, e.z, e.radius * 1.15, 0.4, 0x9cc4ff, { power: 1.6 });
        fx.motes(e.x, 0.6, e.z, 10 + e.count * 4, 0.7, 2.2, GLOW, 0.8, 0.06);
        for (let i = 0; i < 7; i++) fx.sparks(e.x, 0.9, e.z, i * 0.9, 0.4, 5, 9, GLOW);
        fx.fireball(e.x, 0.6, e.z, e.radius * 0.5, 12);
        lights.flash(e.x, 1.3, e.z, 0xff8a30, 22, 0.3);
        camera.shake(0.2);
        break;
      case 'smelt':
        fx.motes(e.x, 0.8, e.z, 9, 0.4, 1.6, GOLD, 0.8, 0.05);
        break;
      case 'slag':
        marks.add(MARK.ring, e.x, e.z, 1.7, 0.45, e.up ? 0x9cc4ff : 0xd0c0b8, { power: 1.2 });
        if (e.up) fx.motes(e.x, 0.3, e.z, 20, 0.5, 1.2, [1.2, 1, 0.9], 0.8, 0.05);
        else {
          for (let i = 0; i < 4; i++) fx.chunks(fx.debris, e.x, 0.6 + i * 0.3, e.z, i * 1.6, 5, 4.4, 0.6);
          fx.dust(e.x, 0.6, e.z, 10, 0.4, 1.8, 0.4, CINDER, 0.6, 0.8);
          camera.shake(0.25);
        }
        break;
      default:
        return false;
    }
    return true;
  }

  /** Gone in a cloud of smoke. */
  private vanish(x: number, z: number): void {
    const { fx } = this;
    fx.dust(x, 0.5, z, 22, 0.5, 1.6, 0.6, SMOKE, 0.75, 1.1);
    fx.dust(x, 1.3, z, 12, 0.4, 1.2, 0.5, SMOKE, 0.7, 1);
    fx.fireball(x, 0.6, z, 0.9, 14);
    fx.lights.flash(x, 1.3, z, 0xff6020, 22, 0.3);
  }

  /** Sparks that run from a priest to somebody else. */
  private thread(from: number, to: number, world: World, count: number, color: Rgb): void {
    const a = world.enemies.find((e) => e.id === from);
    const b = world.enemies.find((e) => e.id === to);
    if (!a || !b) return;
    for (let i = 0; i < count; i++) {
      const t = Math.random();
      const y = lerp(1.7, BODY[b.def.kind].middle, t) + Math.sin(t * Math.PI) * 0.4;
      this.fx.flare(
        lerp(a.x, b.x, t) + r(-0.06, 0.06),
        y,
        lerp(a.z, b.z, t) + r(-0.06, 0.06),
        r(0.06, 0.13),
        color,
        r(0.12, 0.3),
        0.7,
      );
    }
  }

  /** Before the first flame of a picture. */
  begin(dt: number): void {
    this.time += dt;
    this.flames.begin(dt);
  }

  update(world: World, alpha: number, dt: number, hot: boolean): void {
    const { flames, fx } = this;
    this.ground.update(world, flames, dt);
    this.showShots(world, alpha);
    this.showHero(world, alpha);
    this.showBodies(world, alpha);
    this.timer += dt;
    const beats = Math.min(3, Math.floor(this.timer / 0.03));
    this.timer %= 0.03;
    for (let i = 0; i < beats; i++) {
      this.simmer(world);
      if (hot) this.air(world);
    }
    for (const l of world.heat.lumps) {
      const t = clamp(1 - l.wait / 0.95, 0, 1);
      const y = 1.9 * (1 - t) + Math.sin(t * Math.PI) * 3.4 + 0.2;
      const x = lerp(l.fromX, l.x, t);
      const z = lerp(l.fromZ, l.z, t);
      for (let k = 0; k < 3; k++) flames.put(x, y - 0.1, z, 0.75 - k * 0.12, l.id + k * 2.3, 0.9);
      if (Math.random() < dt * 40) fx.flame(x, y, z, 0.3, GLOW, 0.4);
    }
  }

  /** Balls of fire with a tail. */
  private showShots(world: World, alpha: number): void {
    for (const s of world.shots.list) {
      if (s.element !== 'fire') continue;
      const x = lerp(s.px, s.x, alpha);
      const z = lerp(s.pz, s.z, alpha);
      const y = groundHeight(x, z) + FLIGHT;
      this.fx.flare(x, y, z, 0.36, [4.6, 2, 0.5], 0.05, 1);
      this.fx.flare(x, y, z, 0.62, [1.8, 0.4, 0.04], 0.05, 0.7);
      for (let k = 0; k < 4; k++) {
        const back = k * 0.2;
        this.flames.put(
          x - dirX(s.angle) * back,
          y - 0.16,
          z - dirZ(s.angle) * back,
          0.52 - k * 0.1,
          s.id * 1.3 + k * 2.1,
          1,
        );
      }
      if (Math.random() < 0.5) this.fx.sparks(x, y, z, s.angle + Math.PI, 0.5, 1, 3, FIRE);
    }
  }

  private showHero(world: World, alpha: number): void {
    const p = world.player;
    if (p.state === 'dead') return;
    const x = lerp(p.px, p.x, alpha);
    const z = lerp(p.pz, p.z, alpha);
    const ground = groundHeight(x, z);
    if (p.blaze.left > 0) {
      const power = 0.5 + 0.5 * (p.blaze.left / BLAZE.lasts);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + this.time * 0.7;
        this.flames.put(
          x + Math.sin(a) * 0.24,
          ground + 0.25 + ((i * 0.37) % 1.25),
          z + Math.cos(a) * 0.18 + 0.1,
          0.42,
          i * 1.9,
          0.75 * power,
        );
      }
    }
    // The crust of slag shows how thick it is.
    if (p.slag > 0 && Math.random() < 0.06) this.fx.sparks(x, 0.3, z, r(0, 6), 2, 1, 1.4, [1.6, 1.1, 0.8]);
  }

  /** Whoever burns, and whoever has been blessed by a priest. */
  private showBodies(world: World, alpha: number): void {
    for (const e of world.enemies) {
      if (e.state === 'dead' && e.def.kind !== 'magmaTick') continue;
      const x = lerp(e.px, e.x, alpha);
      const z = lerp(e.pz, e.z, alpha);
      const { middle, size } = BODY[e.def.kind];
      if (e.state === 'dead') {
        // A dead tick is a bomb.
        const t = clamp(e.t / TICK_BOMB.wait, 0, 1);
        for (let k = 0; k < 4; k++)
          this.flames.put(
            x + Math.sin(k * 1.6) * 0.18,
            0.2,
            z + Math.cos(k * 1.6) * 0.18,
            0.4 + t * 0.4,
            e.id + k,
            1,
          );
        this.fx.flare(x, 0.4, z, 0.35 + t * 0.55, [3.6, 1.2, 0.2], 0.05, 0.5 + t * 0.5);
        continue;
      }
      if (e.kindled > 0)
        for (let k = 0; k < 6; k++) {
          const a = k * 2.4 + this.time * 0.9 + e.id;
          this.flames.put(
            x + Math.sin(a) * 0.34 * size * e.size,
            middle * e.size * (0.45 + ((k * 0.31) % 0.75)),
            z + Math.cos(a) * 0.26 * size * e.size + 0.1,
            0.5 * Math.max(0.7, size) * e.size,
            e.id * 1.3 + k * 1.7,
            0.8,
          );
        }
    }
  }

  private simmer(world: World): void {
    const { fx } = this;
    const p = world.player;
    const near = (x: number, z: number): boolean => Math.abs(x - p.x) < 20 && Math.abs(z - p.z) < 14;
    for (const j of world.heat.jets) {
      if (j.state === 'rest' || !near(j.x, j.z)) continue;
      const [dx, dz] = [dirX(j.angle), dirZ(j.angle)];
      if (j.state === 'warn') {
        if (Math.random() < 0.6) fx.sparks(j.x + dx * 0.4, 0.6, j.z + dz * 0.4, j.angle, 0.5, 2, 3, FIRE);
        if (Math.random() < 0.4)
          fx.blow(j.x + dx * 0.3, 0.6, j.z + dz * 0.3, dx, dz, 1.4, 0.18, SMOKE, 0.5, 0.8);
        continue;
      }
      fx.sparks(j.x + dx * 0.5, r(0.4, 0.9), j.z + dz * 0.5, j.angle, 0.2, 2, 15, FIRE);
      const end = JET.length * r(0.7, 1);
      fx.flame(j.x + dx * end, r(0.3, 1), j.z + dz * end, 0.4, [2.4, 0.6, 0.08], 1.4);
    }
    for (const g of world.heat.geysers) {
      if (!near(g.x, g.z)) continue;
      if (g.state === 'rest') {
        if (Math.random() < 0.05) fx.motes(g.x, 0.1, g.z, 1, 0.4, 0.9, GLOW, 0.9, 0.04);
      } else if (g.state === 'warn') {
        const t = 1 - g.t / GEYSER.warn;
        if (Math.random() < 0.3 + t * 0.6) fx.sparks(g.x, 0.2, g.z, r(0, 6), 3, 2, 2 + t * 4, FIRE);
        if (Math.random() < t * 0.5) fx.dust(g.x, 0.1, g.z, 1, 0.5, 0.8, 0.3, SMOKE, 0.5, 0.8);
      } else {
        fx.sparks(g.x, r(0.5, 3.4), g.z, r(0, 6), 3, 3, 6, FIRE);
        fx.flame(g.x + r(-0.4, 0.4), r(0.5, 3), g.z + r(-0.4, 0.4), 0.6, [2.6, 0.7, 0.1], 5);
      }
    }
    if (p.blaze.left > 0 && Math.random() < 0.5)
      fx.motes(p.x, r(0.6, 1.8), p.z, 1, 0.3, 1.4, GLOW, 0.6, 0.04);
  }

  /** Sparks that rise from the lava, bubbles that burst in it, and ash that falls. */
  private air(world: World): void {
    const { fx } = this;
    const { x, z } = world.player;
    for (let i = 0; i < 2; i++) {
      const px = x + r(-16, 16);
      const pz = z + r(-11, 9);
      const deep = world.field.lavaDistance(px, pz);
      if (deep < 0.25) continue;
      if (Math.random() < 0.55) fx.motes(px, 0, pz, 1, 0.3, r(0.9, 2.4), GLOW, r(1.2, 2.6), 0.035);
      else if (Math.random() < 0.12) {
        fx.flare(px, -0.2, pz, r(0.2, 0.4), [3.6, 1.2, 0.2], 0.25, 0.8);
        fx.sparks(px, -0.2, pz, 0, 3.1, 5, 3, FIRE);
      } else if (r(0, 1) < 0.12) fx.dust(px, -0.1, pz, 1, 0.3, 0.3, 0.6, SMOKE, 0.35, 2.4);
    }
  }
}
