/** Who kills the hero on the way through a layer: node tests/tools/deaths.ts lancer 2 0.6 3 */
import { walk } from './heroes.ts';

const [, , name = 'lancer', seed = '2', skill = '0.6', layer = '2', to = '10'] = process.argv;
const by = new Map<string, number>();
walk({
  name: name as never,
  seed: Number(seed),
  skill: Number(skill),
  layer: Number(layer),
  to: Number(to),
  enter(world, t) {
    let was = 100;
    let near = '';
    t.onStep = ({ player: p, enemies }) => {
      const n = enemies
        .filter((e) => e.engaged && Math.hypot(e.x - p.x, e.z - p.z) < 9)
        .map((e) => e.def.kind + (e.elite ? '*' : ''))
        .sort()
        .join('+');
      if (p.health > 0 && n) near = n;
      if (p.health <= 0 && was > 0) {
        by.set(near, (by.get(near) ?? 0) + 1);
        console.log('  falls in', world.map.id, 'at', p.x.toFixed(0), p.z.toFixed(0), near);
      }
      was = p.health;
    };
  },
  leave({ map, player: p, time, realm }) {
    const { base, level } = p.gear.worn.weapon ?? {};
    console.log(
      `${map.id}: ${(time / 60).toFixed(1)} min, ${realm?.deaths} deaths so far, level ${p.growth.charLevel}, health ${Math.round(p.maxHealth)}, armour ${Math.round(p.stats.armour)}, ${base} ${level}`,
    );
  },
});
console.log([...by].slice(0, 12).join('\n'));
