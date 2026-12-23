import type { PackSpot } from '../../content/map.ts';
import { PACK } from '../../content/realm.ts';
import { Rng } from '../../shared/rng.ts';
import type { Enemy, SpawnOptions } from '../entities/enemy.ts';
import { planEncounter } from '../run/encounter.ts';
import type { World } from '../world.ts';

/** The same number for the same text. */
export const hash = (text: string): number => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
};

interface Member extends Pick<SpawnOptions, 'elite'> {
  kind: Enemy['def']['kind'];
  alive: boolean;
  body: Enemy | null;
}

/**
 * A group that lives at one spot. Who belongs to it depends on the game and on how often the player has rested,
 * so the same corner is never quite the same twice.
 */
export class Pack {
  readonly spot: PackSpot;
  readonly depth: number;
  members: Member[] = [];
  awake = false;

  constructor(spot: PackSpot, depth: number, seed: number, night: number) {
    this.spot = spot;
    this.depth = depth;
    this.gather(seed, night);
  }

  /** New enemies move in. */
  gather(seed: number, night: number): void {
    const { budget, kinds, elite } = this.spot;
    const rng = new Rng(hash(`${seed}/${this.spot.id}/${night}`), 11);
    this.awake = false;
    this.members = planEncounter(rng, { budget, kinds, elite: elite ?? false }).flatMap((g) =>
      Array.from({ length: g.count }, () => ({
        kind: g.kind,
        alive: true,
        body: null,
        ...(g.elite ? { elite: g.elite } : {}),
      })),
    );
  }

  get survivors(): number[] {
    return this.members.flatMap((m, i) => (m.alive ? [i] : []));
  }

  restore(survivors: readonly number[]): void {
    this.members.forEach((m, i) => {
      m.alive = survivors.includes(i);
    });
  }

  step(world: World): void {
    const { x, z, radius, id } = this.spot;
    const p = world.player;
    const d = Math.hypot(p.x - x, p.z - z);
    if (!this.awake) {
      if (d > PACK.wake + radius) return;
      this.awake = true;
      for (const m of this.members) if (m.alive) this.appear(world, m);
      return;
    }
    let busy = false;
    for (const m of this.members) {
      if (!m.body) continue;
      if (m.body.state === 'dead') {
        m.alive = false;
        m.body = null;
      } else if (m.body.engaged) busy = true;
    }
    if (busy || d < PACK.sleep + radius) return;
    this.awake = false;
    for (const m of this.members) m.body = null;
    // Copies of a splitting elite are not members, but they belong here too.
    world.dismiss((e) => e.home?.pack === id);
  }

  private appear(world: World, m: Member): void {
    const { x, z, radius, id } = this.spot;
    const at = { x, z };
    const rng = world.encounterRng;
    for (let tries = 0; tries < 12; tries++) {
      const a = rng.range(0, 6.283);
      const r = Math.sqrt(rng.range(0.05, 1)) * radius;
      const [tx, tz] = [x + Math.sin(a) * r, z + Math.cos(a) * r];
      if (world.field.distance(tx, tz) < 0.8 || !world.field.lineClear(x, z, tx, tz, 0.3)) continue;
      at.x = tx;
      at.z = tz;
      break;
    }
    m.body = world.spawn(m.kind, at.x, at.z, {
      floor: this.depth,
      home: { pack: id, x, z, radius },
      ...(m.elite ? { elite: m.elite } : {}),
    });
  }
}
