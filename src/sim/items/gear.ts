import { baseOf } from '../../content/items/bases.ts';
import { BAG } from '../../content/items/loot.ts';
import { type Item, slotOf, WORN_SLOTS, type WornSlot } from '../../content/items/types.ts';
import { nothingWorn, type Worn } from './stats.ts';

/** What the hero wears and carries. */
export class Gear {
  readonly worn: Worn = nothingWorn();
  readonly bag: Item[] = [];
  /** Counts up with every change, so the interface knows when to look again. */
  version = 0;

  get full(): boolean {
    return this.bag.length >= BAG;
  }

  add(item: Item): boolean {
    if (this.full) return false;
    this.bag.push(item);
    this.version++;
    return true;
  }

  find(id: number): Item | null {
    return this.bag.find((i) => i.id === id) ?? null;
  }

  take(id: number): Item | null {
    const at = this.bag.findIndex((i) => i.id === id);
    if (at < 0) return null;
    this.version++;
    return this.bag.splice(at, 1)[0];
  }

  /** Where a piece would go: a free place first, else the only or the first one. */
  placeFor(item: Item): WornSlot {
    const { slot } = baseOf(item.base);
    if (slot !== 'accessory') return slot;
    // Two of the same unique would be pointless, so it replaces its twin.
    if (item.unique) {
      const twin = (['accessory1', 'accessory2'] as const).find((s) => this.worn[s]?.unique === item.unique);
      if (twin) return twin;
    }
    return this.worn.accessory1 && !this.worn.accessory2 ? 'accessory2' : 'accessory1';
  }

  /** Puts a piece from the bag on. What was worn there goes into the bag, to the same place. */
  wear(id: number, slot?: WornSlot): boolean {
    const at = this.bag.findIndex((i) => i.id === id);
    if (at < 0) return false;
    const item = this.bag[at];
    const where = slot ?? this.placeFor(item);
    if (slotOf(where) !== baseOf(item.base).slot) return false;
    const other = where === 'accessory1' ? 'accessory2' : where === 'accessory2' ? 'accessory1' : null;
    if (other && item.unique && this.worn[other]?.unique === item.unique) return false;
    const before = this.worn[where];
    if (before) this.bag[at] = before;
    else this.bag.splice(at, 1);
    delete item.fresh;
    this.worn[where] = item;
    this.version++;
    return true;
  }

  /** Back into the bag. Never the weapon: nobody goes down there without one. */
  takeOff(slot: WornSlot): boolean {
    const item = this.worn[slot];
    if (!item || slot === 'weapon' || this.full) return false;
    this.worn[slot] = null;
    this.bag.push(item);
    this.version++;
    return true;
  }

  /** Everything has been looked at. */
  seen(): void {
    for (const i of this.bag) delete i.fresh;
    this.version++;
  }

  /** Best pieces first, sorted by the place where they belong. */
  sort(): void {
    const rank = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
    const place = (i: Item): number => WORN_SLOTS.findIndex((s) => slotOf(s) === baseOf(i.base).slot);
    this.bag.sort(
      (a, b) =>
        place(a) - place(b) ||
        rank.indexOf(b.rarity) - rank.indexOf(a.rarity) ||
        b.level - a.level ||
        a.id - b.id,
    );
    this.version++;
  }

  /** The largest number in use. New pieces count on from here. */
  get highest(): number {
    let n = 0;
    for (const i of this.bag) n = Math.max(n, i.id);
    for (const s of WORN_SLOTS) n = Math.max(n, this.worn[s]?.id ?? 0);
    return n;
  }
}
