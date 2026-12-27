import { Bot } from '../../src/app/bot.ts';
import { idleInput } from '../../src/sim/core/input.ts';
import { levelsOf } from '../../src/sim/realm/layers.ts';
import type { RunState } from '../../src/sim/realm/state.ts';
import { STEP } from '../../src/sim/world.ts';
import { heroAt, load, readyAt } from './heroes.ts';
import { Style, type StyleName } from './styles.ts';

/**
 * How hard is the boss? Travellers collect their equipment in all levels above, then fight him again and again.
 * node tests/tools/boss.ts [skills, for example 0.2,0.5,0.8] [fights per hero] [layer] [ready]
 * ONLY=shadow lets only some of them fight, HEROES=<folder> takes the remembered heroes from there.
 * With `ready` the heroes get usual pieces of this depth instead of walking there. Quick, but only a first look.
 */
const skills = (process.argv[2] ?? '0.2,0.5,0.8').split(',').map(Number);
const fights = Number(process.argv[3] ?? 4);
const only = process.env.ONLY;
const STYLES: readonly StyleName[] = ['sword', 'juggernaut', 'shadow', 'lancer'];
const layer = Number(process.argv[4] ?? 1);

interface Result {
  won: boolean;
  time: number;
  left: number;
  phase: number;
  hits: Record<string, number[]>;
  carts: number;
  pillars: number;
}

function fight(name: string, run: RunState, skill: number, seed: number): Result {
  const world = load({ ...run, bosses: {} }, seed);
  const p = world.player;
  const boss = world.realm?.bosses[0];
  if (!boss) throw new Error('no boss');
  const [x0, , x1, z1] = boss.spot.hall;
  p.place((x0 + x1) / 2, z1 - 0.6);
  p.health = p.maxHealth;
  const bot = new Bot(skill, seed);
  bot.heavies = new Style((name.split('/')[0] ?? 'sword') as StyleName).heavies;
  const out: Result = { won: false, time: 0, left: 1, phase: 0, hits: {}, carts: 0, pillars: 0 };
  let last = '';
  while (out.time < 400 && !boss.record.won && p.state !== 'dead') {
    world.step(boss.phase === 'fight' ? bot.play(world) : idleInput());
    out.time += STEP;
    out.left = Math.min(out.left, p.health / p.maxHealth);
    for (const e of world.drainEvents()) {
      if (e.type === 'strike' && e.kind === boss.spot.kind) last = e.attack;
      if (e.type === 'shotEnd') last = 'splinter';
      if (e.type === 'iceBurst') last = 'spikes';
      if (e.type === 'rockFall') last = 'rock';
      if (e.type === 'cartHit') last = 'cart';
      if (e.type === 'playerHurt') {
        out.hits[last] ??= [];
        out.hits[last].push(Math.round((100 * e.amount) / p.maxHealth));
      }
      if (e.type === 'scorch') {
        const from = `scorched by ${e.from}`;
        out.hits[from] ??= [];
        out.hits[from].push(Math.round((1000 * e.amount) / p.maxHealth) / 10);
      }
      if (e.type === 'boss' && e.event === 'cart') out.carts++;
      if (e.type === 'pillar') out.pillars++;
      if (e.type === 'boss' && e.event === 'phase') out.phase = e.phase;
    }
  }
  out.won = boss.record.won;
  return out;
}

const list = STYLES.flatMap((name) => [1, 2].map((seed) => [name, seed] as const))
  .filter(([name, seed]) => !only || new RegExp(only).test(`${name}/${seed}`))
  .map(
    ([name, seed]) =>
      [
        `${name}/${seed}`,
        process.argv[5] === 'ready' ? readyAt(name, seed, layer) : heroAt(name, seed, layer, levelsOf(layer)),
      ] as const,
  );
for (const skill of skills) {
  const hits: Record<string, number[]> = {};
  let won = 0;
  let all = 0;
  let time = 0;
  let carts = 0;
  let pillars = 0;
  const reached = [0, 0, 0];
  for (const [name, run] of list) {
    const row: string[] = [];
    for (let i = 0; i < fights; i++) {
      const r = fight(name, run, skill, 100 + i);
      all++;
      carts += r.carts;
      pillars += r.pillars;
      if (r.won) {
        won++;
        time += r.time;
      }
      reached[r.phase]++;
      for (const [k, v] of Object.entries(r.hits)) hits[k] = [...(hits[k] ?? []), ...v];
      row.push(
        `${r.won ? `won ${r.time.toFixed(0)}s ${(r.left * 100).toFixed(0)}%` : `fell ${r.phase + 1} ${r.time.toFixed(0)}s`}`,
      );
    }
    console.log(`  ${skill} ${name.padEnd(10)} ${row.map((r) => r.padEnd(14)).join('')}`);
  }
  console.log(
    `skill ${skill}: ${won} of ${all} won, ${(time / Math.max(1, won)).toFixed(0)} s, fell in phases ${reached.join('/')}, carts hit ${(carts / all).toFixed(1)}, pillars ${(pillars / all).toFixed(1)}`,
  );
  for (const [k, v] of Object.entries(hits))
    console.log(
      `    ${k.padEnd(12)} ${(v.length / all).toFixed(1)} per fight, ${Math.round(v.reduce((a, b) => a + b, 0) / v.length)} % of health, at most ${Math.max(...v)} %`,
    );
}
