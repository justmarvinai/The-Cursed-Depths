import { RARITY_COLOR } from '../../content/items/look.ts';
import { RARITIES, type Rarity } from '../../content/items/types.ts';
import { dirX, dirZ } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import type { World } from '../../sim/world.ts';
import type { Beams } from './beams.ts';
import { DUST, type Emitter, type Rgb, r, STEEL } from './emitter.ts';
import { MARK } from './groundMarks.ts';

const GOLD: Rgb = [4.6, 3.1, 1.1];
const rgb = (hex: number, power: number): Rgb => [
  ((hex >> 16) / 255) ** 2 * power,
  (((hex >> 8) & 255) / 255) ** 2 * power,
  ((hex & 255) / 255) ** 2 * power,
];
const LIGHT = Object.fromEntries(RARITIES.map((q) => [q, rgb(RARITY_COLOR[q], 4)])) as Record<Rarity, Rgb>;
const RISE = 1.5;

/** Light for everything that makes the hero stronger, and for the blows that shake the ground. */
export class LootEffects {
  private readonly fx: Emitter;
  private readonly beams: Beams;
  private rise = 0;
  private beat = 0;

  constructor(fx: Emitter, beams: Beams) {
    this.fx = fx;
    this.beams = beams;
  }

  clear(): void {
    this.rise = 0;
  }

  handle(e: SimEvent, world: World): void {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    const { player: p } = world;
    switch (e.type) {
      case 'quake': {
        if (e.ice) return;
        marks.add(MARK.crack, e.x, e.z, e.radius * 0.62, 12, 0x0c090b);
        marks.add(MARK.ring, e.x, e.z, e.radius * 1.15, 0.42, 0xffe2b0, { power: e.heavy ? 1.9 : 1.2 });
        marks.add(MARK.burst, e.x, e.z, e.radius, 0.35, 0xc09a68, { power: e.heavy ? 1.2 : 0.7 });
        const parts = e.heavy ? 12 : 7;
        for (let i = 0; i < parts; i++) {
          const a = (i / parts) * Math.PI * 2;
          const [x, z] = [e.x + dirX(a) * e.radius * 0.5, e.z + dirZ(a) * e.radius * 0.5];
          fx.dust(x, 0.05, z, 3, 0.3, 2.6, 0.42, DUST, 0.5, 0.9);
          fx.chunks(fx.debris, x, 0.1, z, a, e.heavy ? 3 : 2, 3.2, 0.55);
        }
        fx.sparks(e.x, 0.2, e.z, 0, 3.1, e.heavy ? 34 : 16, 9, STEEL);
        lights.flash(e.x, 0.9, e.z, 0xffd8a0, e.heavy ? 34 : 18, 0.25);
        camera.shake(e.heavy ? 0.7 : 0.38);
        if (e.heavy) camera.hit(0.035);
        break;
      }
      case 'guardian':
        fx.flare(e.x, 1.2, e.z, 1.5, [2.4, 1.9, 0.9], 0.2, 0.7);
        marks.add(MARK.ring, e.x, e.z, 2.6, 0.55, 0xffdf90, { power: 1.8 });
        fx.sparks(e.x, 1.2, e.z, e.angle + Math.PI, 1.4, 36, 9, GOLD);
        lights.flash(e.x, 1.5, e.z, 0xffdf90, 34, 0.45);
        camera.shake(0.3);
        break;
      case 'slow':
        marks.add(MARK.ring, p.x, p.z, 9, 0.8, 0xffe890, { power: 1.4 });
        fx.motes(p.x, 0.6, p.z, 40, 2.4, 0.5, GOLD, 1.8, 0.04);
        break;
      case 'levelUp':
        this.rise = RISE;
        marks.add(MARK.ring, e.x, e.z, 3.6, 0.8, 0xffd070, { power: 1.8 });
        marks.add(MARK.burst, e.x, e.z, 2.6, 0.9, 0xffb040, { power: 1.2 });
        fx.motes(e.x, 0.1, e.z, 70, 0.8, 3.2, GOLD, 1.6, 0.055);
        lights.flash(e.x, 1.8, e.z, 0xffc860, 46, 1.1);
        camera.shake(0.18);
        break;
      case 'attribute':
      case 'equip':
        fx.motes(p.x, 0.5, p.z, 12, 0.4, 1.4, GOLD, 0.8, 0.035);
        break;
      case 'lootFell':
        this.fell(e.x, e.z, e.rarity);
        break;
      case 'lootTaken': {
        const { rarity } = e.item;
        fx.motes(e.x, 0.2, e.z, 10 + RARITIES.indexOf(rarity) * 7, 0.35, 2.2, LIGHT[rarity], 0.8, 0.045);
        marks.add(MARK.ring, e.x, e.z, 1.1, 0.35, RARITY_COLOR[rarity], { power: 1 });
        break;
      }
      default:
        break;
    }
  }

  private fell(x: number, z: number, rarity: Rarity): void {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    const color = RARITY_COLOR[rarity];
    const step = RARITIES.indexOf(rarity);
    fx.motes(x, 0.3, z, 6 + step * 10, 0.35, 1.6 + step * 0.4, LIGHT[rarity], 1.1, 0.045);
    if (step < 2) return;
    marks.add(MARK.ring, x, z, 1.4 + step * 0.5, 0.6, color, { power: 1.4 });
    lights.flash(x, 1.2, z, color, 10 + step * 7, 0.6 + step * 0.1);
    if (step < 4) return;
    marks.add(MARK.ring, x, z, 6, 1.1, color, { power: 1.5 });
    marks.add(MARK.burst, x, z, 3.4, 1.2, color, { power: 1.3 });
    fx.motes(x, 0.2, z, 60, 0.6, 4.5, LIGHT[rarity], 1.9, 0.06);
    camera.shake(0.25);
    camera.hit(0.05);
  }

  update(world: World, dt: number): void {
    this.beat += dt;
    const tick = this.beat > 0.09;
    if (tick) this.beat = 0;
    const { player: p } = world;
    if (this.rise > 0) {
      this.rise = Math.max(0, this.rise - dt);
      const t = this.rise / RISE;
      this.beams.add(p.x, p.z, 6.5 * Math.min(1, (1 - t) * 6), 0xffc860, 2.6 * t * t);
    }
    if (!tick) return;
    // Sparks climb along the beams of the best pieces.
    for (const { item, x, z, t } of world.loot.list) {
      const step = RARITIES.indexOf(item.rarity);
      if (step < 2 || t < 0.6 || Math.abs(x - p.x) > 20 || Math.abs(z - p.z) > 14) continue;
      if (Math.random() < 0.16 * step)
        this.fx.motes(x + r(-0.15, 0.15), 0.2, z, 1, 0.3, 1.3 + step * 0.35, LIGHT[item.rarity], 1.7, 0.035);
    }
  }
}
