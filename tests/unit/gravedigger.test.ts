import { describe, expect, it } from 'vitest';
import { type EnemyAttack, MIN_WARNING } from '../../src/content/enemies.ts';
import { DIGGER, DIGGER_STRINGS, GRAVEDIGGER, DIGGER_MOVES as MOVES } from '../../src/content/gravedigger.ts';
import { STAGE } from '../../src/content/realm.ts';
import { angleOf } from '../../src/shared/math.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { idleInput } from '../../src/sim/core/input.ts';
import { fromGrave, type Grave, Gravedigger } from '../../src/sim/entities/gravedigger.ts';
import type { BossFight } from '../../src/sim/realm/bossFight.ts';
import { openLevel } from '../../src/sim/realm/layers.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { STEP, World } from '../../src/sim/world.ts';
import { plain } from './helpers.ts';

const den = openLevel(3, STAGE.tombs, 10);
const { map, field } = den;

type Input = Partial<ReturnType<typeof idleInput>>;
interface Acre {
  w: World;
  fight: BossFight;
  /** Middle of the hall. */
  x: number;
  z: number;
  steps(seconds: number, input?: Input): SimEvent[];
  begin(): Gravedigger;
}

function acre(seed = 3): Acre {
  const w = new World(seed, map, field, newRun(seed, false, den));
  plain(w);
  const fight = w.realm?.bosses[0];
  if (!fight) throw new Error('no boss');
  const [x0, z0, x1, z1] = fight.spot.hall;
  const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
  w.cheats.godMode = true;
  const steps: Acre['steps'] = (seconds, input = {}) => {
    const out: SimEvent[] = [];
    for (let i = 0; i < Math.round(seconds / STEP); i++) {
      w.step({ ...idleInput(), aimX: w.player.x, aimZ: w.player.z - 5, ...input });
      out.push(...w.drainEvents());
    }
    return out;
  };
  return {
    ...{ w, fight, x, z, steps },
    begin: () => {
      w.player.place(x, z + 5);
      steps(DIGGER.intro + 0.1);
      if (!(fight.body instanceof Gravedigger)) throw new Error('nobody there');
      return fight.body;
    },
  };
}

interface Inside {
  startWindup(w: World, a: EnemyAttack): void;
  digAt(w: World, x: number, z: number, angle: number, warn: number): void;
  series: EnemyAttack[];
  cooldown: number;
}
const inside = (b: Gravedigger): Inside => b as unknown as Inside;
const order = (c: Acre, b: Gravedigger, a: EnemyAttack): void => {
  inside(b).series.length = 0;
  inside(b).startWindup(c.w, a);
  inside(b).series.length = 0;
};
const rest = (b: Gravedigger): void => {
  inside(b).series.length = 0;
  inside(b).cooldown = 99;
};
const put = (b: Gravedigger, x: number, z: number): void => {
  b.x = b.px = x;
  b.z = b.pz = z;
};
/** An open grave at this spot, dug long ago. */
const hole = (c: Acre, b: Gravedigger, x: number, z: number, angle = 0): Grave => {
  inside(b).digAt(c.w, x, z, angle, 0);
  const g = b.graves[b.graves.length - 1];
  g.state = 'open';
  g.t = 0;
  return g;
};
/** Straight into the second or third phase. */
const wound = (c: Acre, b: Gravedigger, share: number): SimEvent[] => {
  const seen: SimEvent[] = [];
  for (const [i, turn] of DIGGER.phases.entries()) {
    if (share > turn) break;
    b.health = Math.round(b.maxHealth * (turn - 0.01));
    inside(b).cooldown = 0;
    for (let k = 0; k < 60 && b.phase <= i; k++) seen.push(...c.steps(0.25));
  }
  return seen;
};
const of = <T extends SimEvent['type']>(events: SimEvent[], type: T): Extract<SimEvent, { type: T }>[] =>
  events.filter((e): e is Extract<SimEvent, { type: T }> => e.type === type);

