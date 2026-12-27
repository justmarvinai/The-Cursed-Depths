import * as THREE from 'three';
import { BOULDER, CRUSHER, DART, THORNS } from '../../content/works/numbers.ts';
import type { PartSpot } from '../../content/works/types.ts';
import { dirX, dirZ } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import { Crumble } from '../../sim/works/machines.ts';
import type { World } from '../../sim/world.ts';
import { groundHeight } from '../scene/ground.ts';
import { SKIN_LOOK } from '../scene/works/skins.ts';
import { DANGER, type Emitter, FIRE, PALE, type Rgb, r, STEEL } from './emitter.ts';
import type { FlameField } from './flames.ts';
import { freeWay, MARK } from './groundMarks.ts';
import { RideEffects } from './rideEffects.ts';

type WorkEvent = Extract<SimEvent, { type: 'work' }>;
const DROPS: Rgb = [0.36, 0.52, 0.58];
const VIOLET: Rgb = [1.5, 0.6, 3.2];
const WHITE = new THREE.Color();

/** Dust, sparks, light and warnings of everything that moves in a level. */
export class WorkEffects {
  private readonly fx: Emitter;
  private readonly flames: FlameField;
  private timer = 0;
  private bubbles = 0;
  private readonly ride: RideEffects;

  constructor(fx: Emitter, flames: FlameField) {
    this.fx = fx;
    this.flames = flames;
    this.ride = new RideEffects(fx);
  }

  handle(e: SimEvent, world: World): void {
    const { fx } = this;
    if (e.type === 'work') this.work(e, world);
    else if (e.type === 'heroLeaps') {
      fx.dust(e.x, 0.05, e.z, 9, 0.3, 1.8, 0.3);
      if (e.high) fx.motes(e.x, 0.3, e.z, 20, 0.5, 4, PALE, 0.8, 0.045);
    } else if (e.type === 'heroLands') {
      fx.dust(e.x, 0.05, e.z, e.hard ? 18 : 10, 0.35, e.hard ? 3 : 2, 0.36);
      fx.camera.shake(e.hard ? 0.24 : 0.09);
    } else if (e.type === 'water') this.splash(e.x, e.z, e.what === 'in' || e.what === 'under' ? 1 : 0.6);
    else if (e.type === 'drained') fx.camera.shake(0.4);
    else if (e.type === 'siege') this.siege(e);
  }

  private siege(e: Extract<SimEvent, { type: 'siege' }>): void {
    const { fx } = this;
    if (e.what === 'begins') {
      for (const size of [9, 6, 3.5]) fx.marks.add(MARK.ring, e.x, e.z, size, 1.1, 0xffa860, { power: 0.8 });
      fx.camera.shake(0.7);
      fx.dust(e.x, 0.1, e.z, 26, 2, 4, 0.5);
    } else if (e.what === 'won') {
      fx.motes(e.x, 0.4, e.z, 90, 1.4, 4.4, [4.6, 3.1, 1.1], 1.8, 0.06);
      fx.marks.add(MARK.ring, e.x, e.z, 8, 1.2, 0xffd890, { power: 1 });
      fx.lights.flash(e.x, 2.4, e.z, 0xffd890, 34, 1.1);
    }
  }

  /** `size`: 0 to 1. */
  private splash(x: number, z: number, size: number): void {
    const { fx } = this;
    fx.sparks(x, 0.05, z, 0, Math.PI, 26 * size, 4.2 * size, DROPS);
    fx.dust(x, 0, z, 10 * size, 0.4, 1.8, 0.32, DROPS, 0.3, 0.5);
  }

  /** A strip on the ground where something will strike. */
  private strip(x: number, z: number, angle: number, half: number, long: number, life: number): void {
    this.fx.marks.add(MARK.lane, x - dirX(angle) * long, z - dirZ(angle) * long, half, life, DANGER, {
      angle,
      length: long,
      power: 0.95,
    });
  }

