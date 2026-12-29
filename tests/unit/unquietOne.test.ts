import { describe, expect, it } from 'vitest';
import { type EnemyAttack, MIN_WARNING } from '../../src/content/enemies.ts';
import { SEAL_COUNT, STAGE } from '../../src/content/realm.ts';
import { CANDLE } from '../../src/content/tomb.ts';
import {
  UNQUIET_MOVES as MOVES,
  UNQUIET,
  UNQUIET_ONE,
  UNQUIET_STRINGS,
} from '../../src/content/unquietOne.ts';
import { dirX, dirZ } from '../../src/shared/math.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { idleInput } from '../../src/sim/core/input.ts';
import { UnquietOne } from '../../src/sim/entities/unquietOne.ts';
import type { BossFight } from '../../src/sim/realm/bossFight.ts';
import { openLevel } from '../../src/sim/realm/layers.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { STEP, World } from '../../src/sim/world.ts';
import { plain } from './helpers.ts';

const den = openLevel(3, STAGE.origin, 1);
const { map, field } = den;
const LIGHT = { weight: 'light', poise: 10, knockback: 0, guardBreak: false } as const;

interface Chamber {
  w: World;
  fight: BossFight;
  steps(seconds: number, input?: Partial<ReturnType<typeof idleInput>>): SimEvent[];
  /** Puts the hero there, in metres from the tomb. 0 is south. */
  stand(angle: number, far: number): void;
  begin(): UnquietOne;
}

function chamber(seed = 3): Chamber {
  const w = new World(seed, map, field, newRun(seed, false, den));
  plain(w);
  const fight = w.realm?.bosses[0];
  if (!fight) throw new Error('no boss');
  const [x0, z0, x1, z1] = fight.spot.hall;
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  w.cheats.godMode = true;
  const steps: Chamber['steps'] = (seconds, input = {}) => {
    const out: SimEvent[] = [];
    for (let i = 0; i < Math.round(seconds / STEP); i++) {
      w.step({ ...idleInput(), aimX: w.player.x, aimZ: w.player.z - 5, ...input });
      out.push(...w.drainEvents());
    }
    return out;
  };
  const stand = (angle: number, far: number): void =>
    w.player.place(cx + dirX(angle) * far, cz + dirZ(angle) * far);
  return {
    w,
    fight,
    steps,
    stand,
    begin: () => {
      stand(0, 9);
      steps(UNQUIET.intro + 0.1);
      if (!(fight.body instanceof UnquietOne)) throw new Error('nobody there');
      return fight.body;
    },
  };
}

interface Inside {
  startWindup(w: World, a: EnemyAttack): void;
  series: EnemyAttack[];
  cooldown: number;
}
const order = (c: Chamber, b: UnquietOne, a: EnemyAttack): void => {
  const inside = b as unknown as Inside;
  inside.series.length = 0;
  inside.startWindup(c.w, a);
  inside.series.length = 0;
};
const rest = (b: UnquietOne): void => {
  const inside = b as unknown as Inside;
  inside.series.length = 0;
  inside.cooldown = 99;
};
/** Straight into the second or third phase. */
const wound = (c: Chamber, b: UnquietOne, share: number): SimEvent[] => {
  const seen: SimEvent[] = [];
  for (const [i, turn] of UNQUIET.phases.entries()) {
    if (share > turn) break;
    b.health = Math.round(b.maxHealth * (turn - 0.01));
    (b as unknown as Inside).cooldown = 0;
    for (let k = 0; k < 60 && b.phase <= i; k++) seen.push(...c.steps(0.25));
  }
  return seen;
};
const seal = (c: Chamber, b: UnquietOne, i: number): SimEvent[] => {
  const s = b.seats[i];
  c.w.player.place(s.x, s.z);
  return c.steps(UNQUIET.ritual.needs + 0.1);
};

