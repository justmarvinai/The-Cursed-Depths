/** Who kills the hero on the way through a layer: node tests/tools/deaths.ts lancer 2 0.6 */
import { arrival } from './heroes.ts';
import { FROST_ROUTE, Traveller } from './journey.ts';
import { Style } from './styles.ts';

const [, , name = 'lancer', seed = '2', skill = '0.6'] = process.argv;
const world = arrival(name as never, Number(seed), 2);
const style = new Style(name as never);
const t = new Traveller(world, Number(skill), Number(seed), style);
const by = new Map<string, number>();
let was = 100;
let near = '';
t.onStep = (w) => {
  const p = w.player;
  const n = w.enemies
    .filter((e) => e.engaged && Math.hypot(e.x - p.x, e.z - p.z) < 9)
    .map((e) => e.def.kind + (e.elite ? '*' : ''))
    .sort()
    .join('+');
  if (p.health > 0 && n) near = n;
  if (p.health <= 0 && was > 0) {
    by.set(near, (by.get(near) ?? 0) + 1);
  }
  was = p.health;
};
for (const g of FROST_ROUTE) {
  try {
    const l = t.visit(g, 500);
    const p = world.player;
    if (l.deaths || g.startsWith('camp'))
      console.log(
        g,
        'deaths',
        l.deaths,
        't',
        Math.round(l.time),
        'lv',
        p.growth.charLevel,
        'hp',
        Math.round(p.maxHealth),
        'arm',
        Math.round(p.stats.armour),
        'weapon',
        p.gear.worn.weapon?.base,
        p.gear.worn.weapon?.level,
      );
  } catch (e) {
    console.log(String(e));
    break;
  }
  if (g.startsWith('camp')) t.spend();
  if (world.player.gold > 150) style.shop(world);
  if (g === 'camp-warden') break;
}
console.log([...by].slice(0, 12).join('\n'));
