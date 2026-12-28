import type { WonderSpot } from '../../content/map.ts';
import { GOLD } from '../../content/realm.ts';
import { BLESSING, BLESSINGS, GONG, SHRINE, WELL, type WishId } from '../../content/wonders.ts';
import { angleOf } from '../../shared/math.ts';
import { Rng } from '../../shared/rng.ts';
import { Mob } from '../quests/mob.ts';
import { addShards } from '../quests/rewards.ts';
import type { World } from '../world.ts';
import { hash } from './packs.ts';

export interface Wonder {
  readonly spot: WonderSpot;
  /** How often it was used, and how often it can be. A gong never gets tired. */
  used: number;
  readonly most: number;
  /** Seconds since the last time, and until a gong rings loud again. */
  since: number;
  rests: number;
}

const MOST: Readonly<Record<WonderSpot['kind'], number>> = {
  shrine: 1,
  well: WELL.wishes,
  gong: Number.POSITIVE_INFINITY,
};
const KEY = -9000;

/** What a wish costs in this layer. */
export const wishPrice = (layer: number): number => Math.round(WELL.price * GOLD.layer[layer - 1]);

/** Altars that bless, wells that take gold, and gongs. */
export class Wonders {
  readonly list: Wonder[];
  /** Whoever has climbed out of a well. */
  private readonly guests = new Mob();
  private door: WonderSpot | null = null;
  /** A coin that still falls. */
  private wish: { of: Wonder; t: number } | null = null;

  constructor(spots: readonly WonderSpot[], done: readonly string[]) {
    this.list = spots.map((spot) => ({
      ...{ spot, used: done.filter((d) => d.startsWith(`${spot.id}#`)).length },
      ...{ most: MOST[spot.kind], since: 99, rests: 0 },
    }));
  }

  /** Each use has a name of its own, so a list of names is enough for a saved game. */
  get done(): string[] {
    return this.list.flatMap(({ spot, used }) =>
      spot.kind === 'gong' ? [] : Array.from({ length: used }, (_, i) => `${spot.id}#${i}`),
    );
  }

  offer(offer: (use: 'shrine' | 'well', id: string, x: number, z: number, reach: number) => void): void {
    for (const { spot, used, most } of this.list)
      if (spot.kind !== 'gong' && used < most && this.wish?.of.spot !== spot)
        offer(spot.kind, spot.id, spot.x, spot.z, spot.kind === 'well' ? WELL.reach : SHRINE.reach);
  }

  use(world: World, id: string): void {
    const w = this.list.find((o) => o.spot.id === id);
    if (!w || w.used >= w.most) return;
    const { x, z, kind, gift } = w.spot;
    const p = world.player;
    p.facing = p.pfacing = angleOf(x - p.x, z - p.z);
    if (kind === 'shrine') {
      w.used++;
      w.since = 0;
      world.emit({ type: 'shrine', x, z, gift: gift ?? 'hearth' });
      p.blessing.take(world, gift ?? 'hearth');
    } else if (kind === 'well') {
      const price = wishPrice(world.layer);
      if (p.gold < price) {
        world.emit({ type: 'wish', phase: 'poor', x, z, wish: null, amount: price });
        return;
      }
      p.gold -= price;
      w.since = 0;
      this.wish = { of: w, t: WELL.falls };
      world.emit({ type: 'wish', phase: 'coin', x, z, wish: null, amount: price });
    }
  }

  strike(world: World, within: (x: number, z: number, room: number) => boolean, done: Set<number>): boolean {
    let felt = false;
    this.list.forEach((w, i) => {
      const { spot } = w;
      if (spot.kind !== 'gong' || done.has(KEY - i) || !within(spot.x, spot.z, GONG.solid + 0.25)) return;
      done.add(KEY - i);
      felt = true;
      this.ring(world, w);
    });
    return felt;
  }

  /** It is heard far away. From close by nobody can stand it, except bosses, and the hero who expected it. */
  private ring(world: World, w: Wonder): void {
    const { x, z } = w.spot;
    const loud = w.rests <= 0;
    world.emit({ type: 'gong', x, z, loud });
    w.since = 0;
    if (!loud) return;
    w.rests = GONG.rests;
    for (const pack of world.realm?.packs ?? [])
      if (Math.hypot(pack.spot.x - x, pack.spot.z - z) < GONG.wakes) pack.rouse(world);
    for (const e of world.enemies)
      if (e.def.role !== 'boss' && Math.hypot(e.x - x, e.z - z) < GONG.dazes)
        e.daze(world, GONG.seconds * (e.elite ? 0.5 : 1));
  }

  step(world: World, dt: number): void {
    for (const w of this.list) {
      w.since += dt;
      w.rests = Math.max(0, w.rests - dt);
    }
    const { wish, door } = this;
    if (wish) {
      wish.t -= dt;
      if (wish.t <= 0) {
        this.wish = null;
        this.answer(world, wish.of);
      }
    }
    if (door) {
      this.guests.step(world, dt, door.x, door.z, 1.7, 3.2);
      if (this.guests.size === 0) this.door = null;
    }
  }

  /** The same well answers in the same way in the same game. */
  private answer(world: World, w: Wonder): void {
    const { spot } = w;
    const { x, z } = spot;
    const { player: p, realm } = world;
    if (!realm) return;
    const rng = new Rng(hash(`${realm.seed}/${spot.id}/${w.used}`), 29);
    w.used++;
    const wish = rng.weighted(Object.entries(WELL.odds) as [WishId, number][]);
    const price = wishPrice(world.layer);
    let amount = 0;
    if (wish === 'gold') {
      amount = price * WELL.back;
      realm.shower(world, x, z, amount);
    } else if (wish === 'gems') {
      amount = rng.int(...WELL.shards);
      addShards(world, amount, x, z);
    } else if (wish === 'heals') {
      p.heal(world, p.maxHealth);
      world.dropPotion(x, z + 1.5);
    } else if (wish === 'blesses') p.blessing.take(world, rng.pick(BLESSINGS));
    else if (wish === 'guests') {
      this.door = spot;
      this.guests.call(world, WELL.budget(world.floor));
    }
    world.emit({ type: 'wish', phase: 'answers', x, z, wish, amount });
  }

  /** Some of the fallen carry a gem while the blessing of the vein lasts. */
  fallen(world: World, x: number, z: number): void {
    if (world.player.blessing.id === 'vein' && world.lootRng.chance(BLESSING.vein.shard))
      addShards(world, 1, x, z);
  }
}
