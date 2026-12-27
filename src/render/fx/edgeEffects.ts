import type { SimEvent } from '../../sim/core/events.ts';
import type { World } from '../../sim/world.ts';
import { BODY } from '../characters/enemyActors.ts';
import type { Emitter, Rgb } from './emitter.ts';
import { MARK } from './groundMarks.ts';

const PALE: Rgb = [0.9, 1.7, 2.6];
const BLOOD: Rgb = [2, 0.14, 0.1];
const NUMB: Rgb = [2, 1.75, 0.8];
const WHITE: Rgb = [2.4, 2.5, 2.8];
const BONE: Rgb = [1.7, 1.5, 1.2];
/** Seconds. */
const BEAT = 1 / 30;
const near = (d: number): number => (Math.random() * 2 - 1) * d;

/** What a class of weapon leaves on an enemy. Pale and small, so that no danger is hidden behind it. */
export class EdgeEffects {
  private readonly fx: Emitter;
  private beat = 0;

  constructor(fx: Emitter) {
    this.fx = fx;
  }

  handle(e: Extract<SimEvent, { type: 'edge' }>, world: World): void {
    const { fx } = this;
    const { marks, lights } = fx;
    const body = world.enemies.find((o) => o.id === e.enemy);
    const { middle, size } = BODY[body?.def.kind ?? 'miner'];
    const p = world.player;
    switch (e.edge) {
      case 'slow':
        if (!e.first) return;
        marks.add(MARK.ring, e.x, e.z, 0.95 * size, 0.4, 0x9fd0ff, { power: 0.9 });
        fx.motes(e.x, 0.15, e.z, 7, 0.45 * size, 0.1, PALE, 0.7, 0.045);
        break;
      case 'bleed':
        fx.sparks(e.x, middle, e.z, near(3), 3, e.first ? 7 : 3, e.first ? 3.4 : 1.5, BLOOD);
        break;
      case 'fell':
        fx.flare(e.x, middle, e.z, 1.1 * size, [2.6, 2.2, 1.9], 0.14, 0.9);
        fx.sparks(e.x, middle, e.z, 0, 3.15, 26, 9, WHITE);
        marks.add(MARK.ring, e.x, e.z, 2 * size, 0.4, 0xe8eeff, { power: 1.3 });
        lights.flash(e.x, middle + 0.6, e.z, 0xdfe8ff, 18, 0.24);
        fx.camera.shake(0.24);
        break;
      case 'leech': {
        // It flies back to whoever has drawn it.
        const back = Math.atan2(p.x - e.x, p.z - e.z);
        fx.sparks(e.x, middle, e.z, back, 0.22, e.first ? 9 : 4, 6.5, BLOOD);
        if (e.first) fx.motes(p.x, 1, p.z, 5, 0.3, 0.7, BLOOD, 0.6, 0.05);
        break;
      }
      case 'sunder':
        if (!e.first) return;
        marks.add(MARK.crack, e.x, e.z, 0.9 * size, 4, 0x0c090b);
        fx.chunks(fx.debris, e.x, middle, e.z, near(3), 5, 3.4, 0.4);
        fx.sparks(e.x, middle, e.z, near(3), 3, 8, 5, BONE);
        break;
      case 'weaken':
        if (!e.first) return;
        fx.motes(e.x, middle * 1.8, e.z, 8, 0.3 * size, 0.2, NUMB, 0.8, 0.05);
        break;
      case 'point':
        fx.flare(e.x, middle, e.z, 0.55, WHITE, 0.09, 0.9);
        fx.sparks(e.x, middle, e.z, Math.atan2(e.x - p.x, e.z - p.z), 0.25, 9, 12, WHITE);
        break;
    }
  }

  /** What can be seen as long as it lasts. */
  update(world: World, dt: number): void {
    this.beat += dt;
    if (this.beat < BEAT) return;
    this.beat = 0;
    const { fx } = this;
    for (const e of world.enemies) {
      if (e.state === 'dead') continue;
      const m = e.marks;
      const { middle } = BODY[e.def.kind];
      const w = e.radius * 0.9;
      if (m.slow > 0 && Math.random() < 0.3) fx.motes(e.x, 0.12, e.z, 1, w, 0.04, PALE, 0.6, 0.045);
      if (m.sundered > 0 && Math.random() < 0.08)
        fx.sparks(e.x + near(w), middle, e.z + near(w), near(3), 3, 1, 1.6, BONE);
      if (m.weak > 0 && Math.random() < 0.2)
        fx.motes(e.x, middle * 1.8, e.z, 1, w * 0.7, 0.12, NUMB, 0.7, 0.045);
    }
  }
}
