import { PUFF, SEED, SNAPPER, VINES } from '../../content/wild.ts';
import { damp, dirX, dirZ, lerp } from '../../shared/math.ts';
import type { SpearShape } from '../../sim/combat/spears.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import type { Enemy } from '../../sim/entities/enemy.ts';
import type { World } from '../../sim/world.ts';
import { MIRE } from '../materials/jungleMaterials.ts';
import type { WildView } from '../scene/wildView.ts';
import { DANGER, type Emitter, HEAL, PALE, type Rgb, r, VENOM } from './emitter.ts';
import { MARK } from './groundMarks.ts';
import { TaintedGround } from './taintedGround.ts';

type EventOf<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>;

const OWNER = { toss: 12e6, seed: 13e6, vine: 14e6, snapper: 15e6, puff: 16e6, spears: 17e6 } as const;
/** Wet earth and bits of bark. */
export const EARTH: Rgb = [0.12, 0.1, 0.06];
/** Air full of spores. */
const GAS: Rgb = [0.3, 0.42, 0.08];
/** The same from the hero. */
const OWN_GAS: Rgb = [0.07, 0.3, 0.3];
/** What runs out of plants. */
export const SAP: Rgb = [1.5, 2.3, 0.35];
const NECTAR: Rgb = [3.2, 0.4, 1.5];
const POLLEN: Rgb = [1.7, 1.35, 0.5];
const GLIMMER: Rgb = [0.35, 1.7, 1.5];
const CURSED: Rgb = [1.3, 0.4, 2.8];
const DROPS: Rgb = [0.7, 1.7, 2.1];
/** Everything of the hero is pale blue. */
const OWN = 0x9cc4ff;
const GREEN = 0x9ad010;
/** Metres between two spears. */
const APART = 0.62;

/** Everything that grows, stings and smells: poison, spores, leaves, vines and spears of wood. */
export class JungleEffects {
  readonly ground = new TaintedGround();
  /** The plants themselves. There are none before the fourth layer has been loaded. */
  view: WildView | null = null;
  private readonly fx: Emitter;
  private timer = 0;
  /** How far the poison has risen, 0 to 1. */
  private risen = 0;

  constructor(fx: Emitter) {
    this.fx = fx;
  }

  clear(): void {
    this.ground.clear();
    this.view?.clear();
    this.risen = 0;
    MIRE.uMire.value.set(0, 0, 0, 0);
    MIRE.uMireWarn.value = 0;
  }

  /** Leaves fly to all sides. */
  leaves(x: number, y: number, z: number, count: number, speed: number, size = 1): void {
    const { fx } = this;
    for (let i = 0; i < count; i += 3) fx.chunks(fx.leaves, x, y, z, r(0, 6.3), 3, speed, size);
  }

  /** Something heavy breaks through the ground. */
  earth(x: number, z: number, wide: number, power = 1): void {
    const { fx } = this;
    fx.dust(x, 0.05, z, 12 * power, wide * 0.5, 2, 0.42, EARTH, 0.65, 1);
    fx.chunks(fx.debris, x, 0.15, z, r(0, 6), 7 * power, 3.6, 0.7);
    fx.chunks(fx.debris, x, 0.15, z, r(0, 6), 5 * power, 2.6, 0.5);
    this.leaves(x, 0.3, z, 6 * power, 2.6);
  }

  private splash(x: number, z: number, color: Rgb, count: number, speed: number): void {
    for (let i = 0; i < 3; i++) this.fx.sparks(x, 0.12, z, i * 2.1 + r(0, 1), 1.1, count / 3, speed, color);
  }

