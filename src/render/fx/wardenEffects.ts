import * as THREE from 'three';
import { WARDEN_MOVES as MOVES, WARDEN } from '../../content/warden.ts';
import { damp, dirX, dirZ, lerpAngle } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import type { Enemy } from '../../sim/entities/enemy.ts';
import { FrostWarden } from '../../sim/entities/warden.ts';
import type { World } from '../../sim/world.ts';
import type { WardenActor } from '../characters/wardenActor.ts';
import type { BossView } from '../scene/bossView.ts';
import { ColdBeam } from './coldBeam.ts';
import { CURSE, DANGER, type Emitter, ICE, type Rgb, r, STEEL } from './emitter.ts';
import { type FrostEffects, POWDER } from './frostEffects.ts';
import { MARK } from './groundMarks.ts';

type EventOf<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>;

const SNOW: Rgb = [0.6, 0.7, 0.8];
/** Seconds between two rounds of small things in the air. */
const BEAT = 0.03;
const to = new THREE.Vector3();

/** What the Frost Warden does to the lake, and the storm that comes with her. */
export class WardenEffects {
  readonly beam = new ColdBeam();
  /** Where the cold touches the floor closest to the hero. Her light goes there while it burns. */
  readonly touch = new THREE.Vector3();
  private readonly fx: Emitter;
  private readonly view: BossView;
  private readonly frost: FrostEffects;
  private power = 0;
  private timer = 0;
  private shielded = true;
  private turned = 0;
  private gust = 0;

  constructor(fx: Emitter, view: BossView, frost: FrostEffects) {
    this.fx = fx;
    this.view = view;
    this.frost = frost;
  }

  clear(): void {
    this.beam.hide();
    this.power = this.gust = 0;
    this.shielded = true;
  }

  /** The warnings on the floor. Leaps are painted like those of everybody else. */
  windup(e: EventOf<'windup'>, world: World): void {
    const { marks } = this.fx;
    const body = world.enemies.find((n) => n.id === e.enemy);
    if (!(body instanceof FrostWarden) || !body.attack) return;
    const a = body.attack;
    const angle = body.facing;
    const owner = e.enemy;
    switch (a.kind) {
      case 'swing':
        marks.add(MARK.sector, e.x, e.z, a.reach + a.lunge, e.duration, DANGER, {
          angle,
          arc: a.arc,
          owner,
          power: e.heavy ? 1.25 : 0.66,
        });
        break;
      case 'charge':
        marks.add(MARK.lane, e.x, e.z, WARDEN.run.reach, e.duration, DANGER, {
          angle,
          length: 13,
          owner,
          power: 1.1,
        });
        break;
      case 'spin':
        marks.add(MARK.sector, e.x, e.z, a.reach, e.duration, DANGER, { owner, power: 1.1 });
        break;
      case 'hurl': {
        const { count, apart, shape } = WARDEN.hail;
        const n = count[body.phase];
        for (let i = 0; i < n; i++)
          marks.add(MARK.lane, e.x, e.z, shape.half * 1.7, e.duration, DANGER, {
            angle,
            offset: (i - (n - 1) / 2) * apart,
            length: 7,
            owner,
            power: 0.8,
          });
        break;
      }
      case 'beam': {
        // Where it begins, and in which direction it will wander.
        const { sweep, half, length } = WARDEN.beam;
        for (const [k, power] of [
          [0, 1.3],
          [0.32, 0.5],
          [0.64, 0.3],
          [0.96, 0.16],
        ])
          marks.add(MARK.lane, e.x, e.z, half * 1.5, e.duration, DANGER, {
            angle,
            offset: body.beam.side * (k - sweep / 2),
            length: length / 2,
            owner,
            power,
          });
        break;
      }
      case 'line':
        marks.add(MARK.ring, e.x, e.z, 2.6, e.duration, 0x70c8ff, { power: 1 });
        break;
      case 'call':
        marks.add(MARK.ring, e.x, e.z, 5, e.duration, 0xc8ecff, { power: 1 });
        this.gust = 0.4;
        break;
      case 'roar':
        marks.add(MARK.ring, e.x, e.z, 3, e.duration, 0x9a50ff, { power: 0.8 });
        break;
    }
  }

