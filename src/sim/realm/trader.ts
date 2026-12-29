import { COSMETIC, type CosmeticId, ON_SALE } from '../../content/cosmetics.ts';
import type { TraderSpot } from '../../content/map.ts';
import { TRADER } from '../../content/parts.ts';
import { Rng } from '../../shared/rng.ts';
import { addParts, addWear } from '../items/parts.ts';
import type { World } from '../world.ts';
import { hash } from './packs.ts';

export type Ware = 'potions' | 'scraps' | 'cores';
export interface TraderState {
  /** Counts how often he has moved on. */
  visit: number;
  met: boolean;
  stock: Record<Ware, number>;
  wears: CosmeticId[];
}

/** A hooded trader with a cart. After some rests he has other goods, and stands somewhere else if there is room. */
export class Trader {
  readonly spots: readonly TraderSpot[];
  spot: TraderSpot;
  visit = -1;
  /** Seen at the present place, so the map shows him. */
  met = false;
  stock: Record<Ware, number> = { potions: 0, scraps: 0, cores: 0 };
  /** Things without any use. */
  wears: CosmeticId[] = [];
  private readonly seed: number;

  constructor(spots: readonly TraderSpot[], seed: number) {
    this.spots = spots;
    this.seed = seed;
    this.spot = spots[0];
  }

  /**
   * The same game has the same visits, but never the same place twice in a row. The first two spots
   * lie near the entrance: the first visit is always there.
   */
  private place(visit: number): TraderSpot {
    const first = new Rng(this.seed, 31).int(0, Math.min(1, this.spots.length - 1));
    return this.spots[(first + visit * 2) % this.spots.length];
  }

  private settle(world: World): void {
    for (const s of this.spots) world.field.setClosed(s.id, s === this.spot);
  }

  /** Comes, or moves on after enough nights. */
  arrive(world: World, night: number): void {
    const visit = Math.floor(night / TRADER.stays);
    if (visit === this.visit) return;
    this.visit = visit;
    this.spot = this.place(visit);
    this.settle(world);
    this.met = false;
    this.stock = {
      potions: TRADER.potions.stock,
      scraps: TRADER.scraps.stock,
      cores: TRADER.cores.stock,
    };
    const rng = new Rng(hash(`${this.seed}/trader/${visit}`), 17);
    const { owned } = world.player.kit;
    const all = [...ON_SALE];
    rng.shuffle(all);
    this.wears = [...all.filter((id) => !owned.has(id)), ...all.filter((id) => owned.has(id))].slice(
      0,
      TRADER.wears,
    );
  }

  load(world: World, state: TraderState): void {
    this.visit = state.visit;
    this.spot = this.place(state.visit);
    this.settle(world);
    this.met = state.met;
    this.stock = { ...state.stock };
    this.wears = [...state.wears];
  }

  save(): TraderState {
    return { visit: this.visit, met: this.met, stock: { ...this.stock }, wears: [...this.wears] };
  }

  /** Parts cost more where more gold lies around. */
  static price(world: World, ware: Ware): number {
    const { price } = TRADER[ware];
    return ware === 'potions'
      ? price + Math.round((world.layer - 1) * 7.5)
      : Math.round(price * (1 + TRADER.dearer * (world.layer - 1)));
  }

  buy(world: World, ware: Ware): boolean {
    const p = world.player;
    const price = Trader.price(world, ware);
    if (this.stock[ware] <= 0 || p.gold < price) return false;
    if (ware === 'potions') {
      if (!p.addPotion()) return false;
    } else if (ware === 'scraps') addParts(world, 'scrap', TRADER.scraps.bundle, p.x, p.z);
    else addParts(world, 'core', 1, p.x, p.z);
    p.gold -= price;
    this.stock[ware]--;
    world.emit({
      type: 'bought',
      price,
      what: ware === 'potions' ? 'potion' : ware === 'scraps' ? 'scrap' : 'core',
    });
    return true;
  }

  buyWear(world: World, id: CosmeticId): boolean {
    const p = world.player;
    const { price } = COSMETIC[id];
    if (!this.wears.includes(id) || p.kit.owned.has(id) || p.gold < price) return false;
    p.gold -= price;
    world.emit({ type: 'bought', price, what: 'wear' });
    return addWear(world, id, p.x, p.z);
  }
}
