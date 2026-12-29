import * as THREE from 'three';
import { RIFT, SHARD, WELL } from '../../content/tomb.ts';
import { dirX, dirZ, lerp } from '../../shared/math.ts';
import type { SpearShape } from '../../sim/combat/spears.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import type { Enemy } from '../../sim/entities/enemy.ts';
import type { World } from '../../sim/world.ts';
import type { EnemyActor } from '../characters/enemyLook.ts';
import { CasterActor, ShadeActor, SingerActor, TombGuardianActor } from '../characters/tombEnemy.ts';
import type { BossView } from '../scene/bossView.ts';
import type { TombView } from '../scene/tombView.ts';
import { CURSE, DANGER, type Emitter, PALE, type Rgb, r, SOOT } from './emitter.ts';
import type { FlameField } from './flames.ts';
import { freeWay, MARK } from './groundMarks.ts';

type EventOf<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>;

const OWNER = { rift: 18e6, well: 19e6, spears: 20e6 } as const;
/** Dust of old bones. */
export const BONE: Rgb = [0.21, 0.2, 0.22];
/** Darkness that lies in the air like smoke. */
export const GLOOM: Rgb = [0.02, 0.012, 0.04];
/** The light of the void. */
export const VOID_LIGHT: Rgb = [1.1, 0.5, 3.6];
/** Warm light of a candle. */
const WAX: Rgb = [4.2, 2.3, 0.7];
/** Everything of the hero is pale blue. */
const OWN = 0x9cc4ff;
const VIOLET = 0x9040ff;

/** Everything the tomb and its dead do: cracks, wells, candles, shadows, threads and crystals. */
export class TombEffects {
  /** The things themselves. There are none before the tombs have been loaded. */
  view: TombView | null = null;
  private readonly fx: Emitter;
  private readonly boss: BossView;
  private timer = 0;
  private readonly cracked = new THREE.Vector3();

  constructor(fx: Emitter, boss: BossView) {
    this.fx = fx;
    this.boss = boss;
  }

  clear(): void {
    this.view?.clear();
  }

  /** A blow that breaks the floor of a tomb. */
  crash(x: number, z: number, size: number, angle = r(0, 6)): void {
    const { fx } = this;
    fx.marks.add(MARK.crack, x, z, 1.05 * size, 10, 0x0a0810);
    fx.marks.add(MARK.ring, x, z, 1.6 * size, 0.38, 0xff9050, { power: 1.1 });
    fx.dust(x, 0.05, z, 12 * size, 0.45 * size, 2.8, 0.44, BONE, 0.55, 1);
    fx.sparks(x, 0.2, z, angle, 3, 12 * size, 7, VOID_LIGHT);
    for (let i = 0; i < 2 * size; i++) fx.chunks(fx.debris, x, 0.25, z, r(0, 6.3), 5, 4, 0.8);
    fx.lights.flash(x, 0.9, z, 0xa060ff, 16 * size, 0.24);
    fx.camera.shake(0.26 * size);
  }

  /** Something appears out of the dark, or goes back into it. */
  smoke(x: number, y: number, z: number, size = 1): void {
    this.fx.dust(x, y, z, 9 * size, 0.35 * size, 1.6, 0.46, GLOOM, 0.85, 0.9);
    this.fx.motes(x, y, z, 12 * size, 0.35 * size, 1.2, CURSE, 0.8, 0.055);
  }