  strike(e: EventOf<'strike'>): void {
    const { fx, frost, view } = this;
    const { marks, lights, camera } = fx;
    const ahead = (d: number): [number, number] => [e.x + dirX(e.facing) * d, e.z + dirZ(e.facing) * d];
    switch (e.attack) {
      case MOVES.thrust.id:
      case MOVES.thrustAgain.id: {
        const [x, z] = ahead(3);
        fx.sparks(x, 1.1, z, e.facing, 0.35, 12, 9, ICE);
        frost.puff(x, 0.9, z, 3, 0.2);
        frost.powder(e.x, e.z, 4, 0.3, e.facing);
        camera.kick(e.facing, 0.08);
        break;
      }
      case MOVES.sweep.id:
        for (const d of [-1.3, -0.65, 0, 0.65, 1.3])
          frost.powder(
            e.x + dirX(e.facing + d) * 2.8,
            e.z + dirZ(e.facing + d) * 2.8,
            4,
            0.35,
            e.facing + d + 1.57,
          );
        camera.shake(0.2);
        break;
      case MOVES.lunge.id: {
        const [x, z] = ahead(2.9);
        frost.crash(x, z, 1.5, e.facing);
        this.ridge(x, z, e.facing, 5, 0.7);
        camera.kick(e.facing, 0.25);
        camera.hit(0.02);
        break;
      }
      case MOVES.bash.id: {
        const [x, z] = ahead(1.4);
        fx.sparks(x, 1.3, z, e.facing, 0.8, 18, 9, ICE);
        fx.chunks(fx.ice, x, 1.2, z, e.facing, 5, 4, 0.7);
        marks.add(MARK.ring, x, z, 1.8, 0.32, 0xc8ecff, { power: 1.2 });
        frost.powder(x, z, 6, 0.5, e.facing);
        camera.shake(0.35);
        break;
      }
      case MOVES.lance.id:
      case MOVES.lanceAgain.id:
        frost.powder(e.x, e.z, 16, 0.7, e.facing + Math.PI);
        marks.add(MARK.ring, e.x, e.z, 2, 0.35, 0x9fdcff, { power: 1 });
        camera.shake(0.3);
        break;
      case MOVES.spikes.id: {
        const [x, z] = ahead(0.9);
        frost.crash(x, z, 1.2, e.facing);
        marks.add(MARK.ice, x, z, 2, 2.6, 0x5fb4e8, { power: 0.9 });
        lights.flash(x, 1, z, 0x80d0ff, 26, 0.4);
        break;
      }
      case MOVES.hail.id: {
        const [x, z] = ahead(1.2);
        fx.flare(x, 1.2, z, 1, [0.9, 2, 3.2], 0.14, 0.8);
        fx.sparks(x, 1.2, z, e.facing, 0.9, 26, 11, ICE);
        frost.puff(x, 1, z, 8, 0.6);
        camera.kick(e.facing + Math.PI, 0.12);
        break;
      }
      case MOVES.beam.id: {
        const [x, z] = ahead(1);
        fx.flare(x, 1.3, z, 1.8, [1, 2.4, 3.6], 0.25, 0.9);
        frost.puff(e.x, 0.4, e.z, 16, 1.4);
        lights.flash(e.x, 1.8, e.z, 0x90d8ff, 50, 0.5);
        camera.shake(0.7);
        break;
      }
      case MOVES.gale.id:
        marks.add(MARK.ring, e.x, e.z, 14, 0.9, 0xc8ecff, { power: 1.4 });
        frost.puff(e.x, 0.6, e.z, 24, 2);
        for (let i = 0; i < 12; i++) fx.sparks(e.x, 1.4, e.z, (i / 12) * 6.28, 0.3, 4, 14, ICE);
        camera.shake(0.6);
        break;
      case MOVES.skate.id:
        frost.powder(e.x, e.z, 10, 0.4, e.facing + Math.PI);
        break;
      case MOVES.leap.id:
      case MOVES.leapAgain.id:
        frost.powder(e.x, e.z, 18, 0.7, e.facing);
        marks.add(MARK.crack, e.x, e.z, 1.3, 8, 0x18303e);
        fx.chunks(fx.ice, e.x, 0.2, e.z, r(0, 6), 6, 3.6, 0.7);
        camera.shake(0.25);
        break;
      case MOVES.dance.id:
        this.turned = 0;
        frost.powder(e.x, e.z, 14, 1, e.facing);
        camera.shake(0.25);
        break;
      case MOVES.vow.id:
        marks.add(MARK.ring, e.x, e.z, WARDEN.push.reach, 0.8, 0x9fdcff, { power: 2 });
        marks.add(MARK.ring, e.x, e.z, WARDEN.push.reach * 0.7, 0.6, 0xb080ff, { power: 1.4 });
        for (let i = 0; i < 12; i++) {
          fx.sparks(e.x, 1.6, e.z, (i / 12) * 6.28, 0.25, 6, 13, i % 2 ? ICE : CURSE);
          view.burst(e.x + dirX(i * 0.52) * 2.2, e.z + dirZ(i * 0.52) * 2.2, i * 0.52, r(0.6, 1.1));
        }
        frost.puff(e.x, 0.4, e.z, 26, 2);
        fx.motes(e.x, 1, e.z, 50, 1, 3, CURSE, 1.6, 0.08);
        lights.flash(e.x, 2.4, e.z, 0x90c8ff, 60, 1);
        camera.shake(1);
        camera.hit(0.05);
        break;
    }
  }

