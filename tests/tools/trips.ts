import { PIECES } from '../../src/content/gear.ts';
import { reductionOf, strengthOf } from '../../src/sim/items/stats.ts';
import { levelsOf } from '../../src/sim/realm/layers.ts';
import type { World } from '../../src/sim/world.ts';
import { heroAt } from './heroes.ts';
import { type StyleName, TASTES } from './styles.ts';

/**
 * One traveller walks through several layers in one go. Every hero is remembered for the other tools, so this is
 * the first thing to do after a change of the numbers. What is remembered already is not walked again.
 * node tests/tools/trips.ts <style> <seed> [first layer] [last layer]
 */
const [name = 'knight', seed = '1', first = '1', last = '5'] = process.argv.slice(2);
if (!(name in TASTES)) throw new Error(`styles: ${Object.keys(TASTES).join(', ')}`);

/** Stage and steps of the weapon, then the same for each piece of armour. */
const gearOf = (w: World): string =>
  PIECES.map((p) => `${w.player.kit.gear[p].tier}${'abcdef'[w.player.kit.gear[p].rank]}`).join('');

for (let layer = Number(first); layer <= Number(last); layer++) {
  let [deaths, time, lives] = [0, 0, 0];
  let charLevel = 0;
  for (let level = 1; level <= levelsOf(layer); level++) {
    const began = Date.now();
    let [fallen, since, slain, hurt] = [0, 0, 0, 0];
    heroAt(name as StyleName, Number(seed), layer, level, {
      enter(w) {
        [fallen, since, slain] = [w.realm?.deaths ?? 0, w.time, w.kills];
      },
      step(w) {
        for (const e of w.peekEvents())
          if (e.type === 'playerHurt' || e.type === 'scorch' || e.type === 'gnaw') hurt += e.amount;
      },
      leave(w) {
        const { stats, growth, gold } = w.player;
        const [fell, took] = [(w.realm?.deaths ?? 0) - fallen, w.time - since];
        deaths += fell;
        time += took;
        lives += hurt / stats.maxHealth;
        charLevel = growth.charLevel;
        console.log(
          `${layer}.${String(level).padEnd(2)} ${(took / 60).toFixed(1).padStart(5)} min ${String(fell).padStart(3)} deaths  hurt ${(hurt / stats.maxHealth).toFixed(1).padStart(4)} lives  kills ${String(w.kills - slain).padStart(4)}  level ${charLevel}  gold ${gold}  gems ${w.player.shards}  gear ${gearOf(w)}  ${stats.weapon.id} ${strengthOf(stats).toFixed(0)}/s  health ${stats.maxHealth}  holds ${(reductionOf(stats, w.depth) * 100).toFixed(0)} %  (${((Date.now() - began) / 1000).toFixed(0)} s)`,
        );
      },
    });
  }
  if (time > 0)
    console.log(
      `= layer ${layer} ${name} ${seed}: ${(time / 60).toFixed(0)} min, ${deaths} deaths, hurt ${lives.toFixed(0)} lives, level ${charLevel}`,
    );
}
