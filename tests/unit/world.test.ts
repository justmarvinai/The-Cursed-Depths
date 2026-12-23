import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RAIL_HUB } from '../../src/content/rooms.ts';
import { Rng } from '../../src/shared/rng.ts';
import { World } from '../../src/sim/world.ts';
import { Bot, field } from './helpers.ts';

function play(seed: number, skill: number, seconds: number) {
  const w = new World(seed, RAIL_HUB, field);
  const bot = new Bot(skill, seed + 3);
  let hurt = 0;
  for (let i = 0; i < seconds * 60 && w.player.state !== 'dead'; i++) {
    w.step(bot.play(w));
    for (const e of w.drainEvents()) if (e.type === 'playerHurt') hurt++;
    if (!Number.isFinite(w.player.x + w.player.z)) throw new Error('player position broke');
  }
  return { wave: w.waves.wave, kills: w.kills, hurt, time: w.time, dead: w.player.state === 'dead', w };
}

describe('room', () => {
  it('has free ground at the start and at every spawn point', () => {
    for (const [x, z] of [RAIL_HUB.start, ...RAIL_HUB.spawns])
      expect(field.distance(x, z)).toBeGreaterThan(0.45);
  });
  it('is closed: nobody can walk out', () => {
    for (let a = 0; a < 360; a += 5) {
      const body = { x: 0, z: 1 };
      for (let i = 0; i < 400; i++) field.move(body, Math.sin(a) * 0.1, Math.cos(a) * 0.1, 0.42);
      expect(Math.abs(body.x)).toBeLessThan(12.6);
      expect(Math.abs(body.z)).toBeLessThan(7.6);
    }
  });
});

describe('world', () => {
  it('plays out identically for the same seed', () => {
    const a = play(11, 0.7, 40);
    const b = play(11, 0.7, 40);
    expect(a.w.player.x).toBe(b.w.player.x);
    expect(a.w.player.health).toBe(b.w.player.health);
    expect(a.kills).toBe(b.kills);
    expect(play(12, 0.7, 40).w.player.x).not.toBe(a.w.player.x);
  });

  it('gets further with a better player', { timeout: 60_000 }, () => {
    const average = (skill: number) => {
      let s = 0;
      for (let seed = 1; seed <= 6; seed++) s += play(seed, skill, 400).wave;
      return s / 6;
    };
    const poor = average(0.15);
    const good = average(0.9);
    console.log(`bot waves: unskilled ${poor.toFixed(1)}, skilled ${good.toFixed(1)}`);
    expect(poor).toBeGreaterThanOrEqual(2);
    expect(good).toBeGreaterThan(poor + 3);
  });
});

describe('random numbers', () => {
  it('are even and repeatable', () => {
    const r = new Rng(42, 1);
    let s = 0;
    for (let i = 0; i < 20000; i++) s += r.next();
    expect(s / 20000).toBeCloseTo(0.5, 1);
    expect(new Rng(42, 1).next()).toBe(new Rng(42, 1).next());
    expect(new Rng(42, 1).next()).not.toBe(new Rng(42, 2).next());
  });
});

describe('architecture', () => {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? files(p) : [p];
    });

  it('keeps the simulation free of rendering, interface and browser code', () => {
    for (const f of files('src/sim')) {
      const text = readFileSync(f, 'utf8');
      expect(text, f).not.toMatch(/from '(three|react|zustand|postprocessing)/);
      expect(text, f).not.toMatch(/from '.*\/(render|ui|audio|app|platform|input)\//);
      expect(text, f).not.toMatch(/Math\.random|Date\.now|document\.|window\./);
    }
  });
});
