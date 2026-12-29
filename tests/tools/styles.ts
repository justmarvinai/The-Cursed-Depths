import type { HeroClass } from '../../src/content/classes.ts';
import { PIECES, type Piece, rankCost } from '../../src/content/gear.ts';
import type { Attribute } from '../../src/content/progress.ts';
import { become, canWork, forge, forgePrice, raise, statsWith, workOn } from '../../src/sim/items/actions.ts';
import { type Stats, strengthOf, toughnessOf } from '../../src/sim/items/stats.ts';
import type { World } from '../../src/sim/world.ts';

interface Taste {
  /** Points go to these in turn. */
  attributes: readonly Attribute[];
  /** 0 only wants to live, 1 only wants to hit. */
  bite: number;
  /** Share of heavy attacks. */
  heavies: number;
}

/** Every class has somebody who plays it. */
export const TASTES: Readonly<Record<HeroClass, Taste>> = {
  knight: { attributes: ['strength', 'vitality'], bite: 0.5, heavies: 0.15 },
  assassin: { attributes: ['dexterity', 'agility', 'vitality'], bite: 0.5, heavies: 0.1 },
  barbarian: { attributes: ['strength', 'vitality'], bite: 0.55, heavies: 0.25 },
  viking: { attributes: ['strength', 'vitality', 'resistance'], bite: 0.5, heavies: 0.25 },
  lancer: { attributes: ['strength', 'agility', 'vitality'], bite: 0.5, heavies: 0.2 },
  templar: { attributes: ['vitality', 'resistance', 'strength'], bite: 0.4, heavies: 0.35 },
};
export type StyleName = HeroClass;
export const STYLES = Object.keys(TASTES) as StyleName[];

/** One core is worth about so many scraps to somebody who has to choose. */
const CORE = 7;

/** Decides for an automatic player what somebody who likes this class would do with points, scraps and gems. */
export class Style {
  readonly name: StyleName;
  private readonly taste: Taste;
  private seen = -1;

  constructor(name: StyleName) {
    this.name = name;
    this.taste = TASTES[name];
  }

  get heavies(): number {
    return this.taste.heavies;
  }

  private value(world: World, s: Stats): number {
    const { bite } = this.taste;
    return strengthOf(s) ** bite * toughnessOf(s, world.depth) ** (1 - bite);
  }

  /** How much better the hero gets with one piece in another state, for each part that it costs. */
  private gain(world: World, piece: Piece, tier: number, rank: number, cost: number): number {
    const { gear } = world.player.kit;
    const then = statsWith(world, { gear: { ...gear, [piece]: { tier, rank } } });
    return Math.log(this.value(world, then) / this.value(world, world.player.stats)) / cost;
  }

  look(world: World): void {
    const { kit, growth } = world.player;
    if (kit.hero !== this.name) become(world, this.name, kit.look);
    if (kit.version === this.seen || world.player.state === 'dead') return;
    while (growth.points > 0) {
      const { attributes } = this.taste;
      raise(world, attributes[growth.charLevel % attributes.length] ?? attributes[0]);
    }
    this.seen = kit.version;
  }

  /** At a fire: new gear first, if there is a forge that they know, then every scrap goes into what helps most. */
  work(world: World): void {
    const { player: p } = world;
    const best = (offers: readonly { piece: Piece; gain: number }[]): Piece | undefined =>
      [...offers].sort((a, b) => b.gain - a.gain)[0]?.piece;
    for (let i = 0; i < 40 && world.layer > 1; i++) {
      const piece = best(
        PIECES.flatMap((piece) => {
          const price = forgePrice(world, piece);
          return price !== null && price <= p.shards
            ? { piece, gain: this.gain(world, piece, p.kit.gear[piece].tier + 1, 0, price) }
            : [];
        }),
      );
      if (!piece || !forge(world, piece)) break;
    }
    for (let i = 0; i < 40; i++) {
      const piece = best(
        PIECES.flatMap((piece) => {
          const made = p.kit.gear[piece];
          const cost = rankCost(piece, made);
          return cost && canWork(world, piece).enough
            ? {
                piece,
                gain: this.gain(world, piece, made.tier, made.rank + 1, cost.scraps + cost.cores * CORE),
              }
            : [];
        }),
      );
      if (!piece || !workOn(world, piece)) break;
    }
  }

  /** Buys what helps: potions for the next fights, then cores and scraps. */
  shop(world: World): void {
    const { trader } = world.realm ?? {};
    if (!trader) return;
    for (const ware of ['potions', 'cores', 'scraps'] as const) while (trader.buy(world, ware));
  }
}
