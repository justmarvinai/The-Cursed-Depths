/** What costs a traveller their health on the way through a layer: node tests/tools/hurts.ts lancer 2 0.6 3 */
import type { SimEvent } from '../../src/sim/core/events.ts';
import { arrival } from './heroes.ts';
import { ROUTES, Traveller } from './journey.ts';
import { Style } from './styles.ts';

const [, , name = 'lancer', seed = '2', skill = '0.6', layer = '2', limit = '500'] = process.argv;
const world = arrival(name as never, Number(seed), Number(layer));
const style = new Style(name as never);
const t = new Traveller(world, Number(skill), Number(seed), style);
/** Share of all health lost, how often, and the worst single time. */
const by = new Map<string, { sum: number; n: number; most: number }>();
const drain = world.drainEvents.bind(world);
let before = world.player.health;
world.drainEvents = (): SimEvent[] => {
  const events = drain();
  const p = world.player;
  const hurt = events.some((e) => e.type === 'playerHurt');
  const lost = (before - p.health) / p.maxHealth;
  if (lost > 0) {
    const close = world.enemies
      .filter(
        (e) =>
          e.attack && (e.state === 'attack' || e.state === 'recover') && Math.hypot(e.x - p.x, e.z - p.z) < 6,
      )
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    const what = !hurt
      ? `scorched: ${events.find((e) => e.type === 'scorch')?.from ?? 'other'}`
      : close
        ? `${close.def.kind}${close.elite ? '*' : ''} ${close.attack?.id}`
        : `far or trap (${events.find((e) => ['explode', 'quake', 'lumpLands', 'geyser', 'jet', 'fire', 'magma'].includes(e.type))?.type ?? '?'})`;
    const s = by.get(what) ?? { sum: 0, n: 0, most: 0 };
    s.sum += lost;
    s.n++;
    s.most = Math.max(s.most, lost);
    by.set(what, s);
  }
  before = p.health;
  return events;
};
let deaths = 0;
const route = ROUTES[Number(layer) - 1];
const last = route[route.findIndex((g) => g.startsWith('boss')) - 1];
for (const g of route) {
  try {
    const leg = t.visit(g, Number(limit));
    deaths += leg.deaths;
    if (leg.deaths > 1) console.log(g, 'deaths', leg.deaths);
  } catch (e) {
    console.log(String(e));
    break;
  }
  if (g.startsWith('camp')) t.spend();
  if (world.player.gold > 150) style.shop(world);
  if (g === last) break;
}
console.log(`${name} ${seed}: ${deaths} deaths, level ${world.player.growth.charLevel}`);
for (const [what, s] of [...by].sort((a, b) => b[1].sum - a[1].sum).slice(0, 22))
  console.log(
    `${what.padEnd(32)} ${s.sum.toFixed(1).padStart(6)} lives  ${String(s.n).padStart(4)} times  ` +
      `${((s.sum / s.n) * 100).toFixed(0).padStart(3)} % each  ${(s.most * 100).toFixed(0).padStart(3)} % worst`,
  );
