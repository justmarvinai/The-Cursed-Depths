import { HOLD, WAGER } from '../../content/quests/rules.ts';
import { taleOf } from '../../content/quests/tales.ts';
import { angleOf } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import { LampsQuest, PickaxeQuest, SearchQuest } from '../../sim/quests/finds.ts';
import { ThiefQuest } from '../../sim/quests/thief.ts';
import { HoldQuest } from '../../sim/quests/walks.ts';
import type { World } from '../../sim/world.ts';
import { VOICES, WICK } from '../scene/questView.ts';
import { CURSE, DUST, type Emitter, PALE, type Rgb, r, STEEL } from './emitter.ts';
import { MARK } from './groundMarks.ts';

const GOLD: Rgb = [4.6, 3.1, 1.1];
const SPARK: Rgb = [5, 2.2, 0.5];
const SOOT: Rgb = [0.24, 0.27, 0.34];
/** Colours of the gems. */
const GEMS: readonly Rgb[] = [
  [3.2, 0.5, 1.6],
  [0.4, 2.6, 2],
  [1.1, 0.9, 3.6],
  [3.6, 1.8, 0.4],
];
const TONES: readonly Rgb[] = [
  [0.6, 1.4, 3.6],
  [0.4, 2.8, 1.5],
  [3.8, 2.1, 0.5],
  [3, 0.8, 2.8],
];
const FAR = 21;
const any = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** Light and dust of the sidequests, and of the gems in the rock. */
export class QuestEffects {
  private readonly fx: Emitter;
  private timer = 0;

  constructor(fx: Emitter) {
    this.fx = fx;
  }

  handle(e: SimEvent, world: World): void {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    switch (e.type) {
      case 'quest':
        this.quest(e);
        break;
      case 'soulFeels':
        if (e.afraid) fx.motes(e.x, 1, e.z, 12, 0.4, 0.5, PALE, 0.7, 0.04);
        break;
      case 'soulDigs':
        fx.dust(e.x, 0.1, e.z, 12, 0.5, 1.4, 0.4, DUST, 0.5, 1);
        fx.chunks(fx.debris, e.x, 0.1, e.z, r(0, 6), 8, 2.6, 0.6);
        break;
      case 'hold':
        this.hold(e.phase, e.x, e.z, HOLD.radius, 0x5f90ff, PALE);
        break;
      case 'wager':
        this.hold(e.phase, e.x, e.z, WAGER.radius, 0xffb040, GOLD);
        break;
      case 'thing':
        if (e.phase === 'hums') {
          marks.add(MARK.ring, e.x, e.z, 2.1, 1.1, 0x7aa0e8, { power: 0.5 });
          fx.motes(e.x, 0.2, e.z, 5, 0.35, 0.9, PALE, 1.2, 0.04);
        } else if (e.phase === 'taken') {
          fx.motes(e.x, 0.3, e.z, 44, 0.4, 2.2, PALE, 1.4, 0.05);
          marks.add(MARK.ring, e.x, e.z, 2, 0.7, 0xbfd4ff, { power: 1.1 });
          lights.flash(e.x, 1.1, e.z, 0xbfd4ff, 18, 0.8);
        } else {
          fx.dust(e.x, 0.05, e.z, 12, 0.3, 1.6, 0.4);
          fx.sparks(e.x, 0.2, e.z, r(0, 6), 3.1, 16, 4, STEEL);
          lights.flash(e.x, 1, e.z, 0xffc060, 14, 0.8);
        }
        break;
      case 'soulLamp':
        if (e.phase === 'lit') {
          fx.fireball(e.x, WICK.y, e.z + WICK.z, 0.28, 12);
          fx.motes(e.x, 0.9, e.z + WICK.z, 22, 0.3, 1.7, SPARK, 1.1, 0.045);
          marks.add(MARK.ring, e.x, e.z + WICK.z, 2.6, 0.6, 0xffa050, { power: 0.9 });
          lights.flash(e.x, 1.4, e.z + 0.5, 0xffa050, 18, 0.5);
        } else fx.dust(e.x, WICK.y, e.z + WICK.z, 8, 0.05, 0.25, 0.22, SOOT, 0.6, 1.6);
        break;
      case 'note':
        fx.motes(e.x, 0.6, e.z, e.own ? 26 : 16, 0.35, 1.9, TONES[e.voice], 1, 0.05);
        marks.add(MARK.ring, e.x, e.z, 1.9, 0.65, VOICES[e.voice], { power: 1.2 });
        lights.flash(e.x, 1.2, e.z, VOICES[e.voice], 16, 0.5);
        break;
      case 'melody':
        if (e.right) {
          fx.motes(e.x, 0.4, e.z, 60, 2.2, 1.9, PALE, 1.7, 0.05);
          marks.add(MARK.ring, e.x, e.z, 4.6, 0.9, 0xbfd4ff, { power: 1 });
        } else fx.dust(e.x, 0.1, e.z, 16, 2, 0.7, 0.4, SOOT, 0.4, 1.2);
        break;
      case 'thief':
        this.thief(e);
        break;
      case 'stolen': {
        const p = world.player;
        const away = angleOf(e.x - p.x, e.z - p.z);
        fx.sparks(p.x, 1.1, p.z, away, 0.7, 26, 6, GOLD);
        fx.motes(p.x, 0.8, p.z, 26, 0.4, 1.4, GOLD, 1, 0.05);
        lights.flash(p.x, 1.6, p.z, 0xffd27a, 24, 0.5);
        camera.shake(0.35);
        break;
      }
      case 'mobGone':
        fx.motes(e.x, 0.5, e.z, 24, e.size + 0.2, 1.6, CURSE, 1.1, 0.05);
        fx.dust(e.x, 0.4, e.z, 10, e.size, 0.6, 0.6, SOOT, 0.5, 1.2);
        break;
      case 'ore':
        this.ore(e, world);
        break;
      case 'shards':
        for (const g of GEMS) fx.motes(e.x, 0.7, e.z, 7, 0.4, 2.4, g, 1.2, 0.05);
        break;
      default:
        break;
    }
  }

