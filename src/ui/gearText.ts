import type { HeroClass } from '../content/classes.ts';
import { ARMOUR, type Made, type Piece } from '../content/gear.ts';
import { ELEMENTS } from '../content/hazards.ts';
import { HERO_TEXT } from '../content/text/hero.ts';
import { statsWith } from '../sim/items/actions.ts';
import type { World } from '../sim/world.ts';

/** 0.045 becomes "4.5%", 0.12 becomes "12%". */
export const percent = (v: number): string => {
  const n = Math.abs(v) * 100;
  return `${n < 9.95 && Math.abs(n - Math.round(n)) > 0.049 ? n.toFixed(1) : Math.round(n)}%`;
};

/** "Father's Longsword", "Glacier Breastplate". */
export function gearName(hero: HeroClass, piece: Piece, tier: number): string {
  const { weapons, made, armour } = HERO_TEXT;
  if (piece === 'weapon') return weapons[hero][tier - 1].name;
  return `${made[hero][tier - 1]} ${armour[hero][ARMOUR.indexOf(piece)]}`;
}

/** Everything that would be better with this piece in another state, in words. */
export function gainsOf(world: World, piece: Piece, then: Made): string[] {
  const { gear } = world.player.kit;
  const [a, b] = [statsWith(world, {}), statsWith(world, { gear: { ...gear, [piece]: then } })];
  const { gives, elements } = HERO_TEXT.gear;
  const out: string[] = [];
  const add = (
    now: number,
    next: number,
    write: (v: number) => string,
    words: (n: string) => string,
  ): void => {
    if (next - now > 1e-6 && write(next - now) !== '0') out.push(words(write(next - now)));
  };
  const whole = (v: number): string => String(Math.round(v));
  const fine = (v: number): string => String(Math.round(v * 10) / 10);
  add(a.hit, b.hit, fine, gives.hit);
  add(a.armour, b.armour, whole, gives.armour);
  add(a.maxHealth, b.maxHealth, whole, gives.health);
  add(a.critChance, b.critChance, percent, gives.critChance);
  add(a.attackSpeed, b.attackSpeed, percent, gives.attackSpeed);
  add(a.guard, b.guard, percent, gives.guard);
  add(a.moveSpeed, b.moveSpeed, percent, gives.moveSpeed);
  add(1 / a.dashCooldown, 1 / b.dashCooldown, (v) => percent(v * a.dashCooldown), gives.dashCooldown);
  for (const e of ELEMENTS) {
    add(a.elements[e], b.elements[e], percent, (n) => gives.element(n, elements[e]));
    add(a.resist[e], b.resist[e], percent, (n) => gives.resist(n, elements[e]));
  }
  return out;
}