  private work(e: WorkEvent, world: World): void {
    const { fx } = this;
    const { x, z, what, kind } = e;
    const spot = world.works.parts.find((p) => p.id === e.part)?.spot;
    if (!spot) return;
    if (spot.kind === 'ride') {
      this.ride.handle(e, world);
      return;
    }
    const { glow } = SKIN_LOOK[world.works.plan?.skin ?? 'mine'];
    const tone: Rgb = [glow[0] * 1.3, glow[1] * 1.3, glow[2] * 1.3];
    const hex = WHITE.setRGB(glow[0] / 3, glow[1] / 3, glow[2] / 3).getHex();
    const ring = (size: number, power = 0.9): void => {
      fx.marks.add(MARK.ring, x, z, size, 0.7, hex, { power });
    };
    switch (kind) {
      case 'lever':
        if (what === 'tick') break;
        fx.sparks(x, 0.5, z, e.angle, 1.4, 14, 3.4, STEEL);
        fx.dust(x, 0.05, z, 6, 0.3, 1.1, 0.26);
        break;
      case 'plate':
        fx.dust(x, 0.03, z, what === 'down' ? 10 : 5, 0.6, 1.4, 0.26);
        if (what === 'down') ring(1.5, 0.7);
        break;
      case 'bell':
        ring(3.4, 0.8);
        fx.motes(x, 1.5, z, 12, 0.3, 1.2, tone, 1.1, 0.04);
        fx.lights.flash(x, 1.9, z + 0.4, hex, 14, 0.5);
        break;
      case 'valve':
      case 'box':
        fx.sparks(
          x + dirX(e.angle) * 0.35,
          kind === 'valve' ? 1.05 : 0.5,
          z + dirZ(e.angle) * 0.35,
          e.angle,
          1.1,
          what === 'done' ? 34 : 9,
          what === 'done' ? 5.5 : 3,
          STEEL,
        );
        if (what === 'done') {
          fx.dust(x, 0.3, z, 14, 0.3, 1.8, 0.4);
          ring(2.4);
          fx.camera.shake(0.14);
        }
        break;
      case 'captive':
        this.dig(spot, x, z, what === 'done');
        break;
      case 'brazier':
        if (what === 'lit') {
          fx.fireball(x, 1, z, 0.35, 9);
          fx.motes(x, 0.95, z, 18, 0.25, 2.4, FIRE, 1.1, 0.045);
          fx.lights.flash(x, 1.7, z, 0xff9a4a, 26, 0.6);
        } else if (what === 'out') fx.dust(x, 0.9, z, 12, 0.25, 0.5, 0.4, [0.12, 0.11, 0.12], 0.4, 1.3);
        break;
      case 'rune':
        fx.motes(x, 0.1, z, 14, 0.7, 1.6, tone, 0.9, 0.04);
        break;
      case 'relic':
        fx.motes(x, 0.9, z, 40, 0.3, 3, tone, 1.4, 0.05);
        fx.lights.flash(x, 1.4, z, hex, 24, 0.7);
        ring(2.2);
        break;
      case 'altar':
        fx.motes(x, 1.1, z, what === 'done' ? 110 : 26, 0.7, what === 'done' ? 5 : 2.4, tone, 1.7, 0.055);
        if (what === 'empty') break;
        ring(what === 'done' ? 6 : 2.6, 1.2);
        fx.lights.flash(x, 2, z + 0.7, hex, what === 'done' ? 48 : 22, 1);
        if (what === 'done') fx.camera.shake(0.5);
        break;
      case 'order':
      case 'latch':
      case 'path':
        this.answer(what, x, z, tone, ring);
        break;
      case 'stone':
        if (what === 'moves' || what === 'slides' || what === 'stops') {
          fx.dust(x, 0.05, z, what === 'stops' ? 12 : 8, 0.7, 1.2, 0.34);
          if (what === 'stops') fx.camera.shake(0.1);
        } else if (what === 'stuck') fx.sparks(x, 0.7, z, e.angle + Math.PI, 0.9, 8, 3, STEEL);
        break;
      case 'gate':
      case 'bridge':
      case 'hatch':
      case 'crumble':
        this.moves(spot, what, x, z);
        break;
      case 'pad':
        fx.dust(x, 0.1, z, 14, 0.6, 3, 0.42);
        ring(2, 1);
        break;
      case 'storm':
      case 'tide':
      case 'echo':
        this.mood(kind, what, x, z, world);
        break;
      default:
        this.danger(spot, e, world);
    }
  }

