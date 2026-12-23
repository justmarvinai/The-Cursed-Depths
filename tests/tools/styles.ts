import { baseOf } from '../../src/content/items/bases.ts';
import type { Family, Item } from '../../src/content/items/types.ts';
import type { Attribute } from '../../src/content/progress.ts';
import type { WeaponClass } from '../../src/content/weapons.ts';
import { breakDown, equip, raise, statsWith } from '../../src/sim/items/actions.ts';
import { type Stats, strengthOf, toughnessOf } from '../../src/sim/items/stats.ts';
import type { World } from '../../src/sim/world.ts';

interface Taste {
  weapon: WeaponClass;
  family: Family;
  /** Points go to these in turn. */
  attributes: readonly Attribute[];
  /** 0 only wants to live, 1 only wants to hit. */
  bite: number;
  /** Share of heavy attacks. */
  heavies: number;
}

export const TASTES = {
  sword: {
    weapon: 'longsword',
    family: 'chain',
    attributes: ['strength', 'vitality'],
    bite: 0.5,
    heavies: 0.12,
  },
  juggernaut: {
    weapon: 'hammer',
    family: 'plate',
    attributes: ['vitality', 'resistance', 'strength'],
    bite: 0.35,
    heavies: 0.35,
  },
  shadow: {
    weapon: 'daggers',
    family: 'leather',
    attributes: ['dexterity', 'agility', 'vitality'],
    bite: 0.65,
    heavies: 0.08,
  },
  smith: {
    weapon: 'twinhammers',
    family: 'plate',
    attributes: ['strength', 'vitality', 'resistance'],
    bite: 0.45,
    heavies: 0.25,
  },
  lancer: {
    weapon: 'spear',
    family: 'chain',
    attributes: ['strength', 'agility'],
    bite: 0.5,
    heavies: 0.2,
  },
  duelist: {
    weapon: 'shortsword',
    family: 'leather',
    attributes: ['strength', 'dexterity', 'vitality'],
    bite: 0.6,
    heavies: 0.2,
  },
  executioner: {
    weapon: 'greatsword',
    family: 'plate',
    attributes: ['strength', 'vitality'],
    bite: 0.55,
    heavies: 0.25,
  },
} satisfies Record<string, Taste>;
export type StyleName = keyof typeof TASTES;

/** Dresses an automatic player the way somebody with this taste would. */
export class Style {
  readonly name: StyleName;
  private readonly taste: Taste;
  private seen = -1;
  /** The class they are looking for. Any better weapon will do until they find it. */
  constructor(name: StyleName) {
    this.name = name;
    this.taste = TASTES[name];
  }

  get heavies(): number {
    return this.taste.heavies;
  }

  private value(world: World, s: Stats, item: Item | null): number {
    const { bite, weapon, family } = this.taste;
    const base = item && baseOf(item.base);
    const liked = base?.weapon === weapon ? 1.7 : base?.family === family ? 1.05 : 1;
    return strengthOf(s) ** bite * toughnessOf(s, world.depth) ** (1 - bite) * liked;
  }

  look(world: World): void {
    const { gear, growth } = world.player;
    if (gear.version === this.seen || world.player.state === 'dead') return;
    while (growth.points > 0) {
      const { attributes } = this.taste;
      raise(world, attributes[growth.charLevel % attributes.length] ?? attributes[0]);
    }
    for (const item of [...gear.bag]) {
      const slot = gear.placeFor(item);
      const now = this.value(world, world.player.stats, gear.worn[slot]);
      if (this.value(world, statsWith(world, slot, item), item) > now * 1.01) equip(world, item.id);
    }
    breakDown(
      world,
      gear.bag.map((i) => i.id),
    );
    this.seen = gear.version;
  }

  /** Buys the best thing on the cart that they can pay. */
  shop(world: World): string[] {
    const { trader } = world.realm ?? {};
    const out: string[] = [];
    if (!trader) return out;
    for (let again = true; again; ) {
      again = false;
      let best = 1.04;
      let pick = -1;
      for (const { item, price } of trader.goods) {
        if (price > world.player.gold) continue;
        const slot = world.player.gear.placeFor(item);
        const gain =
          this.value(world, statsWith(world, slot, item), item) /
          this.value(world, world.player.stats, world.player.gear.worn[slot]);
        if (gain > best) {
          best = gain;
          pick = item.id;
        }
      }
      const ware = trader.goods.find((g) => g.item.id === pick);
      if (ware && trader.buy(world, pick)) {
        out.push(`${ware.item.rarity} ${ware.item.unique ?? ware.item.base} for ${ware.price}`);
        this.look(world);
        again = true;
      }
    }
    return out;
  }
}
