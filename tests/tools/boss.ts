import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Bot } from '../../src/app/bot.ts';
import { UPGRADES } from '../../src/content/realm.ts';
import { idleInput } from '../../src/sim/core/input.ts';
import { openOldMine } from '../../src/sim/realm/oldMine.ts';
import { newRun, type RunState } from '../../src/sim/realm/state.ts';
import { STEP, World } from '../../src/sim/world.ts';
import { ROUTE, Traveller } from './journey.ts';
import { Style, type StyleName } from './styles.ts';

/**
 * How hard is the boss? Travellers collect their equipment in the mine, then fight him again and again.
 * node tests/tools/boss.ts [skills, for example 0.2,0.5,0.8] [fights per hero] [new]
 */
const skills = (process.argv[2] ?? '0.2,0.5,0.8').split(',').map(Number);
const fights = Number(process.argv[3] ?? 4);
const STYLES: readonly StyleName[] = ['sword', 'juggernaut', 'shadow', 'lancer'];
const CACHE = 'node_modules/.cache/cursed-heroes.json';

const { map, field } = openOldMine();

/** Heroes as they arrive at the last fire. Walking there takes a while, so it is remembered. */
function heroes(): Record<string, RunState> {
  if (existsSync(CACHE) && process.argv[4] !== 'new') return JSON.parse(readFileSync(CACHE, 'utf8'));
  const out: Record<string, RunState> = {};
  for (const name of STYLES)
    for (const seed of [1, 2]) {
      const world = new World(seed, map, field, newRun(seed, false, 'camp-adit', map.start[0], map.start[1]));
      const style = new Style(name);
      const t = new Traveller(world, 0.5, seed, style);
      for (const goal of ROUTE) {
        t.visit(goal, 1500);
        if (goal.startsWith('camp'))
          for (const u of Object.keys(UPGRADES) as (keyof typeof UPGRADES)[])
            while (world.realm?.buy(world, u));
        if (world.player.gold > 150) style.shop(world);
        if (goal === 'camp-foreman') break;
      }
      const run = world.realm?.snapshot(world);
      if (run) out[`${name}/${seed}`] = run;
    }
  mkdirSync('node_modules/.cache', { recursive: true });
  writeFileSync(CACHE, JSON.stringify(out));
  return out;
}

interface Result {
  won: boolean;
  time: number;
  left: number;
  phase: number;
  hits: Record<string, number[]>;
  carts: number;
  pillars: number;
}

function fight(run: RunState, skill: number, seed: number): Result {
  const world = new World(seed, map, field, structuredClone({ ...run, seed, bosses: {} }));
  const p = world.player;
  const boss = world.realm?.bosses[0];
  if (!boss) throw new Error('no boss');
  const [x0, , x1, z1] = boss.spot.hall;
  p.place((x0 + x1) / 2, z1 - 0.6);
  p.health = p.maxHealth;
  const bot = new Bot(skill, seed);
  bot.heavies = 0.12;
  const out: Result = { won: false, time: 0, left: 1, phase: 0, hits: {}, carts: 0, pillars: 0 };
  let last = '';
  while (out.time < 400 && !boss.record.won && p.state !== 'dead') {
    world.step(boss.phase === 'fight' ? bot.play(world) : idleInput());
    out.time += STEP;
    out.left = Math.min(out.left, p.health / p.maxHealth);
    for (const e of world.drainEvents()) {
      if (e.type === 'strike' && e.kind === 'foreman') last = e.attack;
      if (e.type === 'rockFall') last = 'rock';
      if (e.type === 'cartHit') last = 'cart';
      if (e.type === 'playerHurt') {
        out.hits[last] ??= [];
        out.hits[last].push(Math.round((100 * e.amount) / p.maxHealth));
      }
      if (e.type === 'boss' && e.event === 'cart') out.carts++;
      if (e.type === 'pillar') out.pillars++;
      if (e.type === 'boss' && e.event === 'phase') out.phase = e.phase;
    }
  }
  out.won = boss.record.won;
  return out;
}

const list = Object.entries(heroes());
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
      const r = fight(run, skill, 100 + i);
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
