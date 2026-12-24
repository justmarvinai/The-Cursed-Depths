import * as THREE from 'three';
import { DIGGER } from '../../content/gravedigger.ts';
import { dirX, dirZ } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import type { Gravedigger } from '../../sim/entities/gravedigger.ts';
import type { World } from '../../sim/world.ts';
import type { GravediggerActor } from '../characters/gravediggerActor.ts';
import { CURSE, DANGER, type Emitter, PALE, type Rgb, r, STEEL } from './emitter.ts';
import { freeWay, MARK } from './groundMarks.ts';
import { BONE, GLOOM, type TombEffects } from './tombEffects.ts';

type EventOf<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>;

/** What comes out of a grave first. */
const EARTH: Rgb = [0.13, 0.092, 0.06];
const LAMPLIGHT: Rgb = [4, 2.1, 0.65];
const GOLD: Rgb = [4.6, 3.1, 1.1];
/** Seconds between two rounds of small things in the air. */
const BEAT = 0.035;

/** What the Gravedigger does to his hall. The holes, stones and the coffin are in `graveyard.ts`. */
export class GravediggerEffects {
  /** Where the flame of his lantern is, and how bright. */
  readonly lamp = new THREE.Vector4();
  private readonly fx: Emitter;
  private readonly tomb: TombEffects;
  private timer = 0;
  private strokes = 0;
  private turned = 0;
  private ploughed = 0;
  private laid = false;

  constructor(fx: Emitter, tomb: TombEffects) {
    this.fx = fx;
    this.tomb = tomb;
  }

  clear(): void {
    this.laid = false;
    this.lamp.w = 0;
  }

  /** Earth that flies up and falls down again. */
  private spout(x: number, z: number, size: number, count: number, angle = r(0, 6.3)): void {
    const { fx } = this;
    fx.dust(x, 0.1, z, 9 * size, 0.4 * size, 2.2, 0.42, EARTH, 0.8, 1);
    fx.dust(x, 0.7, z, 4 * size, 0.25 * size, 0.9, 0.5, EARTH, 0.6, 1.2);
    for (let i = 0; i < count; i++) fx.chunks(fx.debris, x, 0.25, z, angle + r(-3, 3), 4, 3.6 * size, 0.85);
  }

  private crash(x: number, z: number, size: number, angle: number): void {
    const { fx } = this;
    fx.marks.add(MARK.crack, x, z, 1.1 * size, 12, 0x0a0807);
    fx.marks.add(MARK.ring, x, z, 1.5 * size, 0.4, 0xff9050, { power: 1.2 });
    this.spout(x, z, size, Math.round(3 * size), angle);
    fx.sparks(x, 0.2, z, angle, 3, 14 * size, 8, STEEL);
    fx.lights.flash(x, 1, z, 0xffa060, 18 * size, 0.24);
    fx.camera.shake(0.36 * size);
    fx.camera.hit(0.016 * size);
  }

  /** The warnings on the floor. The graves warn for themselves. */
  windup(e: EventOf<'windup'>, world: World): void {
    const { fx } = this;
    const { marks } = fx;
    const body = world.enemies.find((n) => n.id === e.enemy);
    const a = body?.attack;
    if (!body || !a) return;
    const owner = e.enemy;
    const angle = body.facing;
    switch (a.kind) {
      case 'swing':
        marks.add(MARK.sector, e.x, e.z, a.reach + a.lunge * 0.85, e.duration, DANGER, {
          angle,
          arc: a.arc,
          owner,
          power: e.heavy ? 1.25 : 0.72,
        });
        break;
      case 'spin':
        marks.add(MARK.sector, e.x, e.z, a.reach, e.duration, DANGER, { owner, power: 1.15 });
        break;
      case 'pounce':
        marks.add(MARK.sector, body.goal.x, body.goal.z, a.reach, e.duration + a.active, DANGER, {
          owner,
          power: 1.25,
        });
        break;
      case 'charge': {
        const far = DIGGER.run.speed * a.active;
        marks.add(MARK.lane, e.x, e.z, DIGGER.run.reach, e.duration, DANGER, {
          angle,
          length: freeWay(world.field, e.x, e.z, angle, far) / 2,
          until: far,
          owner,
          power: 1.15,
        });
        break;
      }
      case 'line': {
        const { off, shape } = DIGGER.rows;
        for (const offset of off[(body as Gravedigger).phase])
          marks.add(MARK.lane, e.x, e.z, shape.half, e.duration, DANGER, {
            angle,
            offset,
            length: freeWay(world.field, e.x, e.z, angle + offset, shape.length) / 2,
            until: shape.length,
            owner,
          });
        break;
      }
      case 'dig':
        marks.add(MARK.ring, e.x, e.z, 2.2, e.duration, 0xc09a68, { power: 0.9 });
        break;
      case 'call':
        marks.add(MARK.ring, e.x, e.z, 3, e.duration, 0x9a50ff, { power: 1 });
        fx.motes(e.x, 0.4, e.z, 20, 1, 1.2, CURSE, 1, 0.06);
        break;
      case 'dim':
        marks.add(MARK.ring, e.x, e.z, DIGGER.lamp.radius, e.duration, 0xffa050, { power: 1.4 });
        break;
      case 'roar':
        marks.add(MARK.ring, e.x, e.z, 3.4, e.duration, 0x9a50ff, { power: 0.9 });
        break;
    }
  }

