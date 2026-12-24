import * as THREE from 'three';
import { dirX, dirZ } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import type { World } from '../../sim/world.ts';
import type { HeroActor } from '../characters/heroActor.ts';
import type { ModelLibrary } from '../models/library.ts';
import { type Emitter, PALE, type Rgb, r } from './emitter.ts';
import { FreedMiners } from './freedMiners.ts';
import type { Ghosts } from './ghosts.ts';
import { MARK } from './groundMarks.ts';
import { HeroShadow } from './heroShadow.ts';
import { GLOOM } from './tombEffects.ts';

/** The curse in the hands of the hero is paler and bluer than the one that hunts them. */
const HOLLOW: Rgb = [0.9, 0.8, 3.4];
const EDGE: Rgb = [0.75, 0.62, 2.6];
const CANDLE: Rgb = [4.4, 2.5, 0.8];

/** What the unique pieces of the tomb do. */
export class TombPowerEffects {
  readonly group = new THREE.Group();
  private readonly fx: Emitter;
  private readonly ghosts: Ghosts;
  private readonly shadow: HeroShadow;
  private readonly miners: FreedMiners;

  constructor(fx: Emitter, ghosts: Ghosts, library: ModelLibrary) {
    this.fx = fx;
    this.ghosts = ghosts;
    this.shadow = new HeroShadow(library.get('hero'), library.get('hood'), library.get('longsword').geometry);
    this.miners = new FreedMiners(library);
    this.group.add(this.shadow.group, this.miners.group);
  }

  clear(): void {
    this.shadow.clear();
  }

  handle(e: SimEvent, hero: HeroActor): boolean {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    switch (e.type) {
      case 'secondBlade': {
        // A thin crescent: darkness with a pale edge, from one shoulder to the hip.
        const tilt = Math.random() < 0.5 ? 0.42 : -0.42;
        for (let i = -9; i <= 9; i++) {
          const a = e.angle + i * 0.12;
          const thin = 1 - Math.abs(i) / 11;
          const x = e.x + dirX(a) * 1.05 - dirX(e.angle) * 0.7;
          const z = e.z + dirZ(a) * 1.05 - dirZ(e.angle) * 0.7;
          const y = 1.25 + i * 0.09 * tilt;
          fx.dust(x - dirX(a) * 0.12, y, z - dirZ(a) * 0.12, 1, 0.02, 0.2, 0.2 * thin, GLOOM, 0.95, 0.3);
          fx.flare(x, y, z, 0.05 + 0.1 * thin, EDGE, 0.22, 0.9);
        }
        fx.sparks(e.x, 1.1, e.z, e.angle, 1.1, 9, 7, HOLLOW);
        fx.dust(e.x, 1, e.z, 4, 0.25, 1.4, 0.28, GLOOM, 0.7, 0.5);
        lights.flash(e.x, 1.2, e.z, 0x8a78ff, 10, 0.16);
        return true;
      }
      case 'heroBlink': {
        // The body of the last picture still stands where the hero was.
        this.ghosts.leave(hero);
        const long = Math.hypot(e.tx - e.x, e.tz - e.z);
        const n = Math.max(1, Math.round(long / 0.34));
        for (let i = 0; i <= n; i++) {
          const [x, z] = [e.x + ((e.tx - e.x) * i) / n, e.z + ((e.tz - e.z) * i) / n];
          fx.dust(x, 0.5, z, 2, 0.2, 0.7, 0.34, GLOOM, 0.75, 0.6);
          fx.motes(x, 0.4, z, 3, 0.22, 0.55, HOLLOW, 1, 0.045);
        }
        for (const [x, z] of [
          [e.x, e.z],
          [e.tx, e.tz],
        ]) {
          marks.add(MARK.ring, x, z, 1.15, 0.34, 0x8f86ff, { power: 1.3 });
          fx.flare(x, 1, z, 0.95, [0.5, 0.45, 1.9], 0.14, 0.8);
        }
        lights.flash(e.tx, 1.2, e.tz, 0x8a86ff, 16, 0.26);
        return true;
      }
      case 'shadowBlow':
        if (e.phase === 'stand') {
          this.shadow.begin(hero);
          fx.motes(e.x, 0.2, e.z, 10, 0.4, 0.6, PALE, 1, 0.045);
          marks.add(MARK.ring, e.x, e.z, 0.9, e.duration, 0x7f9dff, { power: 0.8 });
          return true;
        }
        for (let i = -3; i <= 3; i++) {
          const a = e.facing + i * 0.24;
          fx.gust(e.x + dirX(a) * 0.7, 1.05, e.z + dirZ(a) * 0.7, dirX(a), dirZ(a), r(5, 7), PALE);
        }
        lights.flash(e.x + dirX(e.facing), 1.2, e.z + dirZ(e.facing), 0x8098ff, 12, 0.2);
        return true;
      case 'ally':
        if (e.phase === 'strike') {
          fx.sparks(e.x, 0.9, e.z, r(0, 6.3), 3, 6, 4.5, PALE);
          fx.dust(e.x, 0.05, e.z, 3, 0.2, 1.2, 0.22);
          return true;
        }
        marks.add(MARK.ring, e.x, e.z, 1.2, 0.5, 0x86b4ff, { power: 1.1 });
        fx.motes(e.x, 0.3, e.z, 18, 0.4, 0.9, PALE, 1.3, 0.05);
        lights.flash(e.x, 1.1, e.z, 0x80a8ff, 13, 0.4);
        return true;
      case 'grace':
        // One small flame, and for a moment it is as bright as day.
        marks.add(MARK.ring, e.x, e.z, e.radius * 1.15, 0.6, 0xffd58a, { power: 2.4 });
        marks.add(MARK.ring, e.x, e.z, e.radius * 0.7, 0.4, 0xfff4d8, { power: 1.5 });
        fx.flare(e.x, 1.5, e.z, 1.7, [1.3, 0.85, 0.35], 0.4, 0.8);
        fx.motes(e.x, 0.6, e.z, 40, 1.5, 2.4, CANDLE, 1.7, 0.055);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          fx.flame(e.x + dirX(a) * 1.25, 0.2, e.z + dirZ(a) * 1.25, r(0.35, 0.6), CANDLE, 2.4);
        }
        lights.flash(e.x, 2, e.z, 0xffc070, 48, 0.9);
        camera.shake(0.35);
        return true;
      case 'pickGrows':
        marks.add(MARK.ring, e.x, e.z, 1.1, 0.6, 0xffdf9a, { power: 0.9 });
        fx.motes(e.x, 0.3, e.z, 14, 0.5, 1.1, HOLLOW, 1.2, 0.05);
        return true;
      default:
        return false;
    }
  }

  update(world: World, hero: HeroActor, alpha: number, dt: number): void {
    this.shadow.update(hero, world.player.stats.powers.has('echo-ring'), dt);
    this.miners.update(world, alpha, dt);
    for (const at of this.miners.at)
      if (at.y > 0 && Math.random() < dt * 9)
        this.fx.motes(at.x, r(0.3, 1.5), at.z, 1, 0.3, 0.5, PALE, 1.1, 0.045);
  }
}
