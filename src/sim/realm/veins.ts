import type { OreSpot } from '../../content/map.ts';
import { ORE } from '../../content/ores.ts';
import { angleDelta, angleOf } from '../../shared/math.ts';
import { Rng } from '../../shared/rng.ts';
import { addShards } from '../quests/rewards.ts';
import type { World } from '../world.ts';
import { hash } from './packs.ts';

export interface Vein {
  spot: OreSpot;
  /** Blows it still takes. */
  left: number;
  /** Seconds since the last blow. */
  since: number;
}

/** Gems in the rock. A blade only makes sparks, a pickaxe gets them out. */
export class Veins {
  readonly list: Vein[];

  constructor(spots: readonly OreSpot[], done: readonly string[]) {
    this.list = spots.map((spot) => ({ spot, left: done.includes(spot.id) ? 0 : ORE.blows, since: 99 }));
  }

  step(dt: number): void {
    for (const v of this.list) v.since += dt;
  }

  offer(offer: (id: string, x: number, z: number, reach: number) => void): void {
    for (const { spot, left } of this.list) if (left > 0) offer(spot.id, spot.x, spot.z, ORE.reach);
  }

  /** Somebody wants to dig here. */
  use(world: World, id: string): void {
    const vein = this.list.find((v) => v.spot.id === id);
    if (!vein || vein.left === 0) return;
    const { x, z } = vein.spot;
    const p = world.player;
    p.facing = p.pfacing = angleOf(x - p.x, z - p.z);
    if (!p.pick) {
      world.emit({ type: 'ore', phase: 'needs', ore: id, x, z, left: vein.left });
      return;
    }
    p.dig(id);
  }

  /** The pickaxe meets the rock. Returns whether there is something left to dig for. */
  hit(world: World, id: string): boolean {
    const vein = this.list.find((v) => v.spot.id === id);
    if (!vein || vein.left === 0) return false;
    const { x, z } = vein.spot;
    vein.left--;
    vein.since = 0;
    const phase = vein.left > 0 ? 'hit' : 'breaks';
    world.emit({ type: 'ore', phase, ore: id, x, z, left: vein.left });
    if (vein.left > 0) return true;
    // The same vein holds the same gems in the same game.
    const rng = new Rng(hash(`${world.realm?.seed}/${id}`), 21);
    addShards(world, rng.int(...ORE.shards), x, z);
    return false;
  }

  /** A blade against the gems: sparks, and nothing else. */
  strike(
    world: World,
    x: number,
    z: number,
    facing: number,
    reach: number,
    lo: number,
    hi: number,
    done: Set<number>,
  ): void {
    this.list.forEach(({ spot, left }, i) => {
      const key = -6000 - i;
      const d = Math.hypot(spot.x - x, spot.z - z);
      if (left === 0 || done.has(key) || d > reach + 0.7) return;
      const rel = angleDelta(facing, angleOf(spot.x - x, spot.z - z));
      if (rel < lo - 0.4 || rel > hi + 0.4) return;
      done.add(key);
      world.emit({ type: 'ore', phase: 'clinks', ore: spot.id, x: spot.x, z: spot.z, left });
    });
  }

  /** Ids of what was dug out here. */
  get done(): string[] {
    return this.list.filter((v) => v.left === 0).map((v) => v.spot.id);
  }
}