  strike(e: EventOf<'strike'>): void {
    const { fx, tomb } = this;
    const { marks, lights, camera } = fx;
    const ahead = (d: number): [number, number] => [e.x + dirX(e.facing) * d, e.z + dirZ(e.facing) * d];
    switch (e.attack) {
      case 'spadeRight':
      case 'spadeLeft':
        for (const k of [-0.9, -0.3, 0.3, 0.9]) {
          const [x, z] = [e.x + dirX(e.facing + k) * 2.8, e.z + dirZ(e.facing + k) * 2.8];
          fx.dust(x, 0.05, z, 4, 0.35, 1.9, 0.36, EARTH, 0.6, 0.8);
        }
        fx.chunks(fx.debris, ...this.flat(ahead(2.6), 0.2), e.facing, 5, 4.2, 0.7);
        camera.shake(0.24);
        break;
      case 'spadeChop': {
        const [x, z] = ahead(3.1);
        this.crash(x, z, 1.9, e.facing);
        break;
      }
      case 'spadePat': {
        const [x, z] = ahead(1.8);
        fx.sparks(x, 1.2, z, e.facing, 0.8, 12, 8, STEEL);
        marks.add(MARK.ring, x, z, 1.5, 0.28, 0xff9050, { power: 0.9 });
        fx.dust(x, 0.1, z, 5, 0.4, 2, 0.34, BONE, 0.5, 0.7);
        camera.shake(0.24);
        break;
      }
      case 'spadeReap':
        this.turned = 0;
        fx.dust(e.x, 0.05, e.z, 14, 1, 2.8, 0.46, EARTH, 0.7, 1);
        camera.shake(0.3);
        break;
      case 'graveLeap':
      case 'graveLeapAgain':
      case 'graveStep': {
        const big = e.attack === 'graveStep' ? 0.7 : 1.3;
        this.spout(e.x, e.z, big, 2);
        marks.add(MARK.crack, e.x, e.z, 1.1 * big, 8, 0x0a0807);
        camera.shake(0.28 * big);
        break;
      }
      case 'gravePlough':
      case 'gravePloughAgain':
        this.ploughed = 0;
        this.spout(e.x, e.z, 1.3, 3);
        camera.shake(0.35);
        break;
      case 'graveDig': {
        const [x, z] = ahead(1.5);
        this.crash(x, z, 1.1, e.facing);
        break;
      }
      case 'graveRows': {
        const [x, z] = ahead(1.7);
        this.crash(x, z, 1.4, e.facing);
        break;
      }
      case 'graveHush':
        tomb.smoke(e.x, 0.8, e.z, 1.6);
        break;
      case 'graveAmen':
        for (let i = 0; i < 3; i++)
          marks.add(
            MARK.ring,
            e.x,
            e.z,
            DIGGER.push.reach * (1 - i * 0.24),
            0.8 - i * 0.14,
            i % 2 ? 0xe0d0b0 : 0xa060ff,
            {
              power: 1.8,
            },
          );
        for (let i = 0; i < 12; i++) fx.sparks(e.x, 1.6, e.z, (i / 12) * 6.28, 0.25, 5, 13, CURSE);
        fx.dust(e.x, 0.1, e.z, 28, 1.6, 6, 0.6, EARTH, 0.7, 1.3);
        fx.motes(e.x, 1, e.z, 50, 1, 3, CURSE, 1.6, 0.08);
        lights.flash(e.x, 2.4, e.z, 0xb070ff, 56, 0.9);
        camera.shake(1);
        camera.hit(0.05);
        break;
    }
  }