  /** The storm, the lava that climbs, and the one who repeats every step. */
  private mood(kind: 'storm' | 'tide' | 'echo', what: string, x: number, z: number, world: World): void {
    const { fx } = this;
    if (kind === 'echo') {
      if (what === 'steps') fx.motes(x, 0.05, z, 3, 0.16, 0.7, VIOLET, 0.8, 0.03);
      else if (what === 'touches') {
        fx.motes(x, 1, z, 46, 0.4, 3.4, VIOLET, 1.1, 0.05);
        fx.marks.add(MARK.ring, x, z, 2, 0.45, 0xb06cff, { power: 1.2 });
        fx.lights.flash(x, 1.5, z, 0xa060ff, 26, 0.5);
        fx.camera.shake(0.3);
      } else {
        fx.motes(x, 0.7, z, what === 'rises' ? 40 : 22, 0.45, 2.2, VIOLET, 1.4, 0.045);
        if (what === 'rises') fx.marks.add(MARK.ring, x, z, 2.6, 0.8, 0xb06cff, { power: 1 });
      }
      return;
    }
    if (kind === 'storm') {
      if (what === 'howls') fx.camera.shake(0.18);
      return;
    }
    const { player: p } = world;
    if (what === 'comes') {
      fx.camera.shake(0.6);
      // The rock breaks open all along the line where it comes out.
      for (let i = -3; i <= 3; i++) {
        fx.fireball(x + r(-0.4, 0.4), 0.2, z + i * 1.1, 0.5, 7);
        fx.dust(x, 0.1, z + i * 1.1, 6, 0.6, 2.4, 0.5);
      }
      fx.lights.flash(x, 1.8, z, 0xff7a2a, 60, 1.2);
    } else if (what === 'roars') {
      fx.camera.shake(0.12);
      for (let i = -2; i <= 2; i++) fx.motes(x, 0.3, z + i * 1.4, 5, 0.5, 2.6, FIRE, 1.3, 0.05);
    } else if (what === 'takes') {
      fx.fireball(x, 0.4, z, 0.9, 22);
      fx.motes(x, 0.5, z, 60, 0.6, 4, FIRE, 1.3, 0.055);
      fx.lights.flash(x, 1.6, z, 0xff8a3a, 60, 0.8);
      fx.camera.shake(0.5);
    } else if (what === 'ends') {
      fx.dust(p.x, 0.1, p.z, 14, 1.2, 1.6, 0.5);
      fx.marks.add(MARK.ring, p.x, p.z, 3.4, 0.9, 0xffb468, { power: 1 });
    }
  }

  private answer(
    what: string,
    x: number,
    z: number,
    tone: Rgb,
    ring: (size: number, power?: number) => void,
  ) {
    const { fx } = this;
    if (what === 'wrong') {
      fx.motes(x, 0.1, z, 24, 0.8, 1.8, [4, 0.5, 0.15], 0.8, 0.045);
      fx.marks.add(MARK.ring, x, z, 2.4, 0.5, DANGER, { power: 1.1 });
      fx.camera.shake(0.18);
    } else if (what === 'right') fx.motes(x, 0.1, z, 12, 0.5, 1.6, tone, 0.8, 0.035);
    else if (what === 'solved') {
      fx.motes(x, 0.3, z, 70, 1.6, 3.4, tone, 1.6, 0.05);
      ring(4.4, 1.1);
    }
  }

  private dig(spot: PartSpot, x: number, z: number, done: boolean): void {
    const { fx } = this;
    fx.dust(x, 0.2, z, done ? 34 : 10, 0.9, done ? 3 : 1.4, done ? 0.6 : 0.36);
    fx.chunks(fx.debris, x, 0.5, z, r(0, 6), done ? 12 : 4, done ? 4 : 2.4, done ? 0.9 : 0.6);
    if (!done) return;
    fx.motes(x, 0.4, z, 50, 0.7, 2.8, PALE, 1.5, 0.05);
    fx.marks.add(MARK.ring, x, z, 3, 0.8, 0xbcd4ff, { power: 1.1 });
    fx.lights.flash(x, 1.6, z, 0xbcd4ff, 26, 0.9);
    fx.camera.shake('who' in spot ? 0.25 : 0.1);
  }

  private moves(spot: PartSpot, what: string, x: number, z: number): void {
    const { fx } = this;
    const w = 'w' in spot ? spot.w : 1;
    const d = 'd' in spot ? spot.d : 0.3;
    const a = ((spot.turn ?? 0) * Math.PI) / 180;
    // Dust comes out along the whole edge.
    const n = Math.min(9, Math.ceil(w * 2 + d));
    for (let i = 0; i < n; i++) {
      const [u, v] = [r(-w, w), r(-d, d)];
      const [px, pz] = [x + dirZ(a) * u + dirX(a) * v, z - dirX(a) * u + dirZ(a) * v];
      fx.dust(px, 0.04, pz, what === 'shakes' ? 1 : 4, 0.3, 1.1, 0.34);
    }
    if (what === 'falls') fx.camera.shake(0.18);
    else if (spot.kind === 'gate' || spot.kind === 'bridge') fx.camera.shake(0.22);
  }