  /** Paints the warning on the floor. True if nothing else has to be shown. */
  windup(e: EventOf<'windup'>, enemy: Enemy, world: World): boolean {
    const { fx } = this;
    const { marks } = fx;
    const lane = (half: number, long: number, power: number): void => {
      let far = 1;
      const a = enemy.facing;
      while (far < long && world.field.distance(e.x + dirX(a) * far, e.z + dirZ(a) * far) > 0.08) far += 0.25;
      marks.add(MARK.lane, e.x, e.z, half, e.duration, DANGER, {
        angle: a,
        length: Math.min(far, long) / 2,
        owner: e.enemy,
        power,
      });
    };
    switch (e.attack) {
      case 'thornLeap':
        lane(0.55 * enemy.size, 3.2, 0.75);
        fx.flare(e.x, 0.6, e.z, 0.2, NECTAR, 0.2, 0.8);
        return true;
      case 'scythes':
        lane(1.15 * enemy.size, 4.6, 1);
        fx.flare(e.x, 1.7 * enemy.size, e.z, 0.4, NECTAR, 0.25, 0.9);
        return true;
      case 'hornCharge':
        lane(1.1 * enemy.size, 12.2, 1);
        fx.dust(e.x, 0.05, e.z, 6, 0.6, 1.4, 0.3, EARTH, 0.5, 0.8);
        return true;
      case 'rootGrasp':
        marks.add(MARK.sector, enemy.goal.x, enemy.goal.z, 1.25, e.duration, DANGER, {
          owner: e.enemy,
          power: 1,
        });
        return true;
      case 'spitGlobs':
        // Each clump marks the place where it will land.
        return true;
      case 'sporePuff':
      case 'sporeRing':
        marks.add(
          MARK.sector,
          e.x,
          e.z,
          (e.attack === 'sporePuff' ? 2.5 : 2.6) * enemy.size,
          e.duration,
          DANGER,
          {
            owner: e.enemy,
            power: 1.1,
          },
        );
        fx.motes(e.x, 0.8, e.z, 14, 0.7, 1, VENOM, 0.9, 0.06);
        return true;
      case 'mend':
      case 'sow':
        marks.add(MARK.curse, e.x, e.z, 1.9, e.duration + 0.3, 0x9a40ff, { power: 1.4 });
        fx.motes(e.x, 1.2, e.z, 16, 0.6, 1.4, CURSED, 1, 0.055);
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
      case 'thornLeap':
        this.leaves(e.x, 0.4, e.z, 4, 2.4, 0.8);
        fx.dust(e.x, 0.05, e.z, 4, 0.25, 1.4, 0.26, EARTH, 0.5, 0.6);
        return true;
      case 'rootLash':
        // The whip sweeps the ground at its full length.
        for (let i = 0; i < 9; i++) {
          const a = e.facing + (i / 8 - 0.5) * 3.3;
          const d = r(2.6, 3.9) * size;
          fx.dust(e.x + dirX(a) * d, 0.05, e.z + dirZ(a) * d, 2, 0.35, 1.6, 0.32, EARTH, 0.55, 0.7);
          if (i % 2 === 0) this.leaves(e.x + dirX(a) * d, 0.5, e.z + dirZ(a) * d, 2, 3);
        }
        camera.shake(0.22);
        return true;
      case 'rootStomp': {
        const wide = 1.95 * size;
        marks.add(MARK.crack, e.x, e.z, wide * 0.95, 9, 0x0c0b07);
        marks.add(MARK.ring, e.x, e.z, wide * 1.2, 0.36, 0xff9050, { power: 1.1 });
        this.earth(e.x, e.z, wide, 1.4);
        camera.shake(0.36);
        return true;
      }
      case 'rootGrasp':
        // The roots come out where the hero is, see the event `grasp`.
        return true;
      case 'spitGlobs': {
        const [x, z] = ahead(0.6);
        this.splash(x, z, VENOM, 9, 4);
        fx.sparks(x, 1.5, z, e.facing, 0.7, 12, 6, VENOM);
        return true;
      }
      case 'sporePuff':
      case 'sporeRing':
        this.burst(e.x, e.z, 2.6 * size);
        return true;
      case 'scythes': {
        const [x, z] = ahead(1.4);
        fx.sparks(x, 0.9, z, e.facing + 1.2, 0.5, 8, 8, PALE);
        fx.sparks(x, 0.9, z, e.facing - 1.2, 0.5, 8, 8, PALE);
        this.leaves(e.x, 0.5, e.z, 6, 3);
        fx.dust(e.x, 0.05, e.z, 8, 0.4, 2.2, 0.32, EARTH, 0.5, 0.7);
        camera.shake(0.12);
        return true;
      }
      case 'nip': {
        const [x, z] = ahead(1);
        fx.sparks(x, 1, z, e.facing, 0.8, 7, 6, PALE);
        return true;
      }
      case 'hornCharge':
        this.earth(e.x, e.z, 1.4);
        camera.shake(0.24);
        return true;
      case 'hornToss': {
        const [x, z] = ahead(1.5 * size);
        fx.dust(x, 0.05, z, 12, 0.6, 2.6, 0.4, EARTH, 0.6, 0.9);
        fx.chunks(fx.debris, x, 0.3, z, e.facing, 8, 4.4, 0.7);
        this.leaves(x, 0.4, z, 5, 3.4);
        marks.add(MARK.ring, x, z, 1.7, 0.3, 0xff9050, { power: 0.8 });
        camera.shake(0.26);
        return true;
      }
      case 'mend':
      case 'sow':
        fx.motes(e.x, 1.6, e.z, 26, 0.7, 2, CURSED, 1.1, 0.06);
        marks.add(MARK.ring, e.x, e.z, 2.2, 0.5, 0xb060ff, { power: 1.3 });
        lights.flash(e.x, 1.6, e.z, 0x9a4cff, 18, 0.35);
        return true;
    }
    return false;
  }