  private flat([x, z]: [number, number], y: number): [number, number, number] {
    return [x, y, z];
  }

  handle(e: SimEvent, world: World): void {
    const { fx, tomb } = this;
    const { marks, lights, camera } = fx;
    const yard = tomb.view?.graveyard;
    switch (e.type) {
      case 'land':
        this.crash(e.x + dirX(e.facing) * 0.8, e.z + dirZ(e.facing) * 0.8, 2.1, e.facing);
        break;
      case 'grave':
        this.grave(e);
        break;
      case 'knock':
        // It can be felt in every grave.
        marks.add(MARK.ring, e.x, e.z, 3.4 + e.n * 1.6, 0.6, 0xc8b0ff, { power: 1.6 });
        fx.dust(e.x, 0.05, e.z, 8, 0.5, 2, 0.34, BONE, 0.5, 0.8);
        for (const b of world.realm?.bosses ?? [])
          if (b.spot.kind === 'gravedigger' && b.body)
            for (const g of (b.body as Gravedigger).holes) {
              marks.add(MARK.ring, g.x, g.z, 2.4, 0.5, 0x9a50ff, { power: 1.3 });
              fx.dust(g.x, 0.05, g.z, 6, 0.8, 0.8, 0.3, EARTH, 0.7, 0.8);
              fx.motes(g.x, 0.1, g.z, 10, 0.7, 1.4, CURSE, 0.9, 0.055);
            }
        lights.flash(e.x, 0.8, e.z, 0xb090ff, 16, 0.2);
        camera.shake(0.24 + e.n * 0.1);
        break;
      case 'coffin':
        yard?.throwCoffin();
        fx.sparks(e.x, 2.2, e.z, e.facing + Math.PI, 1.4, 30, 9, STEEL);
        break;
      case 'lamp':
        if (e.on) {
          marks.add(MARK.ring, e.x, e.z, DIGGER.lamp.radius, 0.6, 0xffb060, { power: 1.4 });
          fx.sparks(e.x, 1.4, e.z, 0, 3.1, 16, 4, LAMPLIGHT);
          lights.flash(e.x, 1.6, e.z, 0xffb060, 30, 0.4);
        } else {
          tomb.smoke(e.x, 1, e.z, 1);
          marks.add(MARK.ring, e.x, e.z, DIGGER.lamp.radius, 0.4, 0x5030a0, { power: 1 });
        }
        break;
      case 'interred':
        yard?.bury(e.x, e.z, e.size);
        this.spout(e.x, e.z, 0.8 * e.size, 2);
        marks.add(MARK.ring, e.x, e.z, 1.9 * e.size, 0.5, 0x9cc4ff, { power: 1.6 });
        fx.motes(e.x, 0.4, e.z, 26, 0.5, 2, PALE, 1.1, 0.06);
        lights.flash(e.x, 1, e.z, 0xa8c8ff, 20, 0.35);
        camera.shake(0.3);
        break;
      case 'boss':
        if (e.event === 'cart') {
          // The Gravedigger lies in a grave. Everybody in the village would like to see that.
          this.spout(e.x, e.z, 2.4, 7);
          fx.motes(e.x, 0.8, e.z, 50, 1, 2.6, GOLD, 1.3, 0.065);
          marks.add(MARK.ring, e.x, e.z, 4.2, 0.6, 0xffe0a0, { power: 1.8 });
          lights.flash(e.x, 1.8, e.z, 0xffe0b0, 44, 0.45);
          camera.shake(1);
          camera.hit(0.06);
        } else if (e.event === 'won') {
          fx.motes(e.x, 1, e.z, 90, 1, 3, PALE, 2.2, 0.08);
          marks.add(MARK.ring, e.x, e.z, 8, 1.1, 0xd8c8a0, { power: 1.6 });
          lights.flash(e.x, 2, e.z, 0xffe0b0, 50, 1);
          camera.shake(0.9);
          camera.hit(0.07);
        }
        break;
    }
  }

