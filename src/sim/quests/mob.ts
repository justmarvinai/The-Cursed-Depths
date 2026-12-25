import type { EnemyKind } from '../../content/enemies.ts';
import { ENEMIES } from '../../content/enemies.ts';
import type { Enemy } from '../entities/enemy.ts';
import { planEncounter } from '../run/encounter.ts';
import type { World } from '../world.ts';

/** Metres from the hero at which somebody without a home is forgotten. */
const FORGOTTEN = 34;

/** Enemies that come because of a tale, and leave with it. */
export class Mob {
  readonly alive = new Set<Enemy>();
  private readonly lost = new Set<Enemy>();
  private readonly waiting: { kind: EnemyKind; t: number }[] = [];
  /** They came for a second try: nothing more can be gained from them. */
  again = false;
  /** How many have fallen since the last call. */
  private fallen = 0;

  get size(): number {
    return this.alive.size + this.waiting.length;
  }

  /** Those who live around here, in a mixture that belongs together. */
  call(world: World, budget: number, gap = 0.35): void {
    const { realm, aiRng } = world;
    const groups = (realm?.data.packs ?? []).filter((p) => !p.champion && !p.guard);
    if (groups.length === 0) return;
    const { kinds } = aiRng.pick(groups);
    let t = 0;
    for (const g of planEncounter(aiRng, { budget, kinds, elite: false, crowd: 1.3 }))
      for (let i = 0; i < g.count; i++) {
        this.waiting.push({ kind: g.kind, t });
        t += gap;
      }
  }

  /** Steps out of the ground around a point, never on top of the hero. */
  step(world: World, dt: number, x: number, z: number, near = 4.5, far = 7.5): void {
    for (const e of this.alive) {
      if (e.state === 'dead') {
        this.alive.delete(e);
        this.fallen++;
      } else if (Math.hypot(e.x - world.player.x, e.z - world.player.z) > FORGOTTEN) {
        this.alive.delete(e);
        this.lost.add(e);
      }
    }
    if (this.lost.size > 0) {
      world.dismiss((e) => this.lost.has(e));
      this.lost.clear();
    }
    for (const w of this.waiting) w.t -= dt;
    const next = this.waiting[0];
    if (!next || next.t > 0) return;
    this.waiting.shift();
    const spot = this.place(world, next.kind, x, z, near, far);
    const e = world.spawn(next.kind, spot.x, spot.z, { floor: world.floor, rises: true, again: this.again });
    this.alive.add(e);
  }

  private place(
    world: World,
    kind: EnemyKind,
    x: number,
    z: number,
    near: number,
    far: number,
  ): { x: number; z: number } {
    const { aiRng, field, player: p } = world;
    const { radius } = ENEMIES[kind];
    for (let i = 0; i < 24; i++) {
      const a = aiRng.range(0, Math.PI * 2);
      const r = aiRng.range(near, far);
      const at = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r };
      if (field.distance(at.x, at.z) < radius + 0.2 || field.dry(at.x, at.z) < 0.4) continue;
      if (Math.hypot(at.x - p.x, at.z - p.z) < 3 || !field.lineClear(x, z, at.x, at.z, 0.3, true)) continue;
      return at;
    }
    const at = { x: x + near, z };
    field.resolve(at, radius, false, true);
    return at;
  }

  /** How many have fallen since somebody asked. */
  count(): number {
    const { fallen } = this;
    this.fallen = 0;
    return fallen;
  }

  /** Whoever is left leaves. */
  clear(world: World): void {
    for (const e of this.alive) {
      if (e.state !== 'dead') world.emit({ type: 'mobGone', x: e.x, z: e.z, size: e.radius });
    }
    world.dismiss((e) => this.alive.has(e) && e.state !== 'dead');
    this.alive.clear();
    this.waiting.length = 0;
    this.fallen = 0;
  }
}