  private quest({ phase, x, z, tale }: Extract<SimEvent, { type: 'quest' }>): void {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    if (phase === 'begins') {
      fx.motes(x, 0.3, z, 30, 0.6, 1.6, PALE, 1.3, 0.045);
      marks.add(MARK.ring, x, z, 2.8, 0.8, 0x7aa0e8, { power: 0.9 });
    } else if (phase === 'hunted') {
      fx.motes(x, 0.2, z, 50, 3.4, 1.8, CURSE, 1.5, 0.055);
      camera.shake(0.3);
    } else if (phase === 'ready') {
      fx.motes(x, 0.3, z, 46, 0.7, 2, PALE, 1.6, 0.05);
      marks.add(MARK.ring, x, z, 3.2, 0.9, 0xbfd4ff, { power: 1.1 });
      lights.flash(x, 1.5, z, 0xbfd4ff, 20, 1.1);
    } else {
      // Home. Somebody who breathes stays, and is simply glad.
      const alive = taleOf(tale).alive === true;
      fx.motes(x, 0.4, z, alive ? 30 : 90, 0.6, alive ? 1.8 : 3.4, GOLD, alive ? 1.2 : 2.4, 0.055);
      marks.add(MARK.ring, x, z, 4.4, 1.2, 0xffc060, { power: 1.2 });
      lights.flash(x, 1.8, z, 0xffb765, 34, alive ? 1 : 2.4);
    }
  }

