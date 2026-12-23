import { WORN_SLOTS } from '../../src/content/items/types.ts';
import { UPGRADES } from '../../src/content/realm.ts';
import { reductionOf, strengthOf } from '../../src/sim/items/stats.ts';
import { openOldMine } from '../../src/sim/realm/oldMine.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { World } from '../../src/sim/world.ts';
import { ROUTE, Traveller } from './journey.ts';
import { Style, type StyleName, TASTES } from './styles.ts';

/**
 * Automatic players walk through the mine and report how hard it is.
 * node tests/tools/balance.ts [skill] [seed] [style] [short]
 */
const skill = Number(process.argv[2] ?? 0.85);
const seed = Number(process.argv[3] ?? 1);
const wanted = process.argv[4] ?? 'sword';
if (!(wanted in TASTES)) throw new Error(`styles: ${Object.keys(TASTES).join(', ')}`);
const style = new Style(wanted as StyleName);
const short = process.argv[5] === 'short';
const { map, field } = openOldMine();
const world = new World(seed, map, field, newRun(seed, false, 'camp-adit', map.start[0], map.start[1]));
const t = new Traveller(world, skill, seed, style);
const { realm } = world;
if (!realm) throw new Error('no realm');
let hurt = 0;
let drunk = 0;
let low = 1;
const found: Record<string, number> = {};
t.onStep = (w) => {
  low = Math.min(low, w.player.health / w.player.maxHealth);
  for (const e of w.peekEvents()) {
    if (e.type === 'playerHurt') hurt += e.amount;
    if (e.type === 'drink') drunk++;
    if (e.type === 'lootTaken') found[e.item.rarity] = (found[e.item.rarity] ?? 0) + 1;
  }
};
let deepest = 1;
for (const goal of ROUTE) {
  hurt = drunk = 0;
  low = 1;
  const leg = t.visit(goal, 1500);
  deepest = Math.min(deepest, low);
  if (goal.startsWith('camp'))
    for (let more = true; more; ) {
      more = false;
      for (const u of Object.keys(UPGRADES) as (keyof typeof UPGRADES)[])
        if (realm.buy(world, u)) more = true;
    }
  // The trader is somewhere near. Rich travellers look for him.
  const bought = world.player.gold > 150 ? style.shop(world) : [];
  if (short) continue;
  const s = world.player.stats;
  console.log(
    `${goal.padEnd(22)} ${leg.deaths} deaths  ${leg.time.toFixed(0).padStart(4)} s  hurt ${hurt.toFixed(0).padStart(3)}  lowest ${(low * 100).toFixed(0).padStart(3)} %  drinks ${drunk}  gold ${leg.gold}  level ${world.player.growth.charLevel}  ${s.weapon.id} ${s.hit.toFixed(0)}, ${strengthOf(s).toFixed(0)}/s  health ${s.maxHealth}  holds ${(reductionOf(s, world.floor) * 100).toFixed(0)} %${bought.length > 0 ? `  bought ${bought.join(', ')}` : ''}`,
  );
}
const { player } = world;
console.log(
  `${wanted} ${skill}/${seed}: ${(world.time / 60).toFixed(1)} min, ${realm.deaths} deaths, lowest ${(deepest * 100).toFixed(0)} %, ${world.kills} kills, level ${player.growth.charLevel}, found ${JSON.stringify(found)}`,
);
if (!short)
  for (const slot of WORN_SLOTS) {
    const i = player.gear.worn[slot];
    if (i)
      console.log(
        `  ${slot}: ${i.rarity} ${i.unique ?? i.base} (${i.level}) ${i.affixes.map((a) => `${a.stat} ${a.value}`).join(', ')}`,
      );
  }
