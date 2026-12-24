import * as THREE from 'three';
import { UNQUIET } from '../../content/unquietOne.ts';
import { dirX, dirZ } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import type { UnquietOne } from '../../sim/entities/unquietOne.ts';
import type { World } from '../../sim/world.ts';
import type { UnquietActor } from '../characters/unquietActor.ts';
import { CURSE, DANGER, type Emitter, PALE, type Rgb, r } from './emitter.ts';
import { freeWay, MARK } from './groundMarks.ts';
import { BONE, GLOOM, type TombEffects, VOID_LIGHT } from './tombEffects.ts';

type EventOf<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>;

const GOLD: Rgb = [4.6, 3.1, 1.1];
const LAMPLIGHT: Rgb = [3.6, 1.9, 0.6];
/** Seconds between two rounds of small things in the air. */
const BEAT = 0.035;

/** What the Unquiet One does to its chamber. */
export class UnquietEffects {
  private readonly fx: Emitter;
  private readonly tomb: TombEffects;
  private timer = 0;
  private beat = 0;
  /** How long ago the curse has ended, or negative. */
  private peace = -1;
  private readonly rest = new THREE.Vector3();
  /** Where the light of the body goes while it is carried out of it. */
  private leaving = 0;

  constructor(fx: Emitter, tomb: TombEffects) {
    this.fx = fx;
    this.tomb = tomb;
  }

  clear(): void {
    this.peace = -1;
    this.leaving = 0;
  }

  windup(e: EventOf<'windup'>, world: World): void {
    const { fx } = this;
    const { marks } = fx;
    const body = world.enemies.find((n) => n.id === e.enemy);
    const a = body?.attack;
    if (!body || !a) return;
    const owner = e.enemy;
    const angle = body.facing;
    switch (a.kind) {
      case 'swing': {
        const reach = a.reach + a.lunge * 0.8;
        marks.add(MARK.sector, e.x, e.z, reach, e.duration, DANGER, {
          angle,
          arc: a.arc,
          owner,
          power: e.heavy ? 1.25 : 0.75,
        });
        break;
      }
      case 'charge': {
        const { far, reach } = UNQUIET.pass;
        marks.add(MARK.lane, e.x, e.z, reach, e.duration, DANGER, {
          angle,
          length: freeWay(world.field, e.x, e.z, angle, far) / 2,
          until: far,
          owner,
          power: 1.2,
        });
        break;
      }
      case 'pounce':
        marks.add(MARK.sector, body.goal.x, body.goal.z, a.reach, e.duration + a.active, DANGER, {
          owner,
          power: 1.25,
        });
        break;
      case 'fan':
        fx.motes(e.x, 1.8, e.z, 26, 0.9, 0.8, VOID_LIGHT, 0.8, 0.06);
        marks.add(MARK.ring, e.x, e.z, 2.4, e.duration, 0xff7a50, { power: 0.9 });
        break;
      case 'stalk':
        this.tomb.smoke(e.x, 0.4, e.z, 1.6);
        marks.add(MARK.ring, e.x, e.z, 2.6, e.duration, 0x9040ff, { power: 1.1 });
        break;
      case 'echo':
      case 'bend':
      case 'wisps':
      case 'tear':
        marks.add(MARK.ring, e.x, e.z, 3.4, e.duration, 0xa050ff, { power: 1 });
        fx.motes(e.x, 2, e.z, 20, 1, 1.4, CURSE, 1, 0.07);
        break;
      case 'roar':
        marks.add(MARK.ring, e.x, e.z, 4.6, e.duration, 0x9a50ff, { power: 1 });
        break;
    }
  }