  private hold(
    phase: 'starts' | 'wave' | 'won' | 'lost',
    x: number,
    z: number,
    radius: number,
    color: number,
    tone: Rgb,
  ): void {
    const { fx } = this;
    if (phase === 'starts') {
      fx.marks.add(MARK.ring, x, z, radius, 0.6, color, { power: 1.4 });
      fx.motes(x, 0.2, z, 50, radius, 1.4, tone, 1.3, 0.045);
      fx.lights.flash(x, 1.6, z, color, 22, 0.8);
    } else if (phase === 'wave') {
      fx.marks.add(MARK.ring, x, z, radius + 3, 0.9, 0x8a50ff, { power: 0.9 });
      fx.camera.shake(0.25);
    } else if (phase === 'won') {
      for (let i = 0; i < 3; i++) fx.motes(x, 0.3 + i * 0.6, z, 40, radius * 0.7, 2.6, tone, 1.8, 0.055);
      fx.marks.add(MARK.ring, x, z, radius * 1.8, 1, color, { power: 1.6 });
      fx.lights.flash(x, 1.8, z, color, 40, 1.4);
      fx.camera.shake(0.3);
    } else fx.dust(x, 0.1, z, 26, radius * 0.6, 0.8, 0.5, SOOT, 0.5, 1.4);
  }

  private thief({ phase, x, z }: Extract<SimEvent, { type: 'thief' }>): void {
    const { fx } = this;
    if (phase === 'comes' || phase === 'gives-up') fx.motes(x, 0.6, z, 26, 0.5, 1.2, GOLD, 1.1, 0.04);
    else if (phase === 'loses') fx.motes(x, 0.3, z, 4, 0.25, 0.8, GOLD, 1.7, 0.045);
    else if (phase === 'bolts') fx.dust(x, 0.05, z, 8, 0.2, 1.8, 0.35);
    else if (phase === 'hit') {
      fx.sparks(x, 1, z, r(0, 6), 3.1, 30, 6, GOLD);
      fx.motes(x, 0.8, z, 20, 0.3, 1.8, GOLD, 1, 0.05);
      fx.lights.flash(x, 1.4, z, 0xffd27a, 20, 0.35);
      fx.camera.shake(0.2);
    } else if (phase === 'caught') {
      fx.sparks(x, 1, z, r(0, 6), 3.1, 60, 7, GOLD);
      fx.motes(x, 0.4, z, 60, 0.6, 2.6, GOLD, 1.8, 0.055);
      fx.marks.add(MARK.ring, x, z, 3, 0.8, 0xffc060, { power: 1.4 });
      fx.lights.flash(x, 1.5, z, 0xffd27a, 34, 0.9);
      fx.camera.shake(0.35);
      fx.camera.hit(0.02);
    }
  }

  private ore({ phase, x, z }: Extract<SimEvent, { type: 'ore' }>, world: World): void {
    const { fx } = this;
    const p = world.player;
    const back = angleOf(p.x - x, p.z - z);
    const [px, pz] = [x + Math.sin(back) * 0.35, z + Math.cos(back) * 0.35];
    if (phase === 'needs') {
      fx.motes(x, 0.5, z, 10, 0.4, 0.8, any(GEMS), 0.9, 0.04);
      return;
    }
    if (phase === 'clinks') {
      fx.sparks(px, 0.7, pz, back, 0.9, 14, 5, STEEL);
      return;
    }
    const last = phase === 'breaks';
    fx.sparks(px, 0.6, pz, back, 0.9, 22, 6, STEEL);
    fx.dust(px, 0.4, pz, last ? 16 : 9, 0.35, 1.3, 0.4, DUST, 0.5, 1);
    fx.chunks(fx.debris, px, 0.5, pz, back, last ? 12 : 7, 3, 0.7);
    for (const g of GEMS) fx.sparks(px, 0.6, pz, back, 1.2, last ? 12 : 7, 4, g);
    fx.motes(px, 0.4, pz, last ? 34 : 14, 0.35, 1.8, any(GEMS), 1.3, 0.05);
    fx.lights.flash(px, 1, pz, last ? 0xffd0f0 : 0xffc890, last ? 24 : 12, last ? 0.6 : 0.25);
    fx.camera.shake(last ? 0.3 : 0.16);
  }

