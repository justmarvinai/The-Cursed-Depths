import { BUD, type BudKind, GAS } from '../../content/marvels.ts';
import { angleOf, dirX, dirZ } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import type { World } from '../../sim/world.ts';
import type { HeroActor } from '../characters/heroActor.ts';
import { DANGER, type Emitter, FIRE, ICE, type Rgb, r } from './emitter.ts';
import { MARK } from './groundMarks.ts';

type MarvelEvent = Extract<SimEvent, { type: 'marvel' }>;
const BLOOD: Rgb = [2.2, 0.12, 0.1];
const POLLEN: Readonly<Record<BudKind, { mote: Rgb; hex: number }>> = {
  thorns: { mote: [3.2, 0.5, 0.4], hex: 0xff6a5a },
  nectar: { mote: [4, 2.7, 0.8], hex: 0xffd070 },
  sleep: { mote: [2, 1.7, 3.6], hex: 0xc4b4ff },
};
const BONE: Rgb = [2.6, 2, 1.5];
const WHITE_HOT: Rgb = [4.6, 3.6, 2.2];
const SOUL: Rgb = [1, 2, 4];
const SNOW: Rgb = [1.5, 1.8, 2.1];
const WATER: Rgb = [0.5, 1.1, 1.5];
const FAR = 20;
/** Seconds between two rounds of small things. */
const BEAT = 0.05;

/** Light, dust and splinters of what only one stage has. */
export class MarvelEffects {
  private readonly fx: Emitter;
  private beat = 0;

  constructor(fx: Emitter) {
    this.fx = fx;
  }

  handle(e: MarvelEvent, world: World): void {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    const { x, z } = e;
    const p = world.player;
    switch (e.what) {
      case 'lit':
        marks.add(MARK.sector, x, z, e.r, e.duration, DANGER, { power: 1.1 });
        fx.sparks(x, 0.5, z, 0, 3.15, 16, 5, FIRE);
        lights.flash(x, 1, z, 0xffa040, 20, e.duration);
        break;
      case 'blows':
        this.bang(e);
        break;
      case 'drinks':
        for (let i = 0; i < 3; i++)
          fx.sparks(p.x, 1.1, p.z, angleOf(x - p.x, z - p.z), 0.25, 8, 3.4 + i * 1.6, BLOOD);
        break;
      case 'opens':
        this.opens(e);
        break;
      case 'shoots': {
        const spot = world.realm?.marvels.list.find((m) => m.spot.id === e.marvel)?.spot;
        if (!spot) break;
        const a = angleOf(x - spot.x, z - spot.z);
        const d = Math.hypot(x - spot.x, z - spot.z);
        fx.needle(
          spot.x + dirX(a) * 0.4,
          0.8,
          spot.z + dirZ(a) * 0.4,
          a,
          d / Math.max(0.05, e.duration),
          e.duration,
          BONE,
        );
        fx.sparks(x, 0.9, z, a, 0.6, 5, 4, BLOOD);
        break;
      }
      case 'wilts':
        fx.dust(x, 0.3, z, 7, 0.4, 0.7, 0.35);
        if (e.bud) fx.motes(x, 0.4, z, 14, 0.5, -0.1, POLLEN[e.bud].mote, 1.4, 0.04);
        break;
      case 'cracks':
        marks.add(MARK.sector, x, z, e.r, e.duration, DANGER, { power: 0.75 });
        fx.sparks(x, 0.1, z, 0, 3.15, 18, 4, ICE);
        for (let i = 0; i < 8; i++) {
          const [a, d] = [r(0, 6.28), Math.sqrt(Math.random()) * e.r];
          fx.motes(x + dirX(a) * d, 0.05, z + dirZ(a) * d, 2, 0.1, 0.9, SNOW, 0.5, 0.04);
        }
        camera.shake(0.12);
        break;
      case 'breaks':
        this.breaks(e);
        break;
      case 'dips':
        fx.sparks(x, 1.05, z, 0, 3.15, 60, 8, WHITE_HOT);
        fx.sparks(p.x, 1.2, p.z, r(0, 6), 3.15, 30, 5, FIRE);
        lights.flash(x, 1.9, z, 0xffd9a0, 40, 0.7);
        marks.add(MARK.ring, p.x, p.z, 2.2, 0.6, 0xffc070, { power: 1.3 });
        camera.shake(0.2);
        break;
      case 'cools':
        fx.dust(x, 1.1, z, 10, 0.4, 0.9, 0.3);
        break;
      case 'enters':
      case 'leaves':
        this.crosses(e, p.x, p.z);
        break;
      case 'soul':
        fx.motes(x, 0.9, z, 26, 0.2, 2.2, SOUL, 1.1, 0.05);
        fx.motes(p.x, 0.6, p.z, 12, 0.5, 1.2, SOUL, 0.9, 0.04);
        marks.add(MARK.ring, x, z, 1.5, 0.5, 0x9fc4ff, { power: 1 });
        lights.flash(x, 1.2, z, 0x9fc4ff, 16, 0.4);
        break;
      case 'whole':
        fx.motes(x, 0.2, z, 90, 0.9, 3.6, SOUL, 1.7, 0.055);
        marks.add(MARK.ring, x, z, 4, 1, 0xb8d4ff, { power: 1.4 });
        lights.flash(x, 1.8, z, 0xb8d4ff, 34, 1);
        break;
      default:
        break;
    }
  }