  private grave(e: EventOf<'grave'>): void {
    const { fx } = this;
    const { w, d } = DIGGER.grave;
    const spot = (): [number, number] => {
      const [across, along] = [r(-w, w), r(-d, d)];
      return [
        e.x + dirZ(e.angle) * across + dirX(e.angle) * along,
        e.z - dirX(e.angle) * across + dirZ(e.angle) * along,
      ];
    };
    switch (e.phase) {
      case 'warn':
        for (let i = 0; i < 5; i++) {
          const [x, z] = spot();
          fx.dust(x, 0.04, z, 2, 0.2, 0.5, 0.22, EARTH, 0.6, 0.7);
          fx.chunks(fx.debris, x, 0.1, z, r(0, 6.3), 1, 0.8, 0.4);
        }
        fx.camera.shake(0.1);
        break;
      case 'open':
        for (let i = 0; i < 8; i++) {
          const [x, z] = spot();
          fx.dust(x, 0.2, z, 4, 0.3, 1.7, 0.4, EARTH, 0.8, 1);
          fx.chunks(fx.debris, x, 0.2, z, r(0, 6.3), 2, 3.2, 0.8);
        }
        fx.marks.add(MARK.ring, e.x, e.z, 2.5, 0.34, 0xff9050, { power: 0.6 });
        fx.camera.shake(0.36);
        break;
      case 'fills':
        for (let i = 0; i < 5; i++) {
          const [x, z] = spot();
          fx.dust(x, 0.05, z, 3, 0.3, 0.7, 0.32, EARTH, 0.6, 0.9);
        }
        break;
    }
  }

  /** The front of a row of gravestones is here. */
  row(x: number, z: number, angle: number): void {
    const { fx } = this;
    this.tomb.view?.graveyard.stone(x, z, angle + r(-0.25, 0.25), r(1.15, 1.45));
    fx.dust(x, 0.05, z, 4, 0.35, 1.6, 0.36, EARTH, 0.7, 0.8);
    fx.chunks(fx.debris, x, 0.2, z, angle, 2, 3.4, 0.7);
  }

  // ---- Everything that goes on for longer than a moment