  /** Hammer on hot steel. */
  anvil(x: number, y: number, z: number): void {
    const { fx } = this;
    for (const a of [0.9, -0.9, 0.2]) fx.sparks(x, y, z, a, 0.8, 9, 5.5, SPARK);
    fx.flare(x, y, z, 0.42, [3.4, 1.7, 0.5], 0.1, 0.8);
    fx.lights.flash(x, 1.5, z, 0xff9a48, 8, 0.2);
  }

  /** What glimmers all the time. */
  update(world: World, dt: number): void {
    const { realm, player: p } = world;
    if (!realm) return;
    this.timer += dt;
    if (this.timer < 0.05) return;
    this.timer = 0;
    const { fx } = this;
    const near = (x: number, z: number): boolean => Math.abs(x - p.x) < FAR && Math.abs(z - p.z) < FAR * 0.7;
    for (const q of realm.errands.list) {
      const { soul } = q;
      if (soul && soul.seen > 0.3 && !q.tale.alive && near(soul.x, soul.z)) {
        const thief = q instanceof ThiefQuest;
        const home = q.home >= 0;
        if (Math.random() < (home ? 1 : 0.16))
          fx.motes(
            soul.x,
            r(0.1, 1.2),
            soul.z,
            home ? 3 : 1,
            0.35,
            home ? 2.4 : 0.6,
            thief || home ? GOLD : PALE,
            1.4,
            0.035,
          );
      }
      if (q instanceof LampsQuest)
        q.spot.points.forEach(([x, z], i) => {
          const left = q.lit ? 9 : q.burns[i];
          if (left <= 0 || !near(x, z) || (left < 2.5 && Math.random() < 0.45)) return;
          fx.flame(x + 0.02, WICK.y - 0.06, z + WICK.z, 0.15, [3.4, 1.5, 0.35], 0.55);
          fx.flare(x + 0.02, WICK.y, z + WICK.z, 0.17, [2.6, 1.3, 0.4], 0.09, 0.5);
        });
      else if (q instanceof HoldQuest && q.running && near(q.spot.x, q.spot.z)) {
        const a = r(0, Math.PI * 2);
        const { x, z } = q.spot;
        fx.motes(
          x + Math.sin(a) * HOLD.radius,
          0.05,
          z + Math.cos(a) * HOLD.radius,
          1,
          0.1,
          1.5,
          PALE,
          1.1,
          0.04,
        );
        if (Math.random() < 0.2 + q.meter * 0.8) fx.motes(x, 0.6, z, 1, 0.4, 1.8, PALE, 1.4, 0.05);
      } else if (q instanceof SearchQuest && q.record.phase !== 'done')
        q.spot.points.forEach(([x, z], i) => {
          if (!q.has(i) && near(x, z) && Math.random() < 0.07)
            fx.motes(x, 0.3, z, 1, 0.3, 0.7, PALE, 1.5, 0.04);
        });
      else if (q instanceof PickaxeQuest && q.lies && near(q.lies.x, q.lies.z) && Math.random() < 0.3)
        fx.motes(q.lies.x, 0.3, q.lies.z, 1, 0.4, 1, GOLD, 1.5, 0.04);
    }
    const { forge } = realm;
    if (forge && near(forge.x, forge.z)) {
      const [x, z] = [forge.x - 0.1, forge.z - 2.1];
      fx.flame(x + r(-0.45, 0.45), r(0.92, 1), z + r(-0.18, 0.24), r(0.2, 0.36), [3.2, 1.1, 0.16], 1.7);
      if (Math.random() < 0.25) fx.motes(x, 1.1, z, 1, 0.4, 2.6, SPARK, 1.3, 0.03);
    }
    for (const { spot, left } of realm.veins.list)
      if (left > 0 && near(spot.x, spot.z) && Math.random() < 0.05) {
        const a = (spot.turn * Math.PI) / 180;
        const side = r(-0.5, 0.5);
        const [s, c] = [Math.sin(a), Math.cos(a)];
        fx.flare(
          spot.x + s * 0.2 + c * side,
          r(0.3, 0.9),
          spot.z + c * 0.2 - s * side,
          0.09,
          any(GEMS),
          0.35,
          0.9,
        );
      }
  }
}
