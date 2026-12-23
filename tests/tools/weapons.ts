import { Bot } from '../../src/app/bot.ts';
import { baseOf } from '../../src/content/items/bases.ts';
import { RAIL_HUB } from '../../src/content/rooms.ts';
import { WEAPON_CLASSES } from '../../src/content/weapons.ts';
import { strengthOf } from '../../src/sim/items/stats.ts';
import { RoomField } from '../../src/sim/room/field.ts';
import { World } from '../../src/sim/world.ts';

/**
 * Compares the six weapon classes: the same hero, the same waves, only the weapon differs.
 * node tests/tools/weapons.ts [runs]
 */
const runs = Number(process.argv[2] ?? 6);
const field = new RoomField(RAIL_HUB);
for (const id of WEAPON_CLASSES) {
  let line = id.padEnd(11);
  for (const skill of [0.3, 0.7, 0.95]) {
    let waves = 0;
    let kills = 0;
    let time = 0;
    for (let seed = 1; seed <= runs; seed++) {
      const w = new World(seed, RAIL_HUB, field);
      w.player.gear.worn.weapon = { id: 99, base: baseOf(id).id, rarity: 'common', level: 1, affixes: [] };
      w.player.refresh();
      const bot = new Bot(skill, seed);
      bot.heavies = 0.15;
      while (w.player.state !== 'dead' && w.time < 900) {
        w.step(bot.play(w));
        w.drainEvents();
      }
      waves += w.waves.wave;
      kills += w.kills;
      time += w.time;
      if (skill === 0.3 && seed === 1)
        line += ` ${strengthOf(w.player.stats).toFixed(0).padStart(3)}/s on paper`;
    }
    line += `  | skill ${skill}: wave ${(waves / runs).toFixed(1).padStart(4)}, ${((kills / time) * 60).toFixed(0).padStart(2)} kills/min`;
  }
  console.log(line);
}