  private bang({ x, z, r: size }: MarvelEvent): void {
    const { fx } = this;
    fx.fireball(x, 0.4, z, size * 0.5, 15);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + r(-0.2, 0.2);
      const d = size * r(0.4, 0.8);
      fx.fireball(x + dirX(a) * d, 0.3, z + dirZ(a) * d, size * 0.2, 4);
      fx.dust(x + dirX(a) * size * 0.8, 0.1, z + dirZ(a) * size * 0.8, 3, 0.6, 3.4, 0.6);
    }
    fx.sparks(x, 0.6, z, 0, 3.15, 80, 13, FIRE);
    fx.chunks(fx.debris, x, 0.3, z, 0, 14, 6, 0.6);
    fx.marks.add(MARK.ring, x, z, size * 1.15, 0.45, 0xffb060, { power: 1.6 });
    fx.marks.add(MARK.ash, x, z, size, 22, 0x0c0907);
    fx.lights.flash(x, 1.6, z, 0xffa850, 90, 0.55);
    fx.camera.shake(0.75);
    fx.camera.hit(0.05);
  }

  private opens({ x, z, bud }: MarvelEvent): void {
    if (!bud) return;
    const { fx } = this;
    const { mote, hex } = POLLEN[bud];
    fx.motes(x, 0.6, z, 44, 0.4, 2.2, mote, 1.5, 0.055);
    fx.sparks(x, 0.6, z, 0, 3.15, 20, 5, mote);
    fx.lights.flash(x, 1.4, z, hex, 26, 0.7);
    fx.marks.add(
      MARK.ring,
      x,
      z,
      bud === 'sleep' ? BUD.sleep.radius : 1.8,
      bud === 'sleep' ? 0.9 : 0.5,
      hex,
      {
        power: 1.2,
      },
    );
    if (bud !== 'sleep') return;
    // A cloud that rolls over everybody
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * Math.PI * 2 + r(-0.1, 0.1);
      fx.motes(x + dirX(a) * r(1, 5.5), r(0.2, 1.1), z + dirZ(a) * r(1, 5.5), 2, 0.5, 0.35, mote, 2.4, 0.05);
      fx.blow(x, 0.7, z, dirX(a), dirZ(a), r(3, 6.5), r(0.3, 0.6), [0.36, 0.31, 0.52], 0.16, 1.2);
    }
  }

  private breaks({ x, z, r: size }: MarvelEvent): void {
    const { fx } = this;
    for (let i = 0; i < 16; i++) {
      const [a, d] = [(i / 16) * Math.PI * 2, size * r(0.2, 0.9)];
      fx.sparks(x + dirX(a) * d, 0.1, z + dirZ(a) * d, a, 0.9, 6, 5, WATER);
      fx.motes(x + dirX(a) * d, 0.05, z + dirZ(a) * d, 3, 0.2, 2.6, WATER, 0.6, 0.05);
    }
    fx.chunks(fx.ice, x, 0.2, z, 0, 26, 5, 0.9);
    fx.marks.add(MARK.ring, x, z, size * 1.1, 0.5, 0xa8dcff, { power: 1.1 });
    fx.lights.flash(x, 1.2, z, 0x9fd8ff, 26, 0.4);
    fx.camera.shake(0.5);
    fx.camera.hit(0.03);
  }

  private crosses({ x, z, what }: MarvelEvent, px: number, pz: number): void {
    const { fx } = this;
    fx.motes(px, 0.3, pz, 50, 0.5, 2.6, SOUL, 1.3, 0.05);
    fx.marks.add(MARK.ring, px, pz, 2.8, 0.7, 0xa9b8ff, { power: 1.3 });
    fx.lights.flash(what === 'enters' ? x : px, 1.5, what === 'enters' ? z : pz, 0xa9b8ff, 30, 0.6);
    fx.camera.shake(0.16);
  }

  /** What goes on all the time: a glowing blade, nectar, bubbles in the water, and the trail behind the mirror. */
  update(world: World, hero: HeroActor, dt: number): void {
    const { realm, player: p } = world;
    if (!realm) return;
    const { fx } = this;
    this.beat += dt;
    if (this.beat < BEAT) return;
    this.beat = 0;
    if (p.whiteHot > 0) this.blade(hero, p.whiteHot);
    if (p.beyond > 0) {
      // Whoever has little time left there flickers.
      const hurry = p.beyond < 4 ? 0.9 : 0.4;
      if (Math.random() < hurry) fx.motes(p.x, r(0.2, 1.7), p.z, 1, 0.3, 0.5, SOUL, 0.8, 0.035);
    }
    for (const m of realm.marvels.list) {
      const { x, z, kind, r: size, bud } = m.spot;
      if (Math.abs(x - p.x) > FAR || Math.abs(z - p.z) > FAR * 0.7) continue;
      const [a, d] = [r(0, 6.28), Math.sqrt(Math.random()) * size];
      const [ox, oz] = [x + dirX(a) * d, z + dirZ(a) * d];
      if (kind === 'gas' && m.phase === 'still') {
        if (Math.random() < 0.16) fx.motes(ox, 0.1, oz, 1, 0.1, 0.5, [0.9, 0.85, 0.3], 1.8, 0.03);
      } else if (kind === 'gas' && m.phase === 'warns') {
        const near = m.t / GAS.fuse;
        for (let i = 0; i < 1 + near * 2; i++)
          fx.flame(ox + r(-1, 1), r(0.1, 0.9), oz + r(-1, 1), 0.24, FIRE, 1.6);
      } else if (kind === 'ice' && m.phase === 'acts') {
        if (Math.random() < 0.35) fx.motes(ox, 0.02, oz, 1, 0.1, 0.35, WATER, 0.7, 0.035);
      } else if (kind === 'basin' && m.phase === 'still') {
        if (Math.random() < 0.5)
          fx.motes(x + r(-0.4, 0.4), 0.95, z + r(-0.4, 0.4), 1, 0.1, 1.5, WHITE_HOT, 0.9, 0.03);
        if (Math.random() < 0.05) fx.sparks(x, 1, z, r(0, 6), 1.2, 5, 3.4, WHITE_HOT);
      } else if (kind === 'mirror' && m.phase === 'still') {
        if (Math.random() < 0.2)
          fx.motes(x + r(-0.5, 0.5), r(0.4, 1.9), z + 0.2, 1, 0.1, 0.3, SOUL, 1.4, 0.028);
      } else if (bud && m.phase === 'acts') {
        if (Math.random() < 0.6) fx.motes(x, 0.7, z, 1, 0.4, 1.1, POLLEN[bud].mote, 1.3, 0.04);
        if (bud === 'nectar' && Math.hypot(p.x - x, p.z - z) < BUD.nectar.radius)
          fx.motes(p.x, 0.3, p.z, 1, 0.4, 1.4, POLLEN.nectar.mote, 0.8, 0.045);
      } else if (bud && m.phase === 'still' && Math.random() < 0.05)
        fx.motes(x, 0.7, z, 1, 0.2, 0.5, POLLEN[bud].mote, 1.5, 0.028);
    }
  }

  /** White-hot iron drips and burns along its whole length. */
  private blade(hero: HeroActor, left: number): void {
    const { fx } = this;
    const { base, tip } = hero.edge();
    const weak = Math.min(1, left / 3);
    for (let i = 0; i < 2; i++) {
      const k = Math.random();
      const [x, y, z] = [
        base.x + (tip.x - base.x) * k,
        base.y + (tip.y - base.y) * k,
        base.z + (tip.z - base.z) * k,
      ];
      fx.flame(x, y, z, 0.13 * (0.5 + weak * 0.5), i ? FIRE : WHITE_HOT, 1.2);
      if (Math.random() < 0.16 * weak) fx.sparks(x, y, z, r(0, 6), 1, 2, 1.6, WHITE_HOT);
    }
  }
}
