/** What costs a traveller their health on the way through a layer: node tests/tools/hurts.ts lancer 2 0.6 3 */
import type { SimEvent } from '../../src/sim/core/events.ts';
import type { World } from '../../src/sim/world.ts';
import { walk } from './heroes.ts';

const [, , name = 'lancer', seed = '2', skill = '0.6', layer = '2', to = '10'] = process.argv;
/** Share of all health lost, how often, and the worst single time. */
const by = new Map<string, { sum: number; n: number; most: number }>();
const watch = (world: World): void => {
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
            e.attack &&
            (e.state === 'attack' || e.state === 'recover') &&
            Math.hypot(e.x - p.x, e.z - p.z) < 6,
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
};
let deaths = 0;
const world = walk({
  name: name as never,
  seed: Number(seed),
  skill: Number(skill),
  layer: Number(layer),
  to: Number(to),
  enter: watch,
  after(leg, w) {
    deaths += leg.deaths;
    if (leg.deaths > 1) console.log(w.map.id, leg.goal, 'deaths', leg.deaths);
  },
});
console.log(`${name} ${seed}: ${deaths} deaths, level ${world.player.growth.charLevel}`);
for (const [what, s] of [...by].sort((a, b) => b[1].sum - a[1].sum).slice(0, 22))
  console.log(
    `${what.padEnd(32)} ${s.sum.toFixed(1).padStart(6)} lives  ${String(s.n).padStart(4)} times  ` +
      `${((s.sum / s.n) * 100).toFixed(0).padStart(3)} % each  ${(s.most * 100).toFixed(0).padStart(3)} % worst`,
  );