  strike(e: EventOf<'strike'>, world: World): void {
    const { fx, tomb } = this;
    const { marks, lights, camera } = fx;
    const ahead = (d: number): [number, number] => [e.x + dirX(e.facing) * d, e.z + dirZ(e.facing) * d];
    switch (e.attack) {
      case 'bodyCut':
      case 'bodyCutAgain':
      case 'bodyCutLast': {
        const [x, z] = ahead(1.7);
        fx.sparks(x, 1.1, z, e.facing, 1.1, 12, 9, LAMPLIGHT);
        fx.dust(e.x, 0.05, e.z, 6, 0.35, 1.8, 0.3, BONE, 0.45, 0.7);
        camera.shake(e.attack === 'bodyCutLast' ? 0.24 : 0.12);
        break;
      }
      case 'bodyCleave': {
        const [x, z] = ahead(2.6);
        tomb.crash(x, z, 1.7, e.facing);
        fx.sparks(x, 0.4, z, e.facing, 1.4, 30, 11, LAMPLIGHT);
        break;
      }
      case 'bodyPass':
      case 'bodyPassAgain':
        tomb.smoke(e.x, 0.8, e.z, 1.6);
        for (const d of [0.8, 2.4, 4, 5.6]) {
          const [x, z] = ahead(d);
          fx.dust(x, 0.6, z, 5, 0.4, 1, 0.5, GLOOM, 0.85, 0.7);
          fx.sparks(x, 0.9, z, e.facing, 0.3, 5, 10, VOID_LIGHT);
        }
        lights.flash(e.x, 1.4, e.z, 0x9a50ff, 26, 0.3);
        camera.shake(0.26);
        break;
      case 'bodyDodge':
        tomb.smoke(e.x, 0.7, e.z, 0.9);
        break;
      case 'bodySplinters':
      case 'spiritVolley':
        marks.add(MARK.ring, e.x, e.z, 3, 0.35, 0xb070ff, { power: 1.4 });
        lights.flash(e.x, 1.8, e.z, 0xa060ff, 26, 0.3);
        camera.shake(0.18);
        break;
      case 'spiritEcho':
      case 'spiritEchoAgain':
        lights.flash(e.x, 3, e.z, 0xb090ff, 26, 0.4);
        break;
      case 'darkClaw':
      case 'darkClawAgain': {
        const [x, z] = ahead(1.5);
        for (const k of [-0.7, -0.25, 0.25, 0.7]) fx.sparks(x, 1, z, e.facing + k, 0.14, 7, 11, VOID_LIGHT);
        camera.shake(0.2);
        break;
      }
      case 'darkReap':
        marks.add(MARK.ring, e.x, e.z, 4, 0.36, 0xc080ff, { power: 2 });
        for (let i = 0; i < 14; i++) fx.sparks(e.x, 0.9, e.z, (i / 14) * 6.28, 0.12, 4, 14, VOID_LIGHT);
        fx.dust(e.x, 0.05, e.z, 16, 1.6, 3.4, 0.44, BONE, 0.5, 0.9);
        lights.flash(e.x, 1.5, e.z, 0xb070ff, 36, 0.35);
        camera.shake(0.45);
        break;
      case 'darkSink':
        tomb.smoke(e.x, 0.6, e.z, 2.2);
        break;
      case 'darkRise': {
        const [x, z] = ahead(1.4);
        tomb.smoke(e.x, 1, e.z, 1.8);
        tomb.crash(x, z, 1.4, e.facing);
        break;
      }
      case 'darkSnuff':
        tomb.smoke(e.x, 1, e.z, 1.6);
        break;
      case 'darkTear':
        tomb.crash(e.x, e.z, 1.5);
        break;
      case 'spiritCry':
        this.cry(e.x, e.z);
        break;
    }
    void world;
  }

  private cry(x: number, z: number): void {
    const { fx } = this;
    for (let i = 0; i < 4; i++)
      fx.marks.add(MARK.ring, x, z, 4 + i * 2.6, 0.5 + i * 0.2, i % 2 ? 0xd0a0ff : 0x9040ff, { power: 2 });
    for (let i = 0; i < 16; i++) fx.sparks(x, 1.8, z, (i / 16) * 6.28, 0.2, 5, 14, VOID_LIGHT);
    fx.motes(x, 1.4, z, 90, 1.4, 3, CURSE, 1.8, 0.08);
    fx.dust(x, 0.1, z, 26, 2, 6, 0.6, BONE, 0.5, 1.3);
    fx.lights.flash(x, 2.6, z, 0xb070ff, 70, 1);
    fx.camera.shake(1);
    fx.camera.hit(0.05);
  }

