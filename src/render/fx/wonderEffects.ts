import { type BlessingId, GONG, type Voice } from '../../content/wonders.ts';
import { dirX, dirZ } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import type { World } from '../../sim/world.ts';
import { WATER } from '../scene/wonderView.ts';
import { type Emitter, PALE, type Rgb, r, STEEL } from './emitter.ts';
import { MARK } from './groundMarks.ts';

/** Light of a blessing: small sparks, and rings and lamps. */
const GIFTS: Readonly<Record<BlessingId, { mote: Rgb; hex: number }>> = {
  hammer: { mote: [4.4, 1.9, 0.5], hex: 0xffa050 },
  wind: { mote: [1.4, 2.8, 4.4], hex: 0x9fd8ff },
  stone: { mote: [2.2, 2.6, 3.2], hex: 0xcfe0f4 },
  vein: { mote: [3.8, 1, 2.2], hex: 0xff9bd0 },
  hearth: { mote: [4.6, 2.4, 1.2], hex: 0xffb080 },
};
const VOICES: Readonly<Record<Voice, { mote: Rgb; hex: number }>> = {
  curse: { mote: [2, 0.6, 4.4], hex: 0xa860ff },
  ice: { mote: [1, 2.4, 4], hex: 0x8fd4ff },
  ember: { mote: [4.6, 1.7, 0.3], hex: 0xff8a3a },
  shard: { mote: [1.5, 0.8, 4], hex: 0x8a70ff },
  bloom: { mote: [0.6, 3.4, 2.2], hex: 0x7affc8 },
};
const WATER_LIGHT: Rgb = [0.5, 2.6, 2.8];
const GOLD: Rgb = [4.6, 3.1, 1.1];
const FAR = 20;

/** Light, water and dust of everything that answers when somebody touches it. */
export class WonderEffects {
  private readonly fx: Emitter;
  private timer = 0;
  private turn = 0;

  constructor(fx: Emitter) {
    this.fx = fx;
  }

  handle(e: SimEvent, world: World): void {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    const { player: p } = world;
    switch (e.type) {
      case 'shrine': {
        const { mote, hex } = GIFTS[e.gift];
        fx.motes(e.x, 1.1, e.z, 60, 0.4, 3.2, mote, 1.6, 0.055);
        marks.add(MARK.ring, e.x, e.z, 3.6, 0.9, hex, { power: 1.3 });
        lights.flash(e.x, 1.9, e.z, hex, 34, 0.9);
        break;
      }
      case 'blessing': {
        const { mote, hex } = GIFTS[e.id];
        if (e.phase === 'begins') {
          fx.motes(p.x, 0.2, p.z, 46, 0.6, 2.6, mote, 1.4, 0.05);
          marks.add(MARK.ring, p.x, p.z, 2.4, 0.7, hex, { power: 1.4 });
          lights.flash(p.x, 1.5, p.z, hex, 24, 0.7);
        } else fx.motes(p.x, 0.9, p.z, 14, 0.4, 0.5, mote, 0.9, 0.035);
        break;
      }
      case 'warded': {
        const [x, z] = [p.x - dirX(e.angle) * 0.7, p.z - dirZ(e.angle) * 0.7];
        fx.flare(x, 1.2, z, 1.1, [1.5, 1.9, 2.6], 0.2, 0.7);
        fx.sparks(x, 1.2, z, e.angle + Math.PI, 1.3, 26, 7, STEEL);
        marks.add(MARK.ring, p.x, p.z, 2, 0.45, 0xcfe0f4, { power: 1.4 });
        lights.flash(x, 1.5, z, 0xcfe0f4, 24, 0.35);
        camera.shake(0.2);
        break;
      }
      case 'wish':
        this.wish(e);
        break;
      case 'gong':
        this.gong(e, world);
        break;
      case 'chime': {
        const { mote, hex } = VOICES[e.voice];
        const { loud } = e;
        fx.motes(e.x, 0.5, e.z, Math.round(4 + 14 * loud), 0.4, 1 + loud, mote, 1.1, 0.03 + loud * 0.02);
        marks.add(MARK.ring, e.x, e.z, 1.2 + loud * 1.6, 0.7, hex, { power: 0.25 + loud * 0.9 });
        if (loud > 0.3) lights.flash(e.x, 1.1, e.z, hex, 18 * loud, 0.55);
        break;
      }
      default:
        break;
    }
  }

