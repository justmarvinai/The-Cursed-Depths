import { ARMOUR, expectedGear, PIECES, TIERS } from '../content/gear.ts';
import { POTION } from '../content/hazards.ts';
import { expectedLevel, LEVEL, xpFor } from '../content/progress.ts';
import { gainXp } from '../sim/items/actions.ts';
import type { World } from '../sim/world.ts';

/**
 * For testing: gives the hero what somebody has who played all the way to this place. The class stays, so
 * everybody can try their own way of fighting. Better pieces are not taken away.
 */
export function readyFor(world: World, depth: number): void {
  const { player: p } = world;
  // Everything at once, or every level would come with a flash of light of its own.
  let missing = -p.growth.xp;
  const goal = Math.min(LEVEL.most, Math.round(expectedLevel(depth)));
  for (let l = p.growth.charLevel; l < goal; l++) missing += xpFor(l);
  if (missing > 0) gainXp(world, missing);
  const { tier, rank } = expectedGear(depth);
  for (const piece of PIECES) {
    const made = p.kit.gear[piece];
    if (made.tier > tier || (made.tier === tier && made.rank >= rank)) continue;
    made.tier = tier;
    made.rank = rank;
  }
  p.kit.pattern = Math.max(p.kit.pattern, Math.min(TIERS, Math.ceil(depth / 10)));
  p.kit.version++;
  p.refresh();
  p.heal(world, 9999);
  p.potions = POTION.most;
}

/** For testing: every piece at once. */
export function madeOf(world: World, tier: number, rank: number): void {
  const { kit } = world.player;
  for (const piece of ['weapon', ...ARMOUR] as const) kit.gear[piece] = { tier, rank };
  kit.version++;
  world.player.refresh();
}