  follow(boss: Gravedigger, actor: GravediggerActor, dt: number): void {
    const { fx } = this;
    const yard = this.tomb.view?.graveyard;
    if (boss.coffin) yard?.load.copy(actor.load);
    const news = yard?.news();
    if (news) {
      if (news.what === 'lands') {
        this.spout(news.x, news.z, 1.6, 3);
        fx.camera.shake(0.6);
      } else fx.dust(news.x, 0.05, news.z, 22, 1.1, 0.9, 0.44, EARTH, 0.75, 1.5);
    }

    // ---- His light
    const { x, y, z } = actor.flame;
    const shine = actor.shine * (actor.look.solid ? 1 : 0);
    this.lamp.set(x, y, z, shine);
    if (shine > 0.03) {
      fx.flare(x, y, z, 0.2 * shine, LAMPLIGHT, 0.05, 0.42);
      fx.flare(x, y, z, 0.6 * shine, [0.95, 0.45, 0.18], 0.05, 0.16);
    }

    if (actor.strokes !== this.strokes) {
      this.strokes = actor.strokes;
      const p = actor.point;
      fx.dust(p.x, 0.3, p.z, 7, 0.3, 1.4, 0.34, EARTH, 0.75, 1);
      fx.chunks(fx.debris, p.x, 0.6, p.z, boss.facing + 1.4, 7, 3.4, 0.7);
    }
    const kind = boss.state === 'attack' ? boss.attack?.kind : null;
    if (kind === 'spin') this.whirl(boss);
    if (kind === 'charge') this.furrow(boss);
    if (boss.state === 'dead' && !this.laid && boss.t > 2.6) {
      // He lies where he belongs.
      this.laid = true;
      const [lx, lz] = [boss.x + dirX(boss.facing) * 1.6, boss.z + dirZ(boss.facing) * 1.6];
      this.spout(lx, lz, 2.2, 5);
      fx.camera.shake(0.8);
    }

    this.timer += dt;
    const rounds = Math.min(3, Math.floor(this.timer / BEAT));
    this.timer %= BEAT;
    for (let i = 0; i < rounds; i++) {
      if (boss.state === 'dead') {
        if (boss.t > 4.6 && boss.t < 7.5) {
          const along = r(0.2, 3);
          const [mx, mz] = [boss.x + dirX(boss.facing) * along, boss.z + dirZ(boss.facing) * along];
          if (boss.t < 6) fx.dust(mx, 0.05, mz, 1, 0.5, 0.6, 0.34, EARTH, 0.6, 0.9);
          fx.motes(mx, 0.2, mz, 2, 0.4, 2.2, PALE, 1.9, 0.055);
        }
        continue;
      }
      if (boss.buried) {
        // He throws the earth off himself.
        if (Math.random() < 0.5) fx.chunks(fx.debris, boss.x, 0.3, boss.z, r(0, 6.3), 1, 2.6, 0.6);
        if (Math.random() < 0.6) fx.dust(boss.x, 0.1, boss.z, 1, 0.9, 1, 0.3, EARTH, 0.7, 0.8);
      } else if (boss.phase === 2 && Math.random() < 0.45)
        // Without the coffin nothing holds back what is in him.
        fx.dust(
          boss.x + r(-0.4, 0.4),
          r(1.4, 2.4),
          boss.z + r(-0.4, 0.4),
          1,
          0.2,
          0.5,
          0.46,
          GLOOM,
          0.65,
          1.1,
        );
      if (boss.state === 'windup' && boss.attack?.heavy && Math.random() < 0.6)
        fx.motes(actor.point.x, actor.point.y, actor.point.z, 1, 0.14, 0.4, LAMPLIGHT, 0.5, 0.05);
    }
  }

  /** The spade draws a circle of earth around him. */
  private whirl(boss: Gravedigger): void {
    const { fx } = this;
    const n = Math.floor(boss.t / (DIGGER.spin.turn / 4)) + 1;
    if (n <= this.turned) return;
    this.turned = n;
    const reach = (boss.attack?.reach ?? 3) - 0.2;
    for (let i = 0; i < 4; i++) {
      const a = -n * 1.571 + i * 0.4;
      const [x, z] = [boss.x + dirX(a) * reach, boss.z + dirZ(a) * reach];
      fx.dust(x, 0.05, z, 2, 0.3, 2, 0.4, EARTH, 0.65, 0.8);
      fx.sparks(x, 0.8, z, a - 1.57, 0.4, 2, 8, STEEL);
      if (i === 0) fx.chunks(fx.debris, x, 0.2, z, a - 1.2, 1, 4, 0.7);
    }
    if (n % 2) fx.marks.add(MARK.ring, boss.x, boss.z, reach * 1.16, 0.42, 0xff5a30, { power: 1.4 });
    fx.camera.shake(0.09);
  }

  /** The plough throws the floor to both sides. */
  private furrow(boss: Gravedigger): void {
    const { fx } = this;
    const n = Math.floor((boss.t * DIGGER.run.speed) / 0.62) + 1;
    if (n <= this.ploughed) return;
    this.ploughed = n;
    const [x, z] = [boss.x + dirX(boss.facing) * 1.5, boss.z + dirZ(boss.facing) * 1.5];
    if (n % 2) fx.marks.add(MARK.crack, x, z, 0.85, 9, 0x0a0807);
    for (const k of [1, -1]) {
      fx.dust(x, 0.1, z, 3, 0.25, 1.8, 0.4, EARTH, 0.75, 0.9);
      fx.chunks(fx.debris, x, 0.25, z, boss.facing + k * 1.1, 2, 4.6, 0.8);
    }
    fx.sparks(x, 0.15, z, boss.facing + Math.PI, 0.8, 4, 7, STEEL);
    fx.camera.shake(0.1);
  }
}