  /** Paints the warning on the floor. True if nothing else has to be shown. */
  windup(e: EventOf<'windup'>, enemy: Enemy, world: World): boolean {
    const { fx } = this;
    const { marks } = fx;
    const lane = (half: number, long: number, power: number): void => {
      marks.add(MARK.lane, e.x, e.z, half, e.duration, DANGER, {
        angle: enemy.facing,
        length: freeWay(world.field, e.x, e.z, enemy.facing, long) / 2,
        until: long,
        owner: e.enemy,
        power,
      });
    };
    switch (e.attack) {
      case 'handGrab':
        lane(0.5 * enemy.size, 3.3, 0.8);
        return true;
      case 'shardVolley':
        lane(SHARD.half * 1.35, SHARD.range, 0.85);
        fx.motes(e.x, 1.8, e.z, 14, 0.7, 0.6, VOID_LIGHT, 0.8, 0.05);
        return true;
      case 'gravePierce':
        lane(0.62 * enemy.size, 6.1 * enemy.size, 1.1);
        return true;
      case 'riposte':
        marks.add(MARK.sector, e.x, e.z, 3.3 * enemy.size, e.duration, DANGER, {
          angle: enemy.facing,
          arc: Math.PI / 2,
          owner: e.enemy,
          power: 0.9,
        });
        return true;
      case 'shadeStep':
        marks.add(MARK.ring, e.x, e.z, 1.7, e.duration, VIOLET, { power: 1 });
        this.smoke(e.x, 0.3, e.z, 0.7);
        return true;
      case 'bond':
        marks.add(MARK.curse, e.x, e.z, 1.9, e.duration + 0.3, 0x9a40ff, { power: 1.4 });
        return true;
    }
    return false;
  }

  strike(e: EventOf<'strike'>, enemy: Enemy | undefined): boolean {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    const size = enemy?.size ?? 1;
    const ahead = (d: number): [number, number] => [e.x + dirX(e.facing) * d, e.z + dirZ(e.facing) * d];
    switch (e.attack) {
      case 'handGrab':
        fx.dust(e.x, 0.05, e.z, 4, 0.2, 1.4, 0.24, BONE, 0.5, 0.6);
        return true;
      case 'mirrorCut':
      case 'mirrorBack': {
        const [x, z] = ahead(1.2);
        fx.sparks(x, 1, z, e.facing, 0.9, 7, 6, PALE);
        fx.dust(e.x, 0.05, e.z, 3, 0.25, 1.3, 0.24, BONE, 0.4, 0.5);
        return true;
      }
      case 'mirrorLeap':
      case 'mirrorEnd': {
        const [x, z] = ahead(1.5 * size);
        this.crash(x, z, 0.9 * size, e.facing);
        return true;
      }
      case 'shadeStep':
        this.smoke(e.x, 0.5, e.z, 1.2);
        return true;
      case 'shadeRise': {
        const [x, z] = ahead(1);
        for (const k of [-0.5, 0, 0.5]) fx.sparks(x, 1, z, e.facing + k, 0.2, 6, 9, VOID_LIGHT);
        marks.add(MARK.ring, x, z, 1.7, 0.3, 0xb060ff, { power: 1.1 });
        lights.flash(x, 1.1, z, 0x9a50ff, 14, 0.2);
        camera.shake(0.18);
        return true;
      }
      case 'shardVolley':
        fx.flare(e.x, 1.8, e.z, 0.5, VOID_LIGHT, 0.14, 0.8);
        return true;
      case 'shardBloom': {
        const reach = 2.5 * size;
        marks.add(MARK.ring, e.x, e.z, reach * 1.15, 0.4, 0xb060ff, { power: 1.8 });
        marks.add(MARK.crack, e.x, e.z, 1.2 * size, 9, 0x0a0810);
        this.crown(e.x, e.z, reach * 0.62, 11, 0.62);
        this.crown(e.x, e.z, reach * 0.92, 15, 0.45);
        fx.dust(e.x, 0.05, e.z, 12, reach * 0.4, 2.6, 0.4, BONE, 0.5, 0.9);
        lights.flash(e.x, 1.2, e.z, 0x9a4cff, 26, 0.3);
        camera.shake(0.32);
        return true;
      }
      case 'graveSweep':
        for (let i = 0; i < 7; i++) {
          const a = e.facing + (i / 6 - 0.5) * 3.2;
          const d = 2.4 * size;
          fx.dust(e.x + dirX(a) * d, 0.05, e.z + dirZ(a) * d, 3, 0.35, 1.8, 0.36, BONE, 0.5, 0.8);
        }
        marks.add(MARK.ring, e.x, e.z, 3.4 * size, 0.32, 0xff9050, { power: 0.8 });
        camera.shake(0.3);
        return true;
      case 'gravePierce':
        for (const d of [0.6, 1.8, 3, 4.2]) {
          const [x, z] = ahead(d);
          fx.dust(x, 0.05, z, 4, 0.35, 1.6, 0.36, BONE, 0.5, 0.8);
        }
        camera.shake(0.28);
        return true;
      case 'riposte': {
        const [x, z] = ahead(1.8 * size);
        fx.sparks(x, 1.2, z, e.facing, 0.8, 16, 9, PALE);
        marks.add(MARK.ring, x, z, 1.4, 0.26, 0xff9050, { power: 0.8 });
        camera.shake(0.18);
        return true;
      }
      case 'bond':
        marks.add(MARK.ring, e.x, e.z, 2.4, 0.5, 0xb060ff, { power: 1.4 });
        fx.motes(e.x, 1.4, e.z, 24, 0.6, 1.8, CURSE, 1, 0.06);
        return true;
      case 'wail': {
        const reach = 2.7 * size;
        for (let i = 0; i < 3; i++)
          marks.add(MARK.ring, e.x, e.z, reach * (0.8 + i * 0.25), 0.3 + i * 0.13, 0xc090ff, { power: 1.4 });
        for (let i = 0; i < 9; i++) fx.sparks(e.x, 1.3, e.z, (i / 9) * 6.28, 0.25, 4, 10, VOID_LIGHT);
        lights.flash(e.x, 1.6, e.z, 0xb080ff, 26, 0.35);
        camera.shake(0.3);
        return true;
      }
    }
    return false;
  }

