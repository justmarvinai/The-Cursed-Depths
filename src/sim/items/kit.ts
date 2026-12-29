import { type Appearance, PLAIN_LOOK } from '../../content/appearance.ts';
import { CLASS, type HeroClass } from '../../content/classes.ts';
import { type CosmeticId, noWears, type Wears } from '../../content/cosmetics.ts';
import { ARMOUR, firstGear, type Gear } from '../../content/gear.ts';
import type { PowerId } from '../../content/powers.ts';

/** Who the hero is, and everything they own. */
export class Kit {
  hero: HeroClass = 'knight';
  look: Appearance = PLAIN_LOOK;
  readonly gear: Gear = firstGear();
  scraps = 0;
  cores = 0;
  /** The deepest stage for which the smith has a pattern. Everybody starts with what they wear. */
  pattern = 1;
  /** Things without any use. */
  readonly owned = new Set<CosmeticId>();
  readonly wears: Wears = noWears();
  /** Groups that were put to rest with the weapon in hand. */
  graves = 0;
  /** Counts up with every change, so the interface and the wardrobe know when to look again. */
  version = 0;

  /** The armour works together as well as its oldest piece. */
  get setTier(): number {
    return Math.min(...ARMOUR.map((p) => this.gear[p].tier));
  }
}

/** What the class, the weapon and the whole armour can do together. */
export function powersOf(hero: HeroClass, gear: Gear): Set<PowerId> {
  const { trait, weaponPowers, setPowers } = CLASS[hero];
  const powers = new Set<PowerId>([trait]);
  const weapon = weaponPowers[gear.weapon.tier - 2];
  const set = setPowers[Math.min(...ARMOUR.map((p) => gear[p].tier)) - 2];
  if (weapon) powers.add(weapon);
  if (set) powers.add(set);
  return powers;
}