describe('the Gravedigger', () => {
  it('announces every attack that hurts', () => {
    for (const a of [...GRAVEDIGGER.attacks, ...DIGGER_STRINGS.flat(2)]) {
      if (a.damage === 0) continue;
      expect(a.windup, a.id).toBeGreaterThanOrEqual(MIN_WARNING[a.heavy ? 'heavy' : 'light'] * 0.99);
    }
    expect(DIGGER.dig.warn).toBeGreaterThanOrEqual(MIN_WARNING.heavy);
  });

  it('opens a grave below whoever stands still, but not below whoever moves', () => {
    const c = acre();
    const b = c.begin();
    order(c, b, MOVES.dig);
    c.w.cheats.godMode = false;
    const { health } = c.w.player;
    const seen = c.steps(MOVES.dig.windup + DIGGER.dig.warn + 0.3);
    const [warn] = of(seen, 'grave');
    expect(warn.phase).toBe('warn');
    expect(Math.hypot(warn.x - c.x, warn.z - c.z - 5)).toBeLessThan(0.5);
    expect(c.w.player.health).toBeLessThan(health);

    const d = acre();
    const other = d.begin();
    order(d, other, MOVES.dig);
    d.w.cheats.godMode = false;
    const full = d.w.player.health;
    d.steps(MOVES.dig.windup + 0.1);
    d.steps(DIGGER.dig.warn + 0.2, { moveX: 1 });
    expect(d.w.player.health).toBe(full);
    expect(other.holes).toHaveLength(1);
  });

  it('leaves holes that can be jumped over, but not walked through', () => {
    const cross = (input: Input): { hurt: boolean; x: number } => {
      const c = acre();
      const b = c.begin();
      rest(b);
      put(b, c.x, c.z - 7);
      hole(c, b, c.x, c.z + 2);
      c.w.player.place(c.x - 1.2, c.z + 2);
      c.w.cheats.godMode = false;
      const { health } = c.w.player;
      if (input.dash) {
        c.steps(STEP, { ...input, moveX: 1 });
        c.steps(0.4, { moveX: 1 });
      } else c.steps(0.5, { moveX: 1 });
      return { hurt: c.w.player.health < health, x: c.w.player.x - c.x };
    };
    expect(cross({}).hurt).toBe(true);
    const jumped = cross({ dash: true });
    expect(jumped.hurt).toBe(false);
    expect(jumped.x).toBeGreaterThan(DIGGER.grave.w);
  });

  it('falls into his own grave when he leaps after somebody who stands behind it', () => {
    const c = acre();
    const b = c.begin();
    put(b, c.x, c.z - 5);
    c.w.player.place(c.x, c.z + 1.8);
    hole(c, b, c.x, c.z);
    order(c, b, MOVES.leap);
    const { health } = b;
    const seen = c.steps(MOVES.leap.windup + MOVES.leap.active + 0.2);
    expect(of(seen, 'grave').some((g) => g.phase === 'his')).toBe(true);
    expect(of(seen, 'boss').some((e) => e.event === 'cart')).toBe(true);
    expect(b.buried).toBe(true);
    expect(b.state).toBe('stagger');
    expect(b.health).toBeLessThan(health);
    // The grave is used up, and he comes out again.
    c.steps(DIGGER.buried.dazed + 0.3);
    expect(b.buried).toBe(false);
    expect(b.holes).toHaveLength(0);
  });

  it('is stopped by a grave when he runs through the hall', () => {
    const c = acre();
    const b = c.begin();
    put(b, c.x - 9, c.z);
    c.w.player.place(c.x + 5, c.z);
    hole(c, b, c.x, c.z);
    order(c, b, MOVES.plough);
    b.facing = b.pfacing = angleOf(1, 0);
    c.steps(MOVES.plough.windup + 1);
    expect(b.buried).toBe(true);
    expect(b.x).toBeCloseTo(c.x, 0);
  });

  it('walks around his graves', () => {
    for (const side of [0, Math.PI / 2]) {
      const c = acre();
      const b = c.begin();
      rest(b);
      put(b, c.x - 6, c.z);
      hole(c, b, c.x, c.z, side);
      c.w.player.place(c.x + 6, c.z);
      let near = 99;
      for (let i = 0; i < 4 / STEP; i++) {
        c.steps(STEP);
        for (const g of b.holes) near = Math.min(near, fromGrave(g, b.x, b.z));
      }
      expect(near, `${side}`).toBeGreaterThan(0);
      expect(b.x, `${side}`).toBeGreaterThan(c.x);
    }
  });

  it('never has more graves than the hall can take, and closes the oldest first', () => {
    const c = acre();
    const b = c.begin();
    rest(b);
    const [most] = DIGGER.dig.most;
    const first = hole(c, b, c.x - 8, c.z);
    for (const x of [-4, 0, 4, 8]) hole(c, b, c.x + x, c.z);
    expect(first.state).toBe('fills');
    expect(b.holes).toHaveLength(most);
    c.steps(DIGGER.grave.fills + 0.1);
    expect(b.graves).toHaveLength(most);
  });

  it('wakes those who lie in the open graves', () => {
    const c = acre();
    const b = c.begin();
    wound(c, b, 0.6);
    expect(b.phase).toBe(1);
    c.steps(1);
    order(c, b, MOVES.knock);
    const seen = c.steps(MOVES.knock.windup + MOVES.knock.active + 0.2);
    expect(of(seen, 'knock').length).toBeGreaterThanOrEqual(3);
    const { length } = c.w.enemies.filter((e) => e !== b && e.state !== 'dead');
    expect(length).toBeGreaterThan(0);
    expect(length).toBeLessThanOrEqual(DIGGER.knock.most);
  });

  it('puts out every light in the end, and carries the last one himself', () => {
    const c = acre();
    const b = c.begin();
    const { gloom } = c.w;
    for (const k of gloom.candles) gloom.light(c.w, k);
    expect(gloom.candles.filter((k) => k.lit).length).toBeGreaterThan(4);
    const seen = wound(c, b, 0.3);
    expect(b.phase).toBe(2);
    expect(of(seen, 'coffin')).toHaveLength(1);
    expect(b.coffin).toBe(false);
    c.steps(0.2);
    expect(gloom.candles.every((k) => !k.lit)).toBe(true);
    expect(gloom.lit(b.x, b.z)).toBe(true);
    // Far away from him the darkness hurts, next to him it does not.
    rest(b);
    put(b, c.x - 10, c.z);
    c.w.player.place(c.x + 10, c.z);
    c.steps(0.2);
    expect(gloom.inShadow).toBe(true);
    c.w.player.place(b.x + 2.5, b.z);
    c.steps(0.1);
    expect(gloom.inShadow).toBe(false);
  });

  it('covers his lantern before he comes out of the dark', () => {
    const c = acre();
    const b = c.begin();
    wound(c, b, 0.3);
    order(c, b, MOVES.hush);
    const seen = c.steps(MOVES.hush.windup + 0.2);
    expect(of(seen, 'lamp').some((e) => !e.on)).toBe(true);
    expect(c.w.gloom.lit(b.x, b.z)).toBe(false);
    rest(b);
    const later = c.steps(DIGGER.lamp.dark + 0.3);
    expect(of(later, 'lamp').some((e) => e.on)).toBe(true);
    expect(c.w.gloom.lit(b.x, b.z)).toBe(true);
  });

  it('gives the hall its light back when he is dead, and takes his helpers with him', () => {
    const c = acre();
    const b = c.begin();
    wound(c, b, 0.3);
    b.takeHit(c.w, 1e7, false, { weight: 'heavy', poise: 0, knockback: 0, guardBreak: false }, 0);
    expect(b.state).toBe('dead');
    const seen = c.steps(DIGGER.outro + DIGGER.spoils + 1);
    expect(c.w.gloom.night).toBeNull();
    expect(c.w.gloom.carried).toBeNull();
    expect(of(seen, 'coins').some((e) => e.kind === 'core')).toBe(true);
    expect(c.w.enemies.filter((e) => e.state !== 'dead')).toHaveLength(0);
  });
});