  /** A ring of crystals that shoots out of the floor. */
  private crown(x: number, z: number, d: number, count: number, size: number): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * 6.28 + r(-0.1, 0.1);
      this.view?.spike(
        x + dirX(a) * d,
        z + dirZ(a) * d,
        size * r(0.75, 1.15),
        r(0, 0.04),
        dirZ(a) * 0.4,
        -dirX(a) * 0.4,
      );
    }
  }

  handle(e: SimEvent, world: World): boolean {
    const { fx, view } = this;
    const { marks, lights, camera } = fx;
    switch (e.type) {
      // ---- The void
      case 'brink': {
        const [x, z] = [e.x + dirX(e.angle) * 0.4, e.z + dirZ(e.angle) * 0.4];
        fx.dust(x, 0.04, z, 5, 0.35, 0.7, 0.2, BONE, 0.45, 0.6);
        break;
      }
      case 'heroFalls':
        fx.dust(e.x, 0.05, e.z, 10, 0.5, 1.4, 0.3, BONE, 0.5, 0.8);
        fx.motes(e.x, -0.6, e.z, 26, 0.6, 1.6, VOID_LIGHT, 1, 0.06);
        break;
      case 'trialFails':
        marks.add(MARK.ring, e.x, e.z, 1.6, 0.6, OWN, { power: 1.2 });
        fx.motes(e.x, 0.5, e.z, 24, 0.5, 1.3, PALE, 1, 0.055);
        break;
      case 'heroReturns':
        marks.add(MARK.ring, e.x, e.z, 2, 0.5, OWN, { power: 1.5 });
        fx.motes(e.x, 0.6, e.z, 30, 0.5, 1.6, PALE, 1, 0.06);
        lights.flash(e.x, 1.4, e.z, 0x90b8ff, 18, 0.5);
        break;
      case 'plunge':
        fx.motes(e.x, -0.8, e.z, 18, 0.6, 1.8, VOID_LIGHT, 1.2, 0.06);
        fx.dust(e.x, 0.05, e.z, 5, 0.4, 1.2, 0.26, BONE, 0.45, 0.7);
        lights.flash(e.x, 0.2, e.z, 0x7030ff, 12, 0.5);
        break;
      case 'rift':
        this.rift(e);
        break;
      case 'well':
        this.well(e);
        break;
      // ---- Light and dark
      case 'candle':
        if (e.lit) {
          marks.add(MARK.ring, e.x, e.z, e.radius, 0.7, 0xffc060, { power: 1.1 });
          fx.motes(e.x, 1.4, e.z, 22, 0.25, 1.5, WAX, 1, 0.045);
          fx.sparks(e.x, 1.5, e.z, 0, 3.1, 10, 3, WAX);
          lights.flash(e.x, 1.7, e.z, 0xffc070, 22, 0.5);
        } else {
          fx.dust(e.x, 1.4, e.z, 6, 0.1, 0.4, 0.2, SOOT, 0.7, 1.4);
          marks.add(MARK.ring, e.x, e.z, 1.6, 0.4, 0x5030a0, { power: 0.8 });
        }
        break;
      case 'lantern':
        if (e.now === 'out') {
          this.smoke(e.x, 0.8, e.z, 1.2);
          marks.add(MARK.ring, e.x, e.z, 1.9, 0.6, VIOLET, { power: 1.2 });
          camera.shake(0.16);
        } else if (e.now === 'back') {
          marks.add(MARK.ring, e.x, e.z, 2.2, 0.5, 0xffc060, { power: 1 });
          fx.motes(e.x, 1, e.z, 14, 0.3, 1.3, WAX, 0.9, 0.045);
        }
        break;
      case 'gnaw':
        // From all sides at once
        for (let i = 0; i < 3; i++) {
          const a = r(0, 6.3);
          fx.sparks(
            e.x + dirX(a) * 0.7,
            r(0.5, 1.3),
            e.z + dirZ(a) * 0.7,
            a + Math.PI,
            0.4,
            5,
            5,
            VOID_LIGHT,
          );
        }
        this.smoke(e.x, 0.8, e.z, 0.7);
        lights.flash(e.x, 1.2, e.z, 0x8038e0, 10, 0.22);
        camera.shake(0.14);
        break;
      case 'dawn':
        for (const [reach, time] of [
          [6, 0.7],
          [13, 1.1],
          [22, 1.6],
        ])
          marks.add(MARK.ring, e.x, e.z, reach, time, 0xffc060, { power: 1.3 });
        fx.motes(e.x, 1.6, e.z, 60, 1.4, 2.6, WAX, 1.6, 0.05);
        lights.flash(e.x, 2, e.z, 0xffc880, 44, 1.2);
        camera.shake(0.2);
        break;
      case 'wisp':
        this.smoke(e.x, 0.9, e.z, 0.8);
        marks.add(MARK.ring, e.x, e.z, 1.2, e.wait, VIOLET, { power: 1 });
        break;
      case 'wispEnd':
        fx.sparks(e.x, 1, e.z, 0, 3.1, e.how === 'cut' ? 26 : 12, e.how === 'cut' ? 8 : 4, CURSE);
        this.smoke(e.x, 0.9, e.z, 0.6);
        if (e.how === 'cut') marks.add(MARK.ring, e.x, e.z, 1.3, 0.3, OWN, { power: 1.2 });
        lights.flash(e.x, 1.2, e.z, 0x9040ff, 12, 0.25);
        break;
      case 'heroMarked':
        marks.add(MARK.ring, e.x, e.z, 1.5, 0.45, VIOLET, { power: 1.4 });
        this.smoke(e.x, 0.4, e.z, 1);
        break;
      case 'dreadBurst':
        marks.add(MARK.ring, e.x, e.z, 2.6, 0.4, 0xc070ff, { power: 2 });
        for (let i = 0; i < 8; i++) fx.sparks(e.x, 1, e.z, (i / 8) * 6.28, 0.2, 5, 11, VOID_LIGHT);
        this.smoke(e.x, 0.8, e.z, 1.6);
        lights.flash(e.x, 1.4, e.z, 0xa050ff, 30, 0.3);
        camera.shake(0.5);
        break;
      case 'heroUnmarked':
        fx.motes(e.x, 0.5, e.z, 16, 0.5, 1.4, PALE, 0.8, 0.05);
        break;
      // ---- The dead
      case 'sink':
        this.smoke(e.x, e.down ? 0.4 : 0.9, e.z, 1.2);
        if (!e.down) marks.add(MARK.ring, e.x, e.z, 1.6, 0.3, VIOLET, { power: 1.2 });
        break;
      // Shades hide like the dead of the jungle do, but nothing green comes with them.
      case 'rustle':
        if (world.map.look !== 5) return false;
        fx.dust(e.x, 0.1, e.z, 3, 0.35, 0.5, 0.3, GLOOM, 0.75, 0.9);
        break;
      case 'unveil':
      case 'bush':
        if (world.map.look !== 5) return false;
        this.smoke(e.x, 0.8, e.z, 1.2);
        marks.add(MARK.ring, e.x, e.z, 1.6, 0.35, VIOLET, { power: 1.2 });
        break;
      case 'bond':
        marks.add(MARK.ring, e.x, e.z, 1.7, 0.4, e.up ? 0xa050ff : 0xd0b0ff, { power: e.up ? 1.3 : 0.9 });
        if (!e.up) fx.sparks(e.x, 1.2, e.z, 0, 3.1, 14, 5, CURSE);
        break;
      case 'parry': {
        const x = e.x + dirX(e.angle) * 0.9;
        const z = e.z + dirZ(e.angle) * 0.9;
        fx.flare(x, 1.5, z, 0.8, [2.6, 2.2, 1.7], 0.12, 0.9);
        fx.sparks(x, 1.4, z, e.angle, 1.1, 26, 10, [5.5, 3.6, 1.9]);
        marks.add(MARK.ring, x, z, 1.6, 0.3, 0xffd8a0, { power: 1.2 });
        lights.flash(x, 1.7, z, 0xffe0b0, 20, 0.2);
        camera.kick(e.angle, 0.14);
        camera.shake(0.22);
        break;
      }
      case 'shot':
        if (!e.dark) return false;
        fx.sparks(e.x, 0.95, e.z, e.angle, 0.5, 5, 5, VOID_LIGHT);
        break;
      case 'shotEnd':
        if (!e.dark) return false;
        fx.chunks(fx.shards, e.x, 0.9, e.z, e.broken ? e.angle + Math.PI : e.angle, e.broken ? 6 : 3, 4, 0.6);
        fx.sparks(e.x, 0.95, e.z, e.angle + Math.PI, 1.3, e.broken ? 20 : 11, e.broken ? 9 : 6, VOID_LIGHT);
        lights.flash(e.x, 1.4, e.z, e.broken ? 0xe0c8ff : 0x9a50ff, e.broken ? 16 : 9, 0.18);
        if (e.broken) {
          marks.add(MARK.ring, e.x, e.z, 1.2, 0.28, 0xe0d0ff, { power: 1.2 });
          camera.kick(e.angle + Math.PI, 0.1);
        }
        break;
      case 'spears':
        if (!e.dark) return false;
        this.spearMark(e);
        break;
      case 'spearsUp':
        if (!e.dark) return false;
        marks.cancel(OWNER.spears + e.spears);
        this.spearsUp(e.shape, view);
        break;
      default:
        return false;
    }
    return true;
  }

  private rift(e: EventOf<'rift'>): void {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    const owner = OWNER.rift + e.rift;
    const at = (d: number): [number, number] => [e.x + dirX(e.angle) * d, e.z + dirZ(e.angle) * d];
    if (e.phase === 'warn') {
      const [x, z] = at(-e.half);
      marks.add(MARK.lane, x, z, RIFT.wide + 0.12, e.duration, DANGER, {
        angle: e.angle,
        length: e.half,
        owner,
        power: 1.05,
      });
      for (let d = -e.half; d <= e.half; d += 0.9) {
        const [px, pz] = at(d);
        fx.dust(px, 0.05, pz, 2, 0.3, 0.8, 0.26, BONE, 0.5, 0.8);
      }
      return;
    }
    marks.cancel(owner);
    if (e.phase === 'shut') {
      fx.dust(e.x, 0.05, e.z, 8, e.half * 0.6, 0.8, 0.3, BONE, 0.45, 0.9);
      return;
    }
    for (let d = -e.half + 0.3; d < e.half; d += 0.55) {
      const [px, pz] = at(d);
      const side = r(0, 1) < 0.5 ? 1 : -1;
      this.boss.burst(
        px + dirZ(e.angle) * side * RIFT.wide,
        pz - dirX(e.angle) * side * RIFT.wide,
        e.angle + (side * Math.PI) / 2,
        r(0.3, 0.55),
      );
      fx.sparks(px, 0.1, pz, e.angle + (side * Math.PI) / 2, 0.5, 4, 7, VOID_LIGHT);
      fx.motes(px, 0, pz, 3, 0.3, 2.2, CURSE, 1, 0.06);
    }
    fx.dust(e.x, 0.05, e.z, 12, e.half * 0.7, 1.7, 0.4, BONE, 0.55, 1);
    lights.flash(e.x, 0.8, e.z, 0x8a40ff, 24, 0.5);
    camera.shake(0.3);
  }

  private well(e: EventOf<'well'>): void {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    const owner = OWNER.well + e.well;
    if (e.phase === 'warn') {
      marks.add(MARK.ring, e.x, e.z, WELL.radius, e.duration, 0x8a40ff, { power: 1 });
      return;
    }
    if (e.phase === 'pull') {
      // What pulls is violet. What hurts is red, and only as large as it really is.
      marks.add(MARK.sector, e.x, e.z, WELL.burst, e.duration, DANGER, { owner, power: 1.15 });
      camera.shake(0.12);
      return;
    }
    marks.cancel(owner);
    marks.add(MARK.ring, e.x, e.z, WELL.burst * 1.9, 0.42, 0xb070ff, { power: 2 });
    marks.add(MARK.burst, e.x, e.z, WELL.burst * 1.3, 0.5, 0x8030ff, { power: 1.6 });
    marks.add(MARK.crack, e.x, e.z, WELL.burst, 9, 0x0a0810);
    for (let i = 0; i < 10; i++) fx.sparks(e.x, 0.8, e.z, (i / 10) * 6.28, 0.25, 5, 12, VOID_LIGHT);
    fx.chunks(fx.debris, e.x, 0.8, e.z, r(0, 6), 10, 6, 0.7);
    fx.dust(e.x, 0.4, e.z, 14, 0.9, 3.4, 0.5, BONE, 0.55, 1);
    lights.flash(e.x, 1.2, e.z, 0xa050ff, 36, 0.4);
    camera.shake(0.45);
  }

  private spearMark(e: EventOf<'spears'>): void {
    const { marks } = this.fx;
    const s = e.shape;
    const owner = OWNER.spears + e.spears;
    if (s.kind === 'ring')
      marks.add(MARK.sector, s.x, s.z, s.to, e.duration, DANGER, {
        owner,
        inner: s.from / s.to,
        power: 0.8,
      });
    else if (s.kind === 'spot')
      marks.add(MARK.sector, s.x, s.z, s.radius, e.duration, DANGER, { owner, power: 1.1 });
    else
      marks.add(MARK.lane, s.x, s.z, s.half, e.duration, DANGER, {
        owner,
        angle: s.angle,
        length: s.length / 2,
        power: 1,
      });
  }

  /** The void breaks through the floor. */
  private spearsUp(s: SpearShape, view: TombView | null): void {
    const { fx } = this;
    if (s.kind === 'ring') {
      fx.marks.add(MARK.ring, s.x, s.z, s.to * 1.08, 0.42, 0xb070ff, { power: 2 });
      const rows = Math.max(1, Math.round((s.to - s.from) / 1.1));
      for (let k = 0; k < rows; k++) {
        const d = lerp(s.from, s.to, (k + 0.5) / rows);
        const count = Math.round(d * 5);
        for (let i = 0; i < count; i++) {
          const a = ((i + k * 0.5) / count) * 6.28;
          view?.spike(
            s.x + dirX(a) * d,
            s.z + dirZ(a) * d,
            r(0.5, 0.85),
            k * 0.05,
            dirZ(a) * 0.3,
            -dirX(a) * 0.3,
          );
          if (i % 4 === 0)
            fx.dust(s.x + dirX(a) * d, 0.05, s.z + dirZ(a) * d, 2, 0.4, 1.4, 0.36, BONE, 0.5, 0.8);
        }
      }
      fx.camera.shake(0.35);
      return;
    }
    if (s.kind === 'spot') {
      fx.marks.add(MARK.ring, s.x, s.z, s.radius * 1.25, 0.4, 0xb070ff, { power: 1.6 });
      this.crash(s.x, s.z, s.radius * 0.72);
      this.crown(s.x, s.z, s.radius * 0.85, Math.round(s.radius * 6), 0.6);
      return;
    }
    const count = Math.round(s.length / 0.42);
    for (let i = 0; i < count; i++) {
      const d = ((i + 0.5) / count) * s.length;
      const side = (i % 2 === 0 ? 1 : -1) * s.half * r(0.1, 0.62);
      const x = s.x + dirX(s.angle) * d + dirZ(s.angle) * side;
      const z = s.z + dirZ(s.angle) * d - dirX(s.angle) * side;
      view?.spike(x, z, r(0.65, 1.05), d * 0.009, r(-0.2, 0.2), r(-0.2, 0.2));
      if (i % 3 === 0) {
        fx.dust(x, 0.05, z, 2, 0.35, 1.3, 0.34, BONE, 0.5, 0.8);
        fx.sparks(x, 0.2, z, r(0, 6), 1.6, 3, 6, VOID_LIGHT);
      }
    }
    fx.camera.shake(0.28);
  }

  // ---- Everything that goes on for longer than a moment

  /** Light around the hands of somebody from the tomb. Returns how strong it is. */
  follow(e: Enemy, actor: EnemyActor, dt: number, lamp: THREE.Vector3): number {
    const { fx } = this;
    if (e.state === 'dead') return 0;
    // The curse runs out of everybody who has only borrowed their body.
    if (e.corrupt && Math.random() < dt * 5)
      fx.motes(e.x, 0.5, e.z, 1, 0.35 * e.size, 0.9, CURSE, 1.1, 0.055);
    if (actor instanceof CasterActor) {
      const power = 0.3 + actor.power * 0.7;
      actor.tips.forEach((t, i) => {
        if (i >= 4 - e.spat) return;
        fx.flare(t.x, t.y, t.z, 0.16 + power * 0.16, VOID_LIGHT, 0.05, 0.35 + power * 0.4);
      });
      lamp.copy(actor.tips[0]);
      return 5 + actor.power * 16;
    }
    if (actor instanceof ShadeActor) {
      if (actor.sunken < 0.5 && Math.random() < dt * 14) {
        const p = actor.palms[Math.random() < 0.5 ? 0 : 1];
        fx.dust(p.x, p.y, p.z, 1, 0.1, 0.4, 0.22, GLOOM, 0.7, 0.7);
      }
      return 0;
    }
    if (actor instanceof SingerActor) {
      if (actor.power > 0.1)
        for (const p of actor.palms)
          fx.flare(p.x, p.y, p.z, 0.2 + actor.power * 0.25, VOID_LIGHT, 0.05, 0.5 * actor.power);
      if (Math.random() < dt * 6) fx.motes(actor.mouth.x, actor.mouth.y, actor.mouth.z, 1, 0.1, 0.5, PALE, 1);
      lamp.copy(actor.mouth);
      return 6 + actor.power * 18;
    }
    if (actor instanceof TombGuardianActor && e.state === 'windup' && Math.random() < dt * 24)
      fx.motes(actor.edge.x, actor.edge.y, actor.edge.z, 1, 0.1, 0.3, VOID_LIGHT, 0.5, 0.05);
    return 0;
  }

  update(world: World, flames: FlameField, alpha: number, dt: number): void {
    const { fx, view } = this;
    view?.update(world, flames, alpha, dt);
    if (world.map.look !== 5) return;
    for (const w of world.gloom.wisps) {
      const x = lerp(w.px, w.x, alpha);
      const z = lerp(w.pz, w.z, alpha);
      const y = 0.95 + Math.sin(w.left * 7) * 0.12;
      const wakes = w.wait > 0 ? 0.55 : 1;
      fx.flare(x, y, z, 0.3 * wakes, [2.4, 1.1, 4.4], 0.05, 1);
      fx.flare(x, y, z, 0.62 * wakes, [0.7, 0.14, 1.7], 0.05, 0.7);
      if (Math.random() < dt * 60)
        fx.flame(x - dirX(w.angle) * 0.2, y, z - dirZ(w.angle) * 0.2, 0.3 * wakes, [0.8, 0.2, 1.9], 0.7);
    }
    for (const s of world.shots.list) {
      if (s.element !== 'shadow') continue;
      const x = lerp(s.px, s.x, alpha);
      const z = lerp(s.pz, s.z, alpha);
      fx.flare(x, 0.95, z, 0.36, [1.1, 0.35, 2.7], 0.08, 0.65);
    }
    this.timer += dt;
    if (this.timer < 0.05) return;
    this.timer = 0;
    const p = world.player;
    for (const rift of world.gloom.rifts) {
      if (rift.state !== 'open' || Math.abs(rift.x - p.x) > 16) continue;
      const d = r(-1, 1) * rift.half;
      fx.motes(
        rift.x + dirX(rift.angle) * d,
        -0.2,
        rift.z + dirZ(rift.angle) * d,
        1,
        0.3,
        1.6,
        CURSE,
        1.2,
        0.06,
      );
    }
    for (const w of world.gloom.wells) {
      if (w.state !== 'pull' || Math.abs(w.x - p.x) > 20) continue;
      // Sparks that fall inwards show which way it pulls.
      const a = r(0, 6.28);
      const d = r(2, WELL.radius);
      this.cracked.set(w.x + dirX(a) * d, r(0.2, 1), w.z + dirZ(a) * d);
      fx.gust(this.cracked.x, this.cracked.y, this.cracked.z, -dirX(a + 0.5), -dirZ(a + 0.5), 7, VOID_LIGHT);
    }
    if (p.dread.left > 0 && Math.random() < 0.4) fx.dust(p.x, 0.1, p.z, 1, 0.5, 0.3, 0.26, GLOOM, 0.7, 0.9);
    // The edge of a wandering darkness smokes.
    for (const c of world.gloom.clouds) {
      if (Math.abs(c.x - p.x) > 22 || Math.abs(c.z - p.z) > 17) continue;
      const a = r(0, 6.28);
      const d = c.radius * r(0.75, 1);
      fx.dust(c.x + dirX(a) * d, r(0.2, 1.6), c.z + dirZ(a) * d, 1, 0.4, 0.4, 0.9, GLOOM, 0.5, 1.8);
    }
  }
}