  /** A row of ice that grows in the direction of a blow. */
  private ridge(x: number, z: number, angle: number, count: number, size: number): void {
    for (let i = 0; i < count; i++) {
      const d = i * 0.42;
      const s = r(-0.3, 0.3);
      this.view.burst(
        x + dirX(angle) * d + dirZ(angle) * s,
        z + dirZ(angle) * d - dirX(angle) * s,
        angle + r(-0.5, 0.5),
        size * r(0.8, 1.2) * (1 - i / (count * 1.6)),
      );
    }
  }

  handle(e: SimEvent): void {
    const { fx, frost, view } = this;
    const { marks, lights, camera } = fx;
    switch (e.type) {
      case 'iceBurst':
        // Thorns of ice, not a body that bursts.
        for (let i = 0; i < 9; i++) {
          const a = i * 0.785 + r(-0.2, 0.2);
          const d = i === 8 ? 0 : e.radius * r(0.42, 0.78);
          view.burst(e.x + dirX(a) * d, e.z + dirZ(a) * d, a, i === 8 ? 1.35 : r(0.75, 1.1), 1);
        }
        marks.add(MARK.ring, e.x, e.z, e.radius * 1.2, 0.35, 0x9fdcff, { power: 1.6 });
        marks.add(MARK.crack, e.x, e.z, e.radius * 0.9, 9, 0x18303e);
        fx.chunks(fx.ice, e.x, 0.5, e.z, r(0, 6), 7, 5, 0.8);
        frost.powder(e.x, e.z, 9, 0.7, r(0, 6));
        lights.flash(e.x, 1, e.z, 0x80d0ff, 20, 0.28);
        camera.shake(0.24);
        break;
      case 'land':
        frost.crash(e.x, e.z, 2.1, e.facing);
        for (let i = 0; i < 8; i++)
          view.burst(e.x + dirX(i * 0.785) * 1.1, e.z + dirZ(i * 0.785) * 1.1, i * 0.785, r(0.6, 1));
        frost.puff(e.x, 0.2, e.z, 12, 1);
        camera.shake(0.7);
        camera.hit(0.03);
        break;
      case 'bareIce':
        view.clearSnow(e.x, e.z);
        this.gust = 2.4;
        lights.flash(e.x, 2, e.z, 0xb0e4ff, 60, 1.4);
        camera.shake(0.8);
        break;
      case 'gale':
        camera.shake(0.4);
        break;
      case 'pillarWorn':
        for (const y of [0.5, 1.4, 2.4]) fx.chunks(fx.ice, e.x, y, e.z, r(0, 6), 5, 3.4, 0.9);
        fx.sparks(e.x, 1.3, e.z, 0, 3.1, 26, 8, ICE);
        frost.puff(e.x, 1.2, e.z, 7, 0.5);
        lights.flash(e.x, 1.6, e.z, 0xb0e4ff, 22, 0.35);
        camera.shake(0.25);
        break;
      case 'pillar':
        for (let i = 0; i < 6; i++) fx.chunks(fx.ice, e.x, 0.5 + i * 0.5, e.z, i * 1.05, 8, 6, 1.6);
        break;
    }
  }