  private danger(spot: PartSpot, { x, z, what, angle }: WorkEvent, world: World): void {
    const { fx } = this;
    const a = ((spot.turn ?? 0) * Math.PI) / 180;
    if (spot.kind === 'dart') {
      const far = freeWay(world.field, x, z, a, spot.reach);
      if (what === 'warns') {
        fx.marks.add(MARK.lane, x, z, DART.half + 0.12, (spot.warn ?? DART.warn) + 0.25, DANGER, {
          angle: a,
          length: far / 2,
          power: 0.75,
        });
        fx.flare(x, 0.96, z, 0.4, [3, 0.8, 0.2], spot.warn ?? DART.warn, 0.8);
      } else if (what === 'shoots') {
        fx.dust(x, 0.9, z, 5, 0.2, 1.6, 0.26);
        fx.sparks(x, 0.96, z, a, 0.4, 7, 6, STEEL);
      } else if (what === 'lands') fx.sparks(x, 0.96, z, a + Math.PI, 1, 5, 3, STEEL);
    } else if (spot.kind === 'crusher') {
      if (what === 'warns') {
        this.strip(x, z, a, spot.w, spot.d, CRUSHER.warn + CRUSHER.fall);
        fx.dust(x, 2.4, z, 6, spot.w, 0.3, 0.24);
      } else if (what === 'lands') {
        fx.dust(x, 0.08, z, 20, spot.w * 1.1, 3.4, 0.5);
        fx.sparks(x, 0.1, z, 0, Math.PI, 10, 5, STEEL);
        fx.camera.shake(0.3);
      }
    } else if (spot.kind === 'spikes') {
      if (what === 'warns') this.strip(x, z, a, spot.w, spot.d, THORNS.warn);
      else if (what === 'lands') fx.sparks(x, 0.3, z, 0, Math.PI, 8 * spot.w, 4, STEEL);
    } else if (spot.kind === 'boulder') {
      const [dx, dz] = [spot.to[0] - spot.x, spot.to[1] - spot.z];
      const long = Math.hypot(dx, dz);
      if (what === 'warns') {
        const way = Math.atan2(dx, dz);
        fx.marks.add(MARK.lane, spot.x, spot.z, BOULDER.radius, BOULDER.warn + 0.4, DANGER, {
          angle: way,
          length: long / 2,
          power: 0.8,
        });
        fx.camera.shake(0.2);
        fx.dust(spot.x, 1.8, spot.z, 14, 0.8, 1.2, 0.5);
      } else if (what === 'lands') {
        fx.dust(x, 0.5, z, 34, 0.9, 4, 0.6);
        for (let i = 0; i < 3; i++) fx.chunks(fx.debris, x, 0.6, z, r(0, 6), 6, 5, 1);
        fx.camera.shake(0.45);
      }
    } else if (what === 'hurts') fx.sparks(x, 1, z, angle, 1.2, 14, 5, STEEL);
  }

  /** What burns, trickles and bubbles all the time. */
  update(
    world: World,
    fires: readonly { x: number; y: number; z: number; size: number }[],
    dt: number,
  ): void {
    const { works, player: p, field } = world;
    this.ride.update(world, dt);
    fires.forEach(({ x, y, z, size }, i) => {
      this.flames.put(x, y - 0.12, z, size * 0.82, i * 2.7 + x, 0.9);
    });
    this.timer += dt;
    if (this.timer < 0.06) return;
    this.timer = 0;
    const { fx } = this;
    for (const { x, y, z } of fires)
      if (Math.random() < 0.22) fx.motes(x, y + 0.2, z, 1, 0.2, 1.7, FIRE, 1.1, 0.028);
    for (const part of works.parts) {
      const { spot } = part;
      if (Math.abs(part.x - p.x) > 18 || Math.abs(part.z - p.z) > 13) continue;
      if (spot.kind === 'boulder' && 'phase' in part && part.phase === 'strike')
        fx.dust(part.x, 0.1, part.z, 4, 0.7, 1.6, 0.44);
      else if (spot.kind === 'crumble' && part instanceof Crumble && part.shakes > 0 && Math.random() < 0.6)
        fx.dust(part.x + r(-spot.w, spot.w), 0.02, part.z + r(-spot.d, spot.d), 1, 0.2, 0.6, 0.24);
      else if (spot.kind === 'relic' && !part.on && Math.random() < 0.3)
        fx.motes(part.x, 0.8, part.z, 1, 0.35, 0.8, PALE, 1.2, 0.03);
      else if (spot.kind === 'captive' && !part.on && Math.random() < 0.12)
        fx.motes(part.x, 0.5, part.z, 1, 0.6, 1.1, PALE, 1.4, 0.03);
    }
    if (!p.swims) return;
    this.bubbles += 0.06;
    const fast = Math.hypot(p.vx, p.vz);
    if (p.dives) {
      if (Math.random() < 0.5)
        fx.motes(p.x, groundHeight(p.x, p.z) + 1.3, p.z, 1, 0.2, 1.4, DROPS, 0.7, 0.03);
    } else if (this.bubbles > (fast > 1 ? 0.18 : 0.5)) {
      this.bubbles = 0;
      const deep = field.waterDepth(p.x, p.z);
      fx.dust(p.x, groundHeight(p.x, p.z) + deep, p.z, 3, 0.35, 0.9, 0.24, DROPS, 0.28, 0.5);
    }
  }
}