  /** A cloud of spores bursts out of something. */
  burst(x: number, z: number, radius: number, own = false): void {
    const { fx } = this;
    const color = own ? OWN_GAS : GAS;
    fx.marks.add(MARK.ring, x, z, radius * 1.15, 0.45, own ? 0x60d0d0 : GREEN, { power: 1.7 });
    fx.marks.add(MARK.burst, x, z, radius, 0.5, own ? 0x208080 : 0x6c9a08, { power: 1.2 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.28;
      fx.blow(
        x + dirX(a) * 0.4,
        r(0.3, 1.1),
        z + dirZ(a) * 0.4,
        dirX(a),
        dirZ(a),
        radius * 1.7,
        0.42,
        color,
        0.5,
        1.1,
      );
    }
    fx.motes(x, 0.5, z, 26, radius * 0.4, 1.6, own ? GLIMMER : VENOM, 1.1, 0.06);
    fx.lights.flash(x, 1.2, z, own ? 0x50d0d0 : 0xa8e020, 18, 0.35);
    fx.camera.shake(0.18);
  }

  private spearMark(e: EventOf<'spears'>): void {
    const { marks } = this.fx;
    const s = e.shape;
    const owner = OWNER.spears + e.spears;
    if (s.kind === 'ring')
      marks.add(MARK.sector, s.x, s.z, s.to, e.duration, DANGER, { owner, inner: s.from / s.to, power: 1 });
    else if (s.kind === 'spot') marks.add(MARK.sector, s.x, s.z, s.radius, e.duration, DANGER, { owner });
    else
      marks.add(MARK.lane, s.x, s.z, s.half, e.duration, DANGER, {
        owner,
        angle: s.angle,
        length: s.length / 2,
        power: 1,
      });
  }

  private spearsUp(s: SpearShape): void {
    const { fx, view } = this;
    if (s.kind === 'ring') {
      const rows = Math.max(1, Math.round((s.to - s.from) / 0.85));
      for (let k = 0; k < rows; k++) {
        const d = lerp(s.from, s.to, (k + 0.5) / rows);
        const count = Math.round((d * 6.28) / (APART * 1.25));
        for (let i = 0; i < count; i++) {
          const a = ((i + k * 0.5) / count) * 6.28;
          view?.spear(s.x + dirX(a) * d, s.z + dirZ(a) * d, r(0.7, 1.05), r(0, 0.03));
          if (i % 5 === 0)
            fx.dust(s.x + dirX(a) * d, 0.05, s.z + dirZ(a) * d, 2, 0.4, 1.2, 0.36, EARTH, 0.55, 0.8);
        }
      }
      fx.camera.shake(0.4);
      return;
    }
    if (s.kind === 'spot') {
      const count = Math.max(5, Math.round((s.radius * s.radius * 3.1) / (APART * APART)));
      for (let i = 0; i < count; i++) {
        const a = i * 2.39996;
        const d = Math.sqrt((i + 0.5) / count) * s.radius * 0.92;
        view?.spear(s.x + dirX(a) * d, s.z + dirZ(a) * d, r(0.7, 1), 0, dirZ(a) * 0.16, -dirX(a) * 0.16);
      }
      this.earth(s.x, s.z, s.radius);
      fx.camera.shake(0.25);
      return;
    }
    const count = Math.round(s.length / (APART * 0.72));
    for (let i = 0; i < count; i++) {
      const d = ((i + 0.5) / count) * s.length;
      const side = (i % 2 === 0 ? 1 : -1) * s.half * r(0.15, 0.6);
      const x = s.x + dirX(s.angle) * d + dirZ(s.angle) * side;
      const z = s.z + dirZ(s.angle) * d - dirX(s.angle) * side;
      view?.spear(x, z, r(0.75, 1.1), d * 0.012);
      if (i % 3 === 0) fx.dust(x, 0.05, z, 2, 0.35, 1.3, 0.34, EARTH, 0.55, 0.8);
    }
    fx.camera.shake(0.3);
  }

  handle(e: SimEvent): boolean {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    this.view?.handle(e);
    switch (e.type) {
      // ---- Poison and water
      case 'heroPoisoned':
        this.splash(e.x, e.z, VENOM, 9, 3);
        fx.motes(e.x, 0.8, e.z, 12, 0.4, 1.2, VENOM, 0.9, 0.06);
        marks.add(MARK.ring, e.x, e.z, 1.3, 0.4, GREEN, { power: 1.1 });
        lights.flash(e.x, 1.4, e.z, 0x9ad020, 12, 0.3);
        break;
      case 'wither':
        fx.motes(e.x, 0.9, e.z, 3, 0.3, 0.9, VENOM, 0.7, 0.05);
        break;
      case 'heroCleansed':
        marks.add(MARK.ring, e.x, e.z, 1.7, 0.45, 0x80ffd8, { power: 1.5 });
        fx.motes(e.x, 0.4, e.z, 22, 0.5, 1.8, HEAL, 1, 0.055);
        lights.flash(e.x, 1.2, e.z, 0x60ffb8, 14, 0.4);
        break;
      case 'wash':
        for (let i = 0; i < 3; i++)
          marks.add(MARK.ring, e.x, e.z, 1 + i * 0.6, 0.5 + i * 0.2, 0x50d8d0, { power: 0.9 });
        this.splash(e.x, e.z, DROPS, 24, 5);
        break;
      case 'bogStep':
        this.splash(e.x, e.z, [0.35, 0.8, 0.08], 9, 3);
        marks.add(MARK.ring, e.x, e.z, 0.9, 0.5, 0x6c9410, { power: 0.7 });
        fx.dust(e.x, 0.05, e.z, 2, 0.3, 0.5, 0.3, GAS, 0.3, 1);
        break;
      case 'patch':
        if (e.kind === 'mend') {
          marks.add(MARK.ring, e.x, e.z, e.radius * 1.1, 0.5, 0xb060ff, { power: 1.2 });
          fx.motes(e.x, 0.2, e.z, 24, e.radius * 0.7, 1.4, CURSED, 1.1, 0.055);
        }
        break;
      case 'toss':
        if (e.seed)
          marks.add(MARK.aura, e.x, e.z, e.radius, e.duration + SEED.hatches, 0xffc04a, {
            owner: OWNER.seed + e.toss,
            power: 0.75,
          });
        else
          marks.add(MARK.sector, e.x, e.z, e.radius, e.duration, DANGER, {
            owner: OWNER.toss + e.toss,
            power: 1.05,
          });
        break;
      case 'tossLands':
        if (e.seed) {
          fx.dust(e.x, 0.05, e.z, 5, 0.3, 1.1, 0.24, EARTH, 0.5, 0.6);
          break;
        }
        marks.cancel(OWNER.toss + e.toss);
        marks.add(MARK.ring, e.x, e.z, 1.7, 0.36, GREEN, { power: 1.5 });
        this.splash(e.x, e.z, VENOM, 30, 6);
        fx.dust(e.x, 0.2, e.z, 8, 0.5, 1.5, 0.4, GAS, 0.45, 0.9);
        lights.flash(e.x, 0.9, e.z, 0xa8e020, 15, 0.25);
        camera.shake(0.13);
        break;
      case 'seed':
        marks.cancel(OWNER.seed + e.seed);
        if (e.crushed) {
          marks.add(MARK.ring, e.x, e.z, 1.2, 0.3, 0xffd080, { power: 1.2 });
          this.splash(e.x, e.z, NECTAR, 15, 4);
          this.leaves(e.x, 0.2, e.z, 4, 2.4, 0.7);
        } else this.earth(e.x, e.z, 0.7, 0.6);
        break;
      // ---- Plants
      case 'vine': {
        const owner = OWNER.vine + e.vine;
        if (e.phase === 'warn')
          marks.add(MARK.sector, e.x, e.z, VINES.radius, e.duration, DANGER, { owner, power: 0.95 });
        else marks.cancel(owner);
        if (e.phase === 'close') {
          this.leaves(e.x, 0.4, e.z, 6, 2.6);
          fx.dust(e.x, 0.05, e.z, 8, 0.6, 1.4, 0.34, EARTH, 0.55, 0.8);
          marks.add(MARK.ring, e.x, e.z, 1.5, 0.3, 0xff9050, { power: 0.9 });
        } else if (e.phase === 'hurt') {
          this.leaves(e.x, 0.2, e.z, 4, 2.2, 0.8);
          this.splash(e.x, e.z, SAP, 6, 4);
        } else if (e.phase === 'cut') {
          this.leaves(e.x, 0.2, e.z, 14, 3.4);
          this.splash(e.x, e.z, SAP, 15, 5);
          marks.add(MARK.ring, e.x, e.z, 1.6, 0.4, OWN, { power: 1 });
        }
        break;
      }
      case 'snapper': {
        const owner = OWNER.snapper + e.snapper;
        if (e.phase === 'warn') {
          marks.add(MARK.sector, e.x, e.z, SNAPPER.radius, e.duration, DANGER, { owner, power: 1.1 });
          fx.motes(e.x, 0.3, e.z, 8, 0.5, 0.8, NECTAR, 0.7, 0.05);
        } else if (e.phase === 'bite') {
          marks.cancel(owner);
          marks.add(MARK.ring, e.x, e.z, SNAPPER.radius * 1.3, 0.3, 0xff70a0, { power: 1.5 });
          for (let i = 0; i < 4; i++) fx.sparks(e.x, 0.8, e.z, i * 1.6, 0.8, 6, 6, NECTAR);
          this.earth(e.x, e.z, 1.6, 0.8);
          lights.flash(e.x, 1, e.z, 0xff4090, 16, 0.2);
          camera.shake(0.32);
        }
        break;
      }
      case 'puff': {
        const owner = OWNER.puff + e.puff;
        if (e.phase === 'swell')
          marks.add(MARK.sector, e.x, e.z, e.radius, e.duration, DANGER, { owner, power: 1 });
        else if (e.phase === 'burst') {
          marks.cancel(owner);
          this.burst(e.x, e.z, PUFF.cloud.radius);
        }
        break;
      }
      case 'dewcup':
        if (!e.open) break;
        marks.add(MARK.ring, e.x, e.z, e.radius * 1.1, 0.6, 0x60ffc8, { power: 1.7 });
        marks.add(MARK.burst, e.x, e.z, e.radius, 0.7, 0x30b890, { power: 1.1 });
        for (let i = 0; i < 5; i++) fx.sparks(e.x, 0.8, e.z, i * 1.26, 0.6, 9, 6, DROPS);
        fx.motes(e.x, 0.6, e.z, 34, 1, 1.8, HEAL, 1.2, 0.06);
        lights.flash(e.x, 1.2, e.z, 0x60ffc0, 24, 0.5);
        break;
      case 'flower':
        if (e.phase === 'grow') {
          fx.motes(e.x, 0.2, e.z, 12, 0.3, 1.2, HEAL, 0.9, 0.05);
          this.leaves(e.x, 0.2, e.z, 3, 1.6, 0.6);
        } else if (e.phase === 'taken') {
          marks.add(MARK.ring, e.x, e.z, 1.4, 0.4, 0x60ff98, { power: 1.4 });
          fx.motes(e.x, 0.4, e.z, 24, 0.4, 2, HEAL, 1, 0.06);
        }
        break;
      // ---- Those who hide
      case 'rustle':
        this.leaves(e.x, 0.25, e.z, 3, 1.5, 0.75);
        fx.dust(e.x, 0.05, e.z, 2, 0.3, 0.6, 0.22, EARTH, 0.4, 0.6);
        break;
      case 'unveil':
        this.leaves(e.x, 0.9, e.z, 11, 3);
        marks.add(MARK.ring, e.x, e.z, 1.6, 0.35, 0x58d0a8, { power: 1.1 });
        break;
      case 'bush':
        this.leaves(e.x, 0.5, e.z, 14, 3.2);
        fx.dust(e.x, 0.05, e.z, 6, 0.4, 1.5, 0.3, EARTH, 0.55, 0.7);
        fx.flare(e.x, 0.6, e.z, 0.4, NECTAR, 0.25, 0.9);
        break;
      case 'burrow':
        this.earth(e.x, e.z, 1.3, 1.5);
        marks.add(MARK.crack, e.x, e.z, 1.2, 9, 0x0c0b07);
        break;
      // ---- Roots
      case 'grasp':
        marks.add(MARK.crack, e.x, e.z, e.radius, 8, 0x0c0b07);
        marks.add(MARK.ring, e.x, e.z, e.radius * 1.3, 0.3, 0xff9050, { power: 1.1 });
        this.earth(e.x, e.z, e.radius);
        camera.shake(e.caught ? 0.3 : 0.16);
        break;
      case 'heroHeld':
        marks.add(MARK.ring, e.x, e.z, 1.2, 0.35, 0xff7a40, { power: 1.4 });
        this.leaves(e.x, 0.4, e.z, 6, 2.4);
        camera.shake(0.28);
        break;
      case 'rootCut':
        this.leaves(e.x, 0.6, e.z, 4, 3, 0.8);
        this.splash(e.x, e.z, SAP, 9, 4);
        fx.chunks(fx.debris, e.x, 0.6, e.z, r(0, 6), 3, 3.4, 0.4);
        break;
      case 'heroFreed':
        marks.add(MARK.ring, e.x, e.z, 1.7, 0.4, OWN, { power: 1.5 });
        for (let i = 0; i < 3; i++) fx.chunks(fx.debris, e.x, 0.6, e.z, i * 2.1, 5, 4.4, 0.55);
        this.leaves(e.x, 0.6, e.z, 9, 3.6);
        break;
      case 'spears':
        this.spearMark(e);
        break;
      case 'spearsUp':
        marks.cancel(OWNER.spears + e.spears);
        this.spearsUp(e.shape);
        break;
      case 'fence':
        this.fence(e);
        break;
      // ---- Those of the hero
      case 'snared':
        marks.add(MARK.ring, e.x, e.z, 1.4, 0.4, OWN, { power: 1.3 });
        this.leaves(e.x, 0.3, e.z, 5, 2.4);
        fx.dust(e.x, 0.05, e.z, 5, 0.4, 1.2, 0.3, EARTH, 0.5, 0.7);
        break;
      case 'faded':
        marks.add(MARK.ring, e.x, e.z, 1.3, 0.5, OWN, { power: 0.9 });
        fx.motes(e.x, 0.6, e.z, 14, 0.4, 0.9, PALE, 0.8);
        break;
      case 'thorns':
        fx.sparks(e.x + dirX(e.angle) * 0.5, 1.1, e.z + dirZ(e.angle) * 0.5, e.angle, 0.8, 14, 8, PALE);
        this.leaves(e.x, 1, e.z, 2, 3, 0.6);
        break;
      case 'thunder':
        this.lightning(e.x, e.z, e.radius);
        break;
      case 'tipped':
        this.earth(e.x, e.z, 1.8, 1.8);
        marks.add(MARK.ring, e.x, e.z, 2.6, 0.45, 0xffe0a0, { power: 1.5 });
        marks.add(MARK.crack, e.x, e.z, 1.7, 9, 0x0c0b07);
        lights.flash(e.x, 1.2, e.z, 0xffe0a0, 18, 0.3);
        camera.shake(0.5);
        camera.hit(0.04);
        break;
      default:
        return false;
    }
    return true;
  }

  private fence(e: EventOf<'fence'>): void {
    const { fx } = this;
    const a = (e.turn * Math.PI) / 180;
    if (e.phase === 'hurt') {
      const at = r(-0.6, 0.6) * e.half;
      const [x, z] = [e.x + dirX(a) * at, e.z + dirZ(a) * at];
      fx.chunks(fx.debris, x, 1, z, r(0, 6), 4, 3.4, 0.5);
      this.leaves(x, 1, z, 4, 3);
      return;
    }
    for (let d = -e.half; d <= e.half; d += 0.9) {
      const [x, z] = [e.x + dirX(a) * d, e.z + dirZ(a) * d];
      if (e.phase === 'cut') {
        fx.chunks(fx.debris, x, 0.9, z, r(0, 6), 5, 4.4, 0.7);
        this.leaves(x, 1.1, z, 5, 3.6);
      }
      fx.dust(x, 0.05, z, 4, 0.5, 1.6, 0.42, EARTH, 0.6, 1);
    }
    fx.camera.shake(0.24);
  }

  /** The hammers end their dance in thunder. */
  private lightning(x: number, z: number, radius: number): void {
    const { fx } = this;
    const bolt: Rgb = [2.2, 3.2, 5.5];
    let [bx, bz] = [x + r(-0.6, 0.6), z + r(-0.6, 0.6)];
    for (let y = 7; y > 0; y -= 0.22) {
      const t = y / 7;
      bx = lerp(x, bx, 0.86) + r(-0.2, 0.2) * t;
      bz = lerp(z, bz, 0.86) + r(-0.2, 0.2) * t;
      fx.flare(bx, y, bz, r(0.16, 0.3), bolt, r(0.1, 0.24), 1);
    }
    for (let i = 0; i < 12; i++) fx.sparks(x, 0.3, z, (i / 12) * 6.28, 0.25, 4, 13, bolt);
    fx.marks.add(MARK.ring, x, z, radius * 1.1, 0.4, OWN, { power: 2.2 });
    fx.marks.add(MARK.burst, x, z, radius, 0.4, 0x4070ff, { power: 1.5 });
    fx.marks.add(MARK.crack, x, z, radius * 0.6, 8, 0x0a0a0e);
    fx.dust(x, 0.05, z, 18, 0.8, 4, 0.45, EARTH, 0.55, 0.9);
    fx.lights.flash(x, 2, z, 0xa8c8ff, 48, 0.3);
    fx.camera.shake(0.55);
  }

  update(world: World, alpha: number, dt: number, green: boolean): void {
    this.ground.update(world, dt);
    this.view?.update(world, alpha, dt);
    this.rise(world, dt);
    this.timer += dt;
    const beats = Math.min(3, Math.floor(this.timer / 0.03));
    this.timer %= 0.03;
    for (let i = 0; i < beats; i++) {
      this.simmer(world);
      if (green) this.air(world);
    }
  }

  /** The poison creeps in from the edge of the hall, and back again. */
  private rise(world: World, dt: number): void {
    const { mire } = world.wild;
    const goal = mire ? 1 : 0;
    this.risen += (goal - this.risen) * damp(mire ? 2.4 : 1.6, dt);
    const u = MIRE.uMire.value;
    if (mire) {
      const wide = 1 + (1 - this.risen) * 0.6;
      u.set(mire.x, mire.z, mire.w * wide, mire.d * wide);
    } else if (this.risen < 0.02) u.set(0, 0, 0, 0);
    else if (u.z > 0) {
      const grow = 1 + dt * 0.55;
      u.z *= grow;
      u.w *= grow;
    }
  }

  private simmer(world: World): void {
    const { fx } = this;
    const p = world.player;
    for (const c of world.wild.patches) {
      if (Math.abs(c.x - p.x) > 20 || Math.abs(c.z - p.z) > 14) continue;
      const a = r(0, 6.3);
      const d = Math.sqrt(Math.random()) * c.radius * 0.85;
      const [x, z] = [c.x + dirX(a) * d, c.z + dirZ(a) * d];
      const strong = Math.min(1, c.left * 1.5);
      if (c.kind === 'cloud') {
        const own = c.own !== null;
        if (Math.random() < 0.62 * strong)
          fx.blow(x, r(0.2, 1), z, dirX(a + 1.6), dirZ(a + 1.6), 0.35, 0.7, own ? OWN_GAS : GAS, 0.42, 1.5);
        if (Math.random() < 0.2) fx.motes(x, 0.2, z, 1, 0.2, 0.6, own ? GLIMMER : VENOM, 1.1, 0.045);
      } else if (c.kind === 'puddle') {
        if (Math.random() < 0.12 * strong) fx.sparks(x, 0.06, z, r(0, 6), 3, 3, 1.6, VENOM);
        if (Math.random() < 0.08) fx.dust(x, 0.08, z, 1, 0.2, 0.2, 0.3, GAS, 0.28, 1.2);
      } else {
        if (Math.random() < 0.3 * strong) fx.motes(x, 0.05, z, 1, 0.2, 1.5, CURSED, 1.2, 0.05);
        if (Math.random() < 0.08) this.leaves(x, 0.1, z, 1, 1, 0.45);
      }
    }
    if (p.state !== 'dead' && p.venom.pending > 0 && Math.random() < 0.3)
      fx.motes(p.x + r(-0.25, 0.25), r(0.5, 1.6), p.z, 1, 0.2, 0.7, VENOM, 0.8, 0.055);
    for (const e of world.enemies)
      if (e.def.kind === 'hornedBeetle' && e.state === 'attack' && Math.hypot(e.vx, e.vz) > 4) {
        fx.dust(e.x, 0.05, e.z, 2, 0.6, 1.1, 0.44, EARTH, 0.6, 0.9);
        if (Math.random() < 0.4) this.leaves(e.x, 0.3, e.z, 1, 2.6, 0.8);
      } else if (e.def.kind === 'sporeMother' && e.state !== 'dead' && Math.random() < 0.05)
        fx.motes(e.x + r(-0.7, 0.7), 2, e.z + r(-0.6, 0.6), 1, 0.2, -0.5, POLLEN, 1.6, 0.04);
  }

  /** Glowing spores, a leaf that falls now and then, and bubbles in the bog. */
  private air(world: World): void {
    const { fx } = this;
    const { x, z } = world.player;
    if (Math.random() < 0.28)
      fx.motes(
        x + r(-15, 15),
        r(0.2, 2.4),
        z + r(-10, 9),
        1,
        0.4,
        0.22,
        Math.random() < 0.6 ? GLIMMER : POLLEN,
        r(2, 4),
        0.034,
      );
    if (Math.random() < 0.035) {
      const [lx, lz] = [x + r(-14, 14), z + r(-9, 8)];
      if (world.field.wallDistance(lx, lz) > 0.3)
        fx.chunks(fx.leaves, lx, r(3, 4.6), lz, r(0, 6), 1, 0.5, 0.8);
    }
    for (let i = 0; i < 2; i++) {
      const [bx, bz] = [x + r(-15, 15), z + r(-10, 9)];
      if (Math.random() < 0.4 && world.wild.foul(world, bx, bz)) {
        fx.sparks(bx, -0.18, bz, r(0, 6), 3, 3, 1.5, [0.5, 1.2, 0.1]);
        if (Math.random() < 0.35) fx.dust(bx, -0.1, bz, 1, 0.3, 0.2, 0.55, GAS, 0.26, 2.2);
      }
    }
  }
}