  private wish({ phase, x, z, wish }: Extract<SimEvent, { type: 'wish' }>): void {
    const { fx } = this;
    if (phase === 'coin') {
      fx.sparks(x, 0.95, z, r(0, 6), 3.1, 7, 2, GOLD);
      return;
    }
    if (phase === 'poor') return;
    // Water splashes in any case.
    fx.sparks(x, WATER + 0.3, z, r(0, 6), 3.1, 22, 4, WATER_LIGHT);
    fx.motes(x, WATER, z, 16, 0.5, 1.4, WATER_LIGHT, 1, 0.045);
    if (wish === 'nothing') return;
    const bad = wish === 'guests';
    const tone: Rgb = bad ? [1.9, 0.5, 4.2] : wish === 'gold' ? GOLD : WATER_LIGHT;
    const hex = bad ? 0x8a50ff : wish === 'gold' ? 0xffd27a : 0x8ff0ff;
    fx.motes(x, 0.5, z, 60, 0.6, 4, tone, 1.5, 0.055);
    fx.marks.add(MARK.ring, x, z, 3.4, 0.9, hex, { power: 1.2 });
    fx.lights.flash(x, 1.4, z, hex, 32, 0.9);
    if (bad) fx.camera.shake(0.45);
  }

  private gong({ x, z, loud }: Extract<SimEvent, { type: 'gong' }>, world: World): void {
    const { fx } = this;
    fx.sparks(x, 1.15, z, r(0, 6), 1.4, loud ? 26 : 8, loud ? 7 : 4, GOLD);
    if (!loud) return;
    // One wave after the other, as far as it can be felt
    for (const [size, power] of [
      [GONG.dazes, 0.6],
      [GONG.dazes * 0.6, 0.25],
    ])
      fx.marks.add(MARK.ring, x, z, size, 0.75, 0xffd890, { power });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      fx.dust(x + Math.sin(a) * 1.5, 0.08, z + Math.cos(a) * 1.5, 2, 0.3, 2.4, 0.4);
    }
    for (const e of world.enemies)
      if (e.state === 'stagger' && Math.hypot(e.x - x, e.z - z) < GONG.dazes)
        fx.motes(e.x, 1.4, e.z, 7, 0.3, 0.5, GOLD, 1, 0.035);
    fx.lights.flash(x, 2.3, z + 1.4, 0xffd890, 20, 0.7);
    fx.camera.shake(0.5);
    fx.camera.hit(0.025);
  }

  /** What shines all the time: gifts that nobody has taken yet, and the blessing around the hero. */
  update(world: World, dt: number): void {
    const { realm, player: p } = world;
    if (!realm) return;
    this.timer += dt;
    if (this.timer < 0.05) return;
    this.timer = 0;
    this.turn += 0.34;
    const { fx } = this;
    for (const { spot, used, most, rests } of realm.wonders.list) {
      const { x, z, kind, gift } = spot;
      if (Math.abs(x - p.x) > FAR || Math.abs(z - p.z) > FAR * 0.7) continue;
      if (kind === 'shrine' && used < most && Math.random() < 0.35)
        fx.motes(x, 1.1, z, 1, 0.3, 1.1, GIFTS[gift ?? 'hearth'].mote, 1.2, 0.035);
      else if (kind === 'well' && used < most && Math.random() < 0.22)
        fx.motes(x, WATER, z, 1, 0.5, 0.9, WATER_LIGHT, 1.5, 0.03);
      else if (kind === 'gong' && rests <= 0 && Math.random() < 0.05)
        fx.flare(x + r(-0.4, 0.4), r(0.9, 1.5), z + 0.08, 0.1, [2.6, 1.8, 0.7], 0.25, 0.7);
    }
    const { id, share } = p.blessing;
    if (!id) return;
    // Two sparks circle around the hero. They sink as the time runs out.
    const { mote } = GIFTS[id];
    for (const side of [0, Math.PI]) {
      const a = this.turn + side;
      fx.motes(
        p.x + Math.sin(a) * 0.62,
        0.25 + share * 1.1,
        p.z + Math.cos(a) * 0.62,
        1,
        0.02,
        0.25,
        mote,
        0.55,
        0.045,
      );
    }
    if (id === 'hearth' && Math.random() < 0.3) fx.motes(p.x, 0.4, p.z, 1, 0.4, 1.4, PALE, 0.9, 0.03);
  }
}