  handle(e: SimEvent, world: World): void {
    const { fx, tomb } = this;
    const { marks, lights, camera } = fx;
    switch (e.type) {
      case 'husk':
        // Somebody falls over who should have been allowed to a long time ago.
        this.leaving = 1.6;
        this.rest.set(e.x, 0, e.z);
        fx.motes(e.x, 1.4, e.z, 80, 0.5, 3.4, CURSE, 1.8, 0.08);
        fx.dust(e.x, 0.6, e.z, 14, 0.5, 1.8, 0.6, GLOOM, 0.85, 1.4);
        marks.add(MARK.ring, e.x, e.z, 4.6, 0.7, 0xc090ff, { power: 1.8 });
        lights.flash(e.x, 1.8, e.z, 0xb080ff, 50, 0.9);
        camera.shake(0.5);
        break;
      case 'land':
        // Onto a candle that burned until now.
        tomb.crash(e.x, e.z, 1.7);
        break;
      case 'echo':
        if (e.phase === 'aim') {
          marks.add(MARK.curse, e.x, e.z, 2.6, e.duration + 0.2, 0x8a50ff, { power: 1.2 });
          break;
        }
        fx.motes(e.x, 1.2, e.z, 36, 1, 1.8, VOID_LIGHT, 1.1, 0.07);
        fx.camera.shake(0.45);
        fx.camera.hit(0.03);
        break;
      case 'echoGone':
        for (let i = 0; i < 4; i++) fx.chunks(fx.shards, e.x, 1 + i * 0.5, e.z, i * 1.6, 9, 6, 1.1);
        fx.motes(e.x, 1.4, e.z, 80, 0.9, 2.8, VOID_LIGHT, 1.6, 0.08);
        marks.add(MARK.ring, e.x, e.z, 4, 0.5, 0xd0b0ff, { power: 2 });
        lights.flash(e.x, 1.8, e.z, 0xc0a0ff, 50, 0.5);
        camera.shake(0.6);
        camera.hit(0.05);
        break;
      case 'ritual':
        this.ritual(e);
        break;
      case 'peace':
        this.peace = 0;
        break;
      case 'boss':
        if (e.event === 'cart') {
          // It falls to the ground: now is the time.
          tomb.crash(e.x, e.z, 2.2);
          fx.motes(e.x, 1, e.z, 60, 1, 2.4, GOLD, 1.4, 0.07);
          marks.add(MARK.ring, e.x, e.z, 4.6, 0.6, 0xffe0a0, { power: 1.8 });
          lights.flash(e.x, 2, e.z, 0xffe0c0, 46, 0.5);
          camera.shake(0.8);
          camera.hit(0.06);
        } else if (e.event === 'won') this.farewell(e.x, e.z);
        break;
    }
    void world;
  }

  private ritual(e: EventOf<'ritual'>): void {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    switch (e.phase) {
      case 'begin':
        this.cry(e.x, e.z);
        break;
      case 'touch':
        marks.add(MARK.ring, e.x, e.z, 1.9, 0.5, 0xffd070, { power: 1.5 });
        fx.motes(e.x, 0.2, e.z, 18, 0.9, 1.4, GOLD, 1, 0.05);
        break;
      case 'broken':
        marks.add(MARK.ring, e.x, e.z, 1.6, 0.35, 0xff5030, { power: 1.4 });
        fx.sparks(e.x, 0.3, e.z, 0, 3.1, 24, 6, GOLD);
        camera.shake(0.2);
        break;
      case 'set':
        for (let i = 0; i < 3; i++)
          marks.add(MARK.ring, e.x, e.z, 3 + i * 3.4, 0.6 + i * 0.35, 0xb0d0ff, { power: 1.9 });
        fx.motes(e.x, 0.4, e.z, 90, 0.9, 4, PALE, 1.8, 0.07);
        fx.motes(e.x, 0.4, e.z, 40, 0.8, 3, GOLD, 1.6, 0.05);
        fx.dust(e.x, 0.05, e.z, 18, 1, 2.4, 0.44, BONE, 0.5, 1.1);
        lights.flash(e.x, 1.6, e.z, 0xc8dcff, 60, 0.9);
        camera.shake(0.7);
        camera.hit(0.06);
        break;
    }
  }

  /** It is allowed to sleep. The light goes up, not out. */
  private farewell(x: number, z: number): void {
    const { fx } = this;
    for (let i = 0; i < 4; i++)
      fx.marks.add(MARK.ring, x, z, 5 + i * 3, 0.9 + i * 0.35, i % 2 ? 0xffe8c0 : 0xb8d0ff, { power: 1.6 });
    fx.motes(x, 1.6, z, 140, 1.4, 3.4, PALE, 2.6, 0.08);
    fx.lights.flash(x, 3, z, 0xe0e8ff, 80, 1.6);
    fx.camera.shake(0.7);
  }

  // ---- Everything that goes on for longer than a moment