  /** The shield breaks into a cloud of ice. */
  private shatter(actor: WardenActor): void {
    const { fx } = this;
    const { x, y, z } = actor.boss;
    for (let i = 0; i < 6; i++) fx.chunks(fx.ice, x, y + (i - 2) * 0.22, z, i * 1.05, 8, 6.4, 1.7);
    fx.sparks(x, y, z, 0, 3.15, 50, 12, ICE);
    fx.sparks(x, y, z, 0, 3.15, 16, 9, STEEL);
    this.frost.puff(x, y, z, 14, 0.7);
    fx.marks.add(MARK.ring, x, z, 3.4, 0.5, 0xc8ecff, { power: 1.8 });
    fx.lights.flash(x, y + 0.4, z, 0xc0e8ff, 48, 0.5);
    fx.camera.shake(0.7);
    fx.camera.hit(0.05);
  }

  /** Everything that hangs on her body. Called for every picture while she is near. */
  follow(world: World, e: Enemy, actor: WardenActor, alpha: number, dt: number): void {
    if (!(e instanceof FrostWarden)) return;
    const { fx } = this;
    const hasShield = e.shield && e.state !== 'dead';
    if (this.shielded && !hasShield) this.shatter(actor);
    this.shielded = hasShield;

    // ---- The stream of cold
    const { on, angle, pangle, length } = e.beam;
    this.power += ((on ? 1 : 0) - this.power) * damp(on ? 26 : 14, dt);
    const from = actor.point;
    const a = on ? lerpAngle(pangle, angle, alpha) : angle;
    to.set(e.x + dirX(a) * length, 0.35, e.z + dirZ(a) * length);
    this.beam.show(from, to, WARDEN.beam.half, this.power, dt);
    const p = world.player;
    const near = Math.min(length, Math.max(1.5, (p.x - e.x) * dirX(a) + (p.z - e.z) * dirZ(a)));
    this.touch.set(e.x + dirX(a) * near, 1.5, e.z + dirZ(a) * near);
    if (on) fx.camera.shake(dt * 1.8);

    this.timer += dt;
    const beats = Math.min(3, Math.floor(this.timer / BEAT));
    this.timer %= BEAT;
    for (let i = 0; i < beats; i++) {
      if (on) {
        fx.sparks(to.x, 0.8, to.z, a + Math.PI, 1.3, 5, 8, ICE);
        fx.dust(to.x, 0.5, to.z, 2, 0.4, 2, 0.5, SNOW, 0.4, 0.8);
        for (let k = 0; k < 3; k++) {
          const d = r(1, length);
          const [x, z] = [e.x + dirX(a) * d, e.z + dirZ(a) * d];
          fx.motes(x, 0.7, z, 1, 0.35, 0.6, ICE, 0.7, 0.05);
          if (k === 0) fx.dust(x, 0.05, z, 1, 0.3, 1.1, 0.36, POWDER, 0.42, 0.9);
        }
      } else if (actor.charge > 0.05) {
        // Cold gathers in the point of the spear.
        const t = r(0, 6.28);
        const d = 1.5 * (1.1 - actor.charge * 0.5);
        fx.flare(from.x, from.y, from.z, 0.22 + actor.charge * 0.7, [0.5, 1.4, 2.4], 0.06, 0.8);
        fx.blow(
          from.x + dirX(t) * d,
          from.y + r(-0.5, 0.6),
          from.z + dirZ(t) * d,
          -dirX(t),
          -dirZ(t),
          4.6,
          0.1,
          SNOW,
          0.5,
          0.3,
        );
      }
      this.trailOf(e, actor);
    }
    if (e.state === 'attack' && e.attack === MOVES.dance) this.whirl(e);
  }

