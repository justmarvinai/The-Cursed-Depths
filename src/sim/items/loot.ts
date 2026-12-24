import { EQUIPMENT, LOOT, type LootSource } from '../../content/items/loot.ts';
import { type BaseId, type Item, RARITIES } from '../../content/items/types.ts';
import type { Rng } from '../../shared/rng.ts';
import type { World } from '../world.ts';
import { type RollOptions, rollItem } from './roll.ts';

/** A piece of equipment that lies on the ground. */
export interface Fallen {
  item: Item;
  x: number;
  z: number;
  /** Seconds since it fell. */
  t: number;
}

/** Found pieces: how they come into the world, and how the player picks them up. */
export class Loot {
  readonly list: Fallen[] = [];
  /** Pieces since the last one that was at least rare. */
  dry = 0;
  nextId = 1;
  /** Kinds of weapons the player has already found. The others are a little more likely. */
  readonly known = new Set<BaseId>();
  private complained = 0;

  /** Level of what is found here. */
  static levelAt(world: World, depth = world.floor): number {
    return (world.layer - 1) * 10 + depth;
  }

  roll(world: World, rng: Rng, source: LootSource, depth = world.floor, options: RollOptions = {}): Item {
    const item = rollItem(rng, this.nextId++, Loot.levelAt(world, depth), source, {
      dry: this.dry,
      known: this.known,
      hand: world.player.gear.worn.weapon?.base,
      ...options,
    });
    this.dry = RARITIES.indexOf(item.rarity) >= 2 ? 0 : this.dry + 1;
    this.known.add(item.base);
    return item;
  }

  /** Rolls whether something falls, and lets it fall. */
  from(
    world: World,
    rng: Rng,
    source: Exclude<LootSource, 'trader'>,
    x: number,
    z: number,
    depth: number,
    gift?: RollOptions,
  ): void {
    const { chance, count } = EQUIPMENT[source];
    if (!gift && !rng.chance(chance)) return;
    for (let i = 0; i < count; i++) {
      const item = this.roll(world, rng, source, depth, gift);
      const a = rng.range(0, Math.PI * 2);
      const far = count > 1 ? 1.1 : 0.7;
      this.drop(world, item, x + Math.sin(a + i * 2.4) * far, z + Math.cos(a + i * 2.4) * far);
    }
  }

  drop(world: World, item: Item, x: number, z: number): void {
    const at = { x, z };
    world.field.resolve(at, 0.45, false, true);
    this.list.push({ item, x: at.x, z: at.z, t: 0 });
    world.emit({ type: 'lootFell', loot: item.id, x: at.x, z: at.z, rarity: item.rarity });
    if (this.list.length <= LOOT.most) return;
    // Too much rubbish: the worst and oldest piece goes.
    let worst = 0;
    for (let i = 1; i < this.list.length; i++)
      if (RARITIES.indexOf(this.list[i].item.rarity) < RARITIES.indexOf(this.list[worst].item.rarity))
        worst = i;
    this.list.splice(worst, 1);
  }

  step(world: World, dt: number): void {
    const p = world.player;
    this.complained -= dt;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const it = this.list[i];
      it.t += dt;
      if (it.t < LOOT.rest || p.state === 'dead' || Math.hypot(p.x - it.x, p.z - it.z) > LOOT.reach) continue;
      if (!p.gear.add(it.item)) {
        if (this.complained <= 0) world.emit({ type: 'bagFull', x: it.x, z: it.z });
        this.complained = 3;
        continue;
      }
      this.list.splice(i, 1);
      world.emit({ type: 'lootTaken', loot: it.item.id, x: it.x, z: it.z, item: it.item });
    }
  }
}
