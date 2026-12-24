import { WORN_SLOTS } from '../../src/content/items/types.ts';
import { reductionOf, strengthOf } from '../../src/sim/items/stats.ts';
import { walk } from './heroes.ts';
import { type StyleName, TASTES } from './styles.ts';

/**
 * Automatic players walk through a layer and report how hard it is.
 * node tests/tools/balance.ts [skill] [seed] [style] [short|long] [layer] [last level]
 */
const skill = Number(process.argv[2] ?? 0.85);
const seed = Number(process.argv[3] ?? 1);
const name = process.argv[4] ?? 'sword';
if (!(name in TASTES)) throw new Error(`styles: ${Object.keys(TASTES).join(', ')}`);
const long = process.argv[5] === 'long';
const layer = Number(process.argv[6] ?? 1);
const to = Number(process.argv[7] ?? 10);

let hurt = 0;
let drunk = 0;
let low = 1;
let time = 0;
let deaths = 0;
let kills = 0;
let fallen = 0;
let gold = 0;
/** Clock and count of the hero go on from level to level. */
let since = 0;
let before = 0;
const found: Record<string, number> = {};
const world = walk({
  name: name as StyleName,
  seed,
  skill,
  layer,
  to,
  enter(w, t) {
    hurt = drunk = 0;
    low = 1;
    fallen = w.realm?.deaths ?? 0;
    since = w.time;
    before = w.kills;
    gold = 0;
    let had = w.player.gold;
    t.onStep = () => {
      low = Math.min(low, w.player.health / w.player.maxHealth);
      for (const e of w.peekEvents()) {
        if (e.type === 'playerHurt') hurt += e.amount;
        if (e.type === 'drink') drunk++;
        if (e.type === 'lootTaken') found[e.item.rarity] = (found[e.item.rarity] ?? 0) + 1;
      }
      if (w.player.gold > had) gold += w.player.gold - had;
      had = w.player.gold;
    };
  },
  after({ goal, deaths: d, time: seconds }) {
    if (long)
      console.log(`    ${goal.padEnd(32)} ${seconds.toFixed(0).padStart(4)} s ${d > 0 ? `${d} deaths` : ''}`);
  },
  leave(w) {
    const { player } = w;
    const s = player.stats;
    const now = (w.realm?.deaths ?? 0) - fallen;
    const lasted = w.time - since;
    const slain = w.kills - before;
    time += lasted;
    deaths += now;
    kills += slain;
    console.log(
      `${layer}.${String(w.realm?.level).padEnd(2)} ${(lasted / 60).toFixed(1).padStart(5)} min  ${now} deaths  hurt ${(hurt / s.maxHealth).toFixed(1).padStart(4)} lives  lowest ${(low * 100).toFixed(0).padStart(3)} %  drinks ${drunk}  kills ${String(slain).padStart(3)}  earned ${gold}, has ${player.gold}  level ${player.growth.charLevel}  ${s.weapon.id} ${s.hit.toFixed(0)}, ${strengthOf(s).toFixed(0)}/s  health ${s.maxHealth}  holds ${(reductionOf(s, w.depth) * 100).toFixed(0)} %`,
    );
  },
});
const { player } = world;
console.log(
  `${name} ${skill}/${seed}: ${(time / 60).toFixed(1)} min, ${deaths} deaths, ${kills} kills, level ${player.growth.charLevel}, found ${JSON.stringify(found)}`,
);
if (long)
  for (const slot of WORN_SLOTS) {
    const i = player.gear.worn[slot];
    if (i)
      console.log(
        `  ${slot}: ${i.rarity} ${i.unique ?? i.base} (${i.level}) ${i.affixes.map((a) => `${a.stat} ${a.value}`).join(', ')}`,
      );
  }
