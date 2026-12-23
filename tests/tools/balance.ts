import { UPGRADES } from '../../src/content/realm.ts';
import { openOldMine } from '../../src/sim/realm/oldMine.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { World } from '../../src/sim/world.ts';
import { ROUTE, Traveller } from './journey.ts';

/**
 * Automatic players walk through the mine and report how hard it is.
 * node tests/tools/balance.ts [skill] [seed]
 */
const skill = Number(process.argv[2] ?? 0.85);
const seed = Number(process.argv[3] ?? 1);
const { map, field } = openOldMine();
const world = new World(seed, map, field, newRun(seed, false, 'camp-adit', map.start[0], map.start[1]));
const t = new Traveller(world, skill, seed);
const { realm } = world;
if (!realm) throw new Error('no realm');
let hurt = 0;
let drunk = 0;
let low = 1;
t.onStep = (w) => {
  low = Math.min(low, w.player.health / w.player.maxHealth);
  for (const e of w.peekEvents()) {
    if (e.type === 'playerHurt') hurt += e.amount;
    if (e.type === 'drink') drunk++;
  }
};
for (const goal of ROUTE) {
  hurt = drunk = 0;
  low = 1;
  const leg = t.visit(goal, 1500);
  if (goal.startsWith('camp'))
    for (let more = true; more; ) {
      more = false;
      for (const u of Object.keys(UPGRADES) as (keyof typeof UPGRADES)[])
        if (realm.buy(world, u)) more = true;
    }
  console.log(
    `${goal.padEnd(22)} ${leg.deaths} deaths  ${leg.time.toFixed(0).padStart(4)} s  hurt ${hurt.toFixed(0).padStart(3)}  lowest ${(low * 100).toFixed(0).padStart(3)} %  drinks ${drunk}  gold ${leg.gold}  blade ${realm.upgrades.blade} armour ${realm.upgrades.armour}`,
  );
}
console.log(
  `skill ${skill}: ${(world.time / 60).toFixed(1)} minutes, ${realm.deaths} deaths, ${world.kills} kills`,
);
