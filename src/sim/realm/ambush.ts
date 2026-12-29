import { dangerOf } from '../../content/balance.ts';
import type { AmbushSpot } from '../../content/map.ts';
import { XP } from '../../content/progress.ts';
import { AMBUSH, HORDE } from '../../content/realm.ts';
import { Rng } from '../../shared/rng.ts';
import { gainXp } from '../items/actions.ts';
import { type Comer, leftOver } from '../run/again.ts';
import { type Group, planEncounter } from '../run/encounter.ts';
import type { World } from '../world.ts';
import { hash } from './packs.ts';

export const barId = (ambush: string, i: number): string => `${ambush}/${i}`;

/** A fight that locks its exits: bars rise, a few waves come, bars fall. Won once, it never comes back. */
export class Ambush {
  readonly spot: AmbushSpot;
  readonly depth: number;
  phase: 'wait' | 'intro' | 'fight' | 'won' = 'wait';
  /** The wave that is running, and where the next try goes on. */
  private wave = 0;
  /** Who was left of that wave when the hero fell. */
  private left: readonly Group[] | null = null;
  private timer = 0;
  private readonly pending: Comer[] = [];
  private rng: Rng;

  constructor(spot: AmbushSpot, depth: number, seed: number, won: boolean) {
    this.spot = spot;
    this.depth = depth;
    this.rng = new Rng(hash(`${seed}/${spot.id}`), 12);
    if (won) this.phase = 'won';
  }

  get active(): boolean {
    return this.phase === 'intro' || this.phase === 'fight';
  }

  private lock(world: World, closed: boolean): void {
    this.spot.bars.forEach((_, i) => {
      world.field.setClosed(barId(this.spot.id, i), closed);
    });
  }

  step(world: World, dt: number): void {
    const { spot } = this;
    const p = world.player;
    if (this.phase === 'won') return;
    if (this.phase === 'wait') {
      if (p.state === 'dead' || Math.hypot(p.x - spot.x, p.z - spot.z) > spot.radius) return;
      this.phase = 'intro';
      this.timer = AMBUSH.intro;
      this.lock(world, true);
      world.emit({ type: 'ambush', ambush: spot.id, x: spot.x, z: spot.z, phase: 'start' });
      return;
    }
    this.timer -= dt;
    if (this.phase === 'intro') {
      if (this.timer > 0) return;
      this.phase = 'fight';
      this.plan(world);
      return;
    }
    let alive = 0;
    // A boss that sleeps in the next cave does not count.
    for (const e of world.enemies) if (!e.home && e.def.role !== 'boss' && e.state !== 'dead') alive++;
    if (this.pending.length > 0) {
      if (this.timer > 0 || alive >= AMBUSH.most) return;
      const next = this.pending.shift();
      if (next)
        world.spawn(next.kind, next.x, next.z, {
          floor: this.depth,
          ...(next.elite ? { elite: next.elite } : {}),
        });
      this.timer = AMBUSH.gap;
      return;
    }
    if (alive > 0 || p.state === 'dead') return;
    this.wave++;
    if (this.wave < spot.waves.length) {
      this.phase = 'intro';
      this.timer = AMBUSH.between;
      return;
    }
    this.phase = 'won';
    this.lock(world, false);
    world.emit({ type: 'ambush', ambush: spot.id, x: spot.x, z: spot.z, phase: 'won' });
    gainXp(world, spot.heart ? XP.seal : XP.seal / 2);
  }

  /** The player fell. The next try goes on with whoever was left. */
  reset(world: World): void {
    if (!this.active) return;
    // In the pause between two waves nobody is left, and the next one comes whole.
    this.left = this.phase === 'fight' ? leftOver(world, this.pending) : this.left;
    this.phase = 'wait';
    this.pending.length = 0;
    this.lock(world, false);
    world.emit({ type: 'ambush', ambush: this.spot.id, x: this.spot.x, z: this.spot.z, phase: 'reset' });
  }

  private plan(world: World): void {
    const { spot } = this;
    const last = this.wave === spot.waves.length - 1;
    const crowd = HORDE.waves(dangerOf(world.layer, this.depth));
    const groups: readonly Group[] = this.left?.length
      ? this.left
      : planEncounter(this.rng, {
          budget: spot.waves[this.wave] * crowd,
          crowd,
          kinds: spot.kinds,
          elite: (spot.elite ?? false) && last,
        });
    this.left = null;
    const p = world.player;
    const spots = [...spot.spawns].sort(
      (a, b) => Math.hypot(b[0] - p.x, b[1] - p.z) - Math.hypot(a[0] - p.x, a[1] - p.z),
    );
    groups.forEach((g, n) => {
      const [x, z] = spots[n % Math.max(1, spots.length - 1)];
      for (let i = 0; i < g.count; i++) {
        const a = (i / g.count) * 6.283 + n;
        const r = g.count > 1 || n >= spots.length - 1 ? 0.8 : 0;
        const at = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r };
        world.field.resolve(at, 0.6, false, true);
        this.pending.push({ kind: g.kind, x: at.x, z: at.z, ...(g.elite ? { elite: g.elite } : {}) });
      }
    });
    this.timer = 0;
  }
}
