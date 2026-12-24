import { ODDS, RESALE, TRADER } from '../../content/items/loot.ts';
import type { Item } from '../../content/items/types.ts';
import type { TraderSpot } from '../../content/map.ts';
import { Rng } from '../../shared/rng.ts';
import { priceOf, rollItem } from '../items/roll.ts';
import type { World } from '../world.ts';
import { hash } from './packs.ts';

export interface Ware {
  item: Item;
  price: number;
  /** The one that everybody looks at. */
  special?: true;
}
export interface TraderState {
  /** Counts how often he has moved on. */
  visit: number;
  met: boolean;
  goods: Ware[];
  potions: number;
}

/** A hooded trader with a cart. After some rests he has other goods, and stands somewhere else if there is room. */
export class Trader {
  readonly spots: readonly TraderSpot[];
  spot: TraderSpot;
  visit = -1;
  /** Seen at the present place, so the map shows him. */
  met = false;
  goods: Ware[] = [];
  potions = 0;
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
    this.potions = TRADER.potions;
    const rng = new Rng(hash(`${this.seed}/trader/${visit}`), 17);
    const depth = Math.max(1, ...world.realmDepths());
    const level = (world.layer - 1) * 10 + depth;
    this.goods = [];
    const slots = ['weapon', 'accessory', undefined, undefined, undefined, undefined] as const;
    for (let i = 0; i < TRADER.goods; i++) {
      // The last ware is the special one that everybody looks at.
      const special = i === TRADER.goods - 1;
      const odds = ODDS.trader;
      const rarity = special
        ? rng.chance(odds.legendary / (odds.legendary + odds.epic))
          ? 'legendary'
          : 'epic'
        : undefined;
      const slot = slots[i];
      // Whoever has come a little further finds a weapon of the kind they carry. Nobody has to give up
      // a favourite because the depths never gave a newer one.
      const base = i === 0 && (visit > 0 || level > 2) ? world.player.gear.worn.weapon?.base : undefined;
      const item = rollItem(rng, world.loot.nextId++, level + (special ? 1 : 0), 'trader', {
        ...(slot && { slot }),
        ...(base && { base }),
        ...(rarity && { rarity }),
      });
      delete item.fresh;
      this.goods.push({ item, price: priceOf(item), ...(special && { special }) });
    }
  }

  load(world: World, state: TraderState): void {
    this.visit = state.visit;
    this.spot = this.place(state.visit);
    this.settle(world);
    this.met = state.met;
    this.goods = state.goods.map((g) => ({ ...g }));
    this.potions = state.potions;
  }

  save(): TraderState {
    return {
      visit: this.visit,
      met: this.met,
      goods: this.goods.map((g) => ({ ...g })),
      potions: this.potions,
    };
  }

  buy(world: World, id: number): boolean {
    const p = world.player;
    const at = this.goods.findIndex((g) => g.item.id === id);
    const ware = this.goods[at];
    if (!ware || p.gold < ware.price || !p.gear.add(ware.item)) return false;
    p.gold -= ware.price;
    this.goods.splice(at, 1);
    world.emit({ type: 'bought', price: ware.price, rarity: ware.item.rarity });
    return true;
  }

  buyPotion(world: World): boolean {
    const p = world.player;
    if (this.potions <= 0 || p.gold < TRADER.potion || !p.addPotion()) return false;
    p.gold -= TRADER.potion;
    this.potions--;
    world.emit({ type: 'bought', price: TRADER.potion, rarity: null });
    return true;
  }

  static worth(item: Item): number {
    return Math.max(1, Math.round(priceOf(item) * RESALE.trader));
  }

  /** Sold pieces stay on the cart for the same price, in case it was a mistake. */
  sell(world: World, id: number): boolean {
    const item = world.player.gear.take(id);
    if (!item) return false;
    const price = Trader.worth(item);
    world.player.gold += price;
    delete item.fresh;
    this.goods.push({ item, price });
    world.emit({ type: 'sold', price });
    return true;
  }
}