describe('the Unquiet One', () => {
  it('announces every attack that hurts', () => {
    for (const a of [...UNQUIET_ONE.attacks, ...UNQUIET_STRINGS.flat(2)]) {
      if (a.damage === 0) continue;
      expect(a.windup, a.id).toBeGreaterThanOrEqual(MIN_WARNING[a.heavy ? 'heavy' : 'light'] * 0.99);
    }
    for (const warn of Object.values(UNQUIET.echo.warn))
      expect(warn).toBeGreaterThanOrEqual(MIN_WARNING.heavy);
    expect(UNQUIET.ritual.lanes.warn).toBeGreaterThanOrEqual(MIN_WARNING.heavy);
    expect(UNQUIET.pass.crack.warn).toBeGreaterThanOrEqual(MIN_WARNING.heavy);
  });

  it('waits in a chamber full of light, and all its candles burn on', () => {
    const c = chamber();
    const b = c.begin();
    expect(b.phase).toBe(0);
    expect(b.echoes).toHaveLength(4);
    c.steps(CANDLE.lasts + 2);
    expect(c.w.gloom.lit(b.seats[0].x, b.seats[0].z, 3)).toBe(true);
    expect(c.w.gloom.darkAt(b.tomb.x, b.tomb.z + 5)).toBe(0);
  });

  it('tears the floor where it has run, and cannot be killed by blows', () => {
    const c = chamber();
    const b = c.begin();
    order(c, b, MOVES.pass);
    const seen = c.steps(b.windup + MOVES.pass.active + 0.1);
    expect(seen.some((e) => e.type === 'rift' && e.phase === 'warn')).toBe(true);
    rest(b);
    b.takeHit(c.w, 1e6, false, LIGHT, 0);
    expect(b.health).toBeGreaterThan(b.maxHealth * 0.55);
    expect(b.state).not.toBe('dead');
  });

  it('steps aside when it sees a heavy blow coming', () => {
    let away = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const c = chamber(seed);
      const b = c.begin();
      c.stand(0, 7);
      b.x = b.px = c.w.player.x;
      b.z = b.pz = c.w.player.z - 2.4;
      b.enter('approach');
      b.attack = null;
      const inside = b as unknown as Inside & { until: Record<string, number> };
      inside.cooldown = 0.5;
      inside.until.dodge = 0;
      const seen = c.steps(0.5, { heavy: true, aimX: b.x, aimZ: b.z });
      if (seen.some((e) => e.type === 'windup' && e.attack === 'bodyDodge')) away++;
    }
    expect(away).toBeGreaterThan(5);
    expect(away).toBeLessThan(12);
  });

  it('leaves its body, floats out of reach and falls after three broken echoes', () => {
    const c = chamber();
    const b = c.begin();
    const seen = wound(c, b, 0.6);
    expect(b.phase).toBe(1);
    expect(seen.some((e) => e.type === 'husk')).toBe(true);
    expect(b.husk).not.toBeNull();
    c.steps(2);
    expect(b.aloft).toBe(true);
    const before = b.health;
    expect(b.takeHit(c.w, 100, false, LIGHT, 0)).toBe(false);
    expect(b.health).toBe(before);

    const left: number[] = [];
    const jobs = new Set<string>();
    for (let i = 0; i < 160 && left.length < 3; i++) {
      for (const e of b.echoes)
        if (e.mode === 'lies') {
          jobs.add(e.job);
          e.takeHit(c.w, 1e5, false, LIGHT, 0);
        }
      for (const e of c.steps(0.25)) if (e.type === 'echoGone') left.push(e.left);
    }
    expect(left).toEqual([2, 1, 0]);
    expect(jobs.size).toBeGreaterThan(1);
    expect(b.aloft).toBe(false);
    expect(b.state).toBe('stagger');
    expect(b.targetable).toBe(true);
    const open = b.health;
    b.takeHit(c.w, 40, false, LIGHT, 0);
    expect(open - b.health).toBeGreaterThan(39);
  });

  it.each(['foreman', 'warden', 'hand', 'root'] as const)(
    'the echo of the %s strikes where the ground shows it',
    (job) => {
      for (let seed = 1; seed <= 6; seed++) {
        const c = chamber(seed);
        const b = c.begin();
        wound(c, b, 0.6);
        rest(b);
        c.steps(3);
        c.w.spears.clear();
        c.stand(seed, 7);
        const one = b.echoes.find((e) => e.job === job);
        if (!one) throw new Error('no echo');
        const strike = (leave: boolean): SimEvent[] => {
          c.w.player.mercy = 0;
          one.go('rest', 0);
          one.strike(c.w, 10);
          const seen = c.steps(UNQUIET.echo.warn[job] - 0.05);
          // The other side of the tomb is safe from all of them.
          if (leave) c.stand(seed + Math.PI, job === 'root' ? 9 : 10);
          seen.push(...c.steps(0.3));
          return seen;
        };
        expect(
          strike(false).some((e) => e.type === 'playerHurt'),
          `${job} ${seed}`,
        ).toBe(true);
        expect(one.mode).toBe('lies');
        expect(field.distance(one.x, one.z), `${job} ${seed}`).toBeGreaterThan(0.2);
        c.stand(seed, 7);
        c.w.spears.clear();
        if (job !== 'warden')
          expect(
            strike(true).some((e) => e.type === 'playerHurt'),
            `${job} ${seed}`,
          ).toBe(false);
      }
    },
  );

  it('puts out every light, and hardly feels anything in the dark', () => {
    const c = chamber();
    const b = c.begin();
    wound(c, b, 0.3);
    expect(b.phase).toBe(2);
    rest(b);
    c.steps(1);
    expect(c.w.gloom.lit(b.tomb.x, b.tomb.z, 9)).toBe(false);
    expect(c.w.gloom.darkAt(b.tomb.x, b.tomb.z + 5)).toBe(1);
    expect(b.veil).toBeGreaterThan(0.5);
    const hurt = (): number => {
      const before = b.health;
      b.takeHit(c.w, 100, false, LIGHT, 0);
      return before - b.health;
    };
    const dark = hurt();
    const [candle] = c.w.gloom.candles.filter((o) => Math.hypot(o.x - b.tomb.x, o.z - b.tomb.z) < 12);
    c.w.gloom.light(c.w, candle, 9);
    b.x = candle.x;
    b.z = candle.z;
    const light = hurt();
    expect(light).toBeGreaterThan(dark * 3);
  });

  it.each([0, 2])('answers somebody who stays close behind it, in phase %i', (phase) => {
    const c = chamber();
    const b = c.begin();
    if (phase > 0) wound(c, b, 0.3);
    expect(b.phase).toBe(phase);
    const inside = b as unknown as Inside & { near: number };
    for (let i = 0; i < 20 && b.state !== 'approach'; i++) c.steps(0.25);
    rest(b);
    c.stand(0, 7);
    b.x = b.tomb.x;
    b.z = b.tomb.z + 8.6;
    b.facing = 0;
    inside.near = UNQUIET.crowded.time + 0.1;
    inside.cooldown = 0;
    c.steps(1);
    const answers: EnemyAttack[] = phase === 0 ? [MOVES.cut, MOVES.dodge] : [MOVES.reap, MOVES.snuff];
    expect(answers).toContain(b.attack);
  });

  it('jumps onto a burning candle and puts it out', () => {
    const c = chamber();
    const b = c.begin();
    wound(c, b, 0.3);
    const [candle] = c.w.gloom.candles.filter((o) => Math.hypot(o.x - b.tomb.x, o.z - b.tomb.z) < 12);
    c.w.gloom.light(c.w, candle, 9);
    c.stand(2, 5);
    order(c, b, MOVES.snuff);
    c.steps(b.windup + MOVES.snuff.active + 0.1);
    expect(candle.lit).toBe(false);
  });

  it('does not die of blows. The seals put it to rest', () => {
    const c = chamber();
    const b = c.begin();
    wound(c, b, 0.3);
    b.takeHit(c.w, 1e6, false, LIGHT, 0);
    const seen = c.steps(0.2);
    expect(b.health).toBe(1);
    expect(b.ritual).toBe(true);
    expect(seen.some((e) => e.type === 'ritual' && e.phase === 'begin')).toBe(true);
    for (let i = 0; i < SEAL_COUNT; i++) {
      expect(c.fight.record.won).toBe(false);
      // Whoever is hit has to begin again, but never loses what is already done.
      for (let k = 0; k < 12 && !b.seats[i].done; k++) seal(c, b, i);
      expect(b.set).toBe(i + 1);
    }
    const end = c.steps(UNQUIET.ritual.ends + UNQUIET.outro + 0.3);
    expect(end.some((e) => e.type === 'boss' && e.event === 'won')).toBe(true);
    expect(end.filter((e) => e.type === 'peace')).toHaveLength(1);
    expect(c.w.realm?.finished).toBe(true);
    expect(c.fight.record).toMatchObject({ won: true, paid: true, taken: true });
    expect(c.w.gloom.night).toBeNull();
    expect(c.w.gloom.lit(b.seats[0].x, b.seats[0].z, 3)).toBe(true);
    expect(c.w.enemies.filter((e) => e.state !== 'dead' && e.def.role === 'boss')).toHaveLength(0);
  });

  it('breaks a seal that is not finished when the hero is hit, and keeps those that are set', () => {
    const c = chamber();
    const b = c.begin();
    wound(c, b, 0.3);
    b.takeHit(c.w, 1e6, false, LIGHT, 0);
    c.steps(0.2);
    seal(c, b, 0);
    expect(b.set).toBe(1);
    c.w.spears.clear();
    c.w.player.place(b.seats[1].x, b.seats[1].z);
    c.steps(1);
    expect(b.seats[1].filled).toBeGreaterThan(0.2);
    c.w.player.mercy = 0;
    c.w.player.takeHit(c.w, 5, 0, false);
    const seen = c.steps(STEP);
    expect(seen.some((e) => e.type === 'ritual' && e.phase === 'broken')).toBe(true);
    expect(b.seats[1].filled).toBeLessThan(0.05);
    expect(b.set).toBe(1);
  });

  it('starts all over when the hero falls, with all candles lit', () => {
    const c = chamber();
    const b = c.begin();
    wound(c, b, 0.3);
    c.fight.reset(c.w);
    expect(c.w.gloom.night).toBeNull();
    expect(c.w.enemies).toHaveLength(0);
    const again = c.begin();
    expect(again).not.toBe(b);
    expect(again.health).toBe(again.maxHealth);
    const near = c.w.gloom.candles.filter((o) => Math.hypot(o.x - b.tomb.x, o.z - b.tomb.z) < 12);
    expect(near.every((o) => o.lit)).toBe(true);
  });

  it('ends a game that was closed in the very last moment', () => {
    const run = newRun(3, false, den);
    const won = { tries: 1, won: true, time: 200, paid: true, taken: true };
    const w = new World(3, map, field, { ...run, bosses: { unquietOne: won } });
    const seen: SimEvent[] = [];
    for (let i = 0; i < 10; i++) {
      w.step({ ...idleInput(), aimX: 0, aimZ: 0 });
      seen.push(...w.drainEvents());
    }
    expect(seen.filter((e) => e.type === 'peace')).toHaveLength(1);
    expect(w.realm?.finished).toBe(true);
  });
});