  /** Light and small things around it. The lamp in its hand has a light of its own. */
  follow(boss: UnquietOne, actor: UnquietActor, dt: number): void {
    const { fx } = this;
    this.timer += dt;
    this.beat = Math.min(3, Math.floor(this.timer / BEAT));
    this.timer %= BEAT;
    const { spirit, lamp } = actor;
    const outside = boss.husk !== null;
    const gone = lamp.empty;
    // His lamp burns until he lies on the floor.
    const shines = gone < 0 ? 1 : Math.max(0, 1 - gone / 1.6);
    if (shines > 0) {
      const { x, y, z } = lamp.lamp;
      fx.flare(x, y, z, 0.24 * shines, LAMPLIGHT, 0.05, 0.4);
      fx.flare(x, y, z, 0.62 * shines, [0.9, 0.42, 0.2], 0.05, 0.16);
    }
    this.leaving = Math.max(0, this.leaving - dt);
    const seen = actor.shown * (1 - boss.veil * 0.8);
    for (let i = 0; i < this.beat; i++) {
      if (this.leaving > 0) fx.motes(this.rest.x, r(0.2, 2.2), this.rest.z, 3, 0.4, 2.4, CURSE, 1.2, 0.07);
      if (!outside) {
        if (boss.state === 'windup' || boss.state === 'attack')
          fx.motes(lamp.lamp.x, lamp.lamp.y, lamp.lamp.z, 1, 0.12, 0.5, LAMPLIGHT, 0.6, 0.05);
        // Threads that hold him: they only show when somebody pulls.
        if (actor.shown > 0.1)
          fx.motes(boss.x + r(-0.5, 0.5), r(1.6, 3.4), boss.z + r(-0.5, 0.5), 1, 0.05, 1.6, CURSE, 0.5, 0.04);
        continue;
      }
      if (boss.state === 'dead') {
        fx.motes(boss.x + r(-1, 1), r(0.6, 3), boss.z + r(-1, 1), 3, 0.5, 2.6, PALE, 2.2, 0.06);
        continue;
      }
      if (boss.sunken) {
        fx.dust(boss.x, 0.1, boss.z, 1, 0.7, 0.6, 0.5, GLOOM, 0.8, 1);
        fx.motes(boss.x, 0.1, boss.z, 1, 0.8, 1.2, CURSE, 0.7, 0.055);
        continue;
      }
      if (Math.random() < 0.5 * seen)
        fx.dust(boss.x + r(-0.6, 0.6), r(0.3, 1), boss.z + r(-0.6, 0.6), 1, 0.3, 0.4, 0.55, GLOOM, 0.6, 1.3);
      if (actor.power > 0.2)
        for (const c of spirit.claws)
          if (Math.random() < 0.7) fx.motes(c.x, c.y, c.z, 1, 0.08, 0.2, VOID_LIGHT, 0.4, 0.05);
      // It lies on the ground and can be struck.
      if (boss.state === 'stagger' && Math.random() < 0.7)
        fx.motes(spirit.heart.x, spirit.heart.y + 0.5, spirit.heart.z, 1, 0.9, 0.7, GOLD, 0.6, 0.085);
      if (boss.ritual) {
        // Every seal pulls at it.
        for (const s of boss.seats) {
          if (!s.done || Math.random() > 0.6) continue;
          const u = r(0, 1);
          fx.motes(
            s.x + (boss.x - s.x) * u,
            0.5 + u * 1.6,
            s.z + (boss.z - s.z) * u,
            1,
            0.12,
            0.4,
            PALE,
            0.6,
            0.06,
          );
        }
        for (const s of boss.seats)
          if (!s.done && s.filled > 0.03)
            fx.motes(s.x + r(-1, 1), 0.1, s.z + r(-1, 1), 1, 0.3, 2 + s.filled * 3, GOLD, 0.8, 0.055);
      }
    }
    // Its hands glow when they are about to do something, and its face is the last thing that can be seen of it.
    if (outside && !boss.sunken && boss.state !== 'dead') {
      if (actor.power > 0.05)
        for (const w of spirit.wrists)
          fx.flare(w.x, w.y, w.z, 0.2 + actor.power * 0.26, VOID_LIGHT, 0.05, actor.power * 0.3 * seen);
      fx.flare(spirit.face.x, spirit.face.y, spirit.face.z, 0.3, [1.4, 0.8, 3], 0.05, 0.25 + seen * 0.2);
    }
  }

  update(world: World, dt: number): void {
    if (this.peace < 0) return;
    const before = this.peace;
    this.peace += dt;
    if (this.peace > 9) this.peace = -1;
    const boss = world.realm?.bosses.find((b) => b.spot.kind === 'unquietOne');
    if (!boss) return;
    // All those whom it has kept go home.
    if (Math.floor(before * 14) === Math.floor(this.peace * 14)) return;
    const a = r(0, 6.28);
    const d = r(1, UNQUIET.arena);
    this.fx.motes(boss.spot.x + dirX(a) * d, 0.2, boss.spot.z + dirZ(a) * d, 2, 0.2, 2.2, PALE, 2.8, 0.08);
  }
}