  /** Small things around a body that glides, waits or falls. */
  private trailOf(e: FrostWarden, actor: WardenActor): void {
    const { fx, frost } = this;
    const { heart } = actor;
    if (e.state === 'dead') {
      if (e.t > 1 && e.t < 5.6) {
        fx.motes(heart.x, 0.4, heart.z, 2, 0.6, 2.2, e.t % 0.3 < 0.15 ? CURSE : ICE, 2, 0.07);
      }
      return;
    }
    const gliding =
      e.state === 'attack' &&
      (e.attack?.kind === 'charge' || e.attack?.kind === 'hop' || e.attack?.kind === 'spin');
    if (gliding) {
      fx.dust(e.x, 0.05, e.z, 2, 0.3, 1.5, 0.34, POWDER, 0.55, 0.8);
      fx.sparks(e.x, 0.06, e.z, e.facing + Math.PI, 0.5, 4, 7, ICE);
    }
    if (e.state === 'windup' && e.attack?.heavy && Math.random() < 0.5)
      fx.motes(actor.point.x, actor.point.y, actor.point.z, 1, 0.1, 0.5, ICE, 0.5, 0.06);
    if (Math.random() < 0.16 + e.phase * 0.16)
      fx.motes(heart.x, r(0.4, 2), heart.z, 1, 0.6, 0.9, ICE, 1.1, 0.045);
    if (e.phase === 2 && Math.random() < 0.3)
      fx.motes(heart.x, heart.y, heart.z, 1, 0.2, 1.4, CURSE, 0.8, 0.05);
    // She can be hurt now.
    if (e.aside > 0.1 && Math.random() < 0.5) {
      const t = r(0, 6.28);
      fx.motes(e.x + dirX(t) * 0.7, 2.1, e.z + dirZ(t) * 0.7, 1, 0.05, 0.2, [4.6, 3.1, 1.1], 0.4, 0.08);
    }
    if (e.state === 'idle' && Math.random() < 0.05) frost.puff(heart.x, 1.7, heart.z + 0.3, 1, 0.05);
  }

  private whirl(e: FrostWarden): void {
    const n = Math.floor(e.t / (WARDEN.spin.turn / 4)) + 1;
    if (n <= this.turned) return;
    this.turned = n;
    const reach = MOVES.dance.reach - 0.2;
    for (let i = 0; i < 4; i++) {
      const a = -n * 1.571 + i * 0.4;
      this.frost.powder(e.x + dirX(a) * reach, e.z + dirZ(a) * reach, 2, 0.25, a - 1.57);
    }
    if (n % 2) this.fx.marks.add(MARK.ring, e.x, e.z, reach * 1.18, 0.42, 0xff5a30, { power: 1.5 });
    this.fx.camera.shake(0.08);
  }

  /** The storm, whoever it carries. */
  storm(world: World, dt: number): void {
    const { fx, view } = this;
    const p = world.player;
    const { wind } = world.cold;
    this.gust = Math.max(0, this.gust - dt);
    const strength = Math.min(1, Math.max(wind.left, this.gust));
    if (view.clearing > 0) {
      // The edge of the snow is torn up and rolls away.
      const { x, z } = view.eye;
      const n = Math.min(26, 6 + view.clearing * 1.4) * Math.min(1, dt * 40);
      for (let i = 0; i < n; i++) {
        const a = r(0, 6.28);
        const d = view.clearing + r(-0.6, 1);
        const [px, pz] = [x + dirX(a) * d, z + dirZ(a) * d];
        if (world.field.distance(px, pz) < 0.1) continue;
        fx.blow(px, r(0.1, 0.9), pz, dirX(a), dirZ(a), r(4, 9), r(0.3, 0.75), SNOW, 0.5, 0.8);
      }
      fx.camera.shake(dt * 2);
    }
    if (strength <= 0) return;
    const angle = wind.left > 0 ? wind.angle : r(0, 6.28);
    const [dx, dz] = [dirX(angle), dirZ(angle)];
    const n = strength * Math.min(1, dt * 45);
    for (let i = 0; i < 7; i++) {
      if (Math.random() > n) continue;
      const [x, z] = [p.x - dx * 5 + r(-13, 13), p.z - dz * 4 + r(-8, 8)];
      if (world.field.distance(x, z) < 0.3) continue;
      fx.gust(x, r(0.2, 2.2), z, dx, dz, r(12, 19), ICE);
      if (i < 3) fx.blow(x, r(0.1, 1.2), z, dx, dz, r(7, 11), r(0.3, 0.7), SNOW, 0.26, 0.7);
    }
  }
}
