import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../src/content/balance.ts';
import { ENEMIES, type EnemyAttack, MIN_WARNING } from '../../src/content/enemies.ts';
import { BOSS, MOVES } from '../../src/content/foreman.ts';
import { firstGear } from '../../src/content/gear.ts';
import { CART, DYNAMITE } from '../../src/content/hazards.ts';
import { SPILL } from '../../src/content/parts.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { idleInput } from '../../src/sim/core/input.ts';
import { Foreman } from '../../src/sim/entities/foreman.ts';
import type { BossFight } from '../../src/sim/realm/bossFight.ts';
import { openLevel } from '../../src/sim/realm/layers.ts';
import { newRun, type RunState } from '../../src/sim/realm/state.ts';
import { STEP, World } from '../../src/sim/world.ts';
import { plain } from './helpers.ts';

const den = openLevel(3, 1, 10);
const { map, field } = den;
/** The middle of his hall. */
const [X, Z] = [den.middle[0] - 3, den.middle[1] - 6];
const HIT = { weight: 'light', poise: 0, knockback: 0, guardBreak: false } as const;

interface Hall {
  w: World;
  fight: BossFight;
  steps(seconds: number, input?: Partial<ReturnType<typeof idleInput>>): SimEvent[];
  /** Skips to the moment he attacks for the first time. */
  begin(): Foreman;
}

function hall(seed = 3, run: Partial<RunState> = {}): Hall {
  const w = new World(seed, map, field, { ...newRun(seed, false, den), ...run });
  // Nobody holds a blow of his away, unless a test is about that.
  if (!run.gear) plain(w);
  const fight = w.realm?.bosses[0];
  if (!fight) throw new Error('no boss');
  w.cheats.godMode = true;
  const steps: Hall['steps'] = (seconds, input = {}) => {
    const out: SimEvent[] = [];
    for (let i = 0; i < Math.round(seconds / STEP); i++) {
      w.step({ ...idleInput(), aimX: w.player.x, aimZ: w.player.z - 5, ...input });
      out.push(...w.drainEvents());
    }
    return out;
  };
  return {
    w,
    fight,
    steps,
    begin: () => {
      const [x0, , x1, z1] = fight.spot.hall;
      w.player.place((x0 + x1) / 2, z1 - 1);
      steps(BOSS.intro + 0.1);
      if (!(fight.body instanceof Foreman)) throw new Error('nobody there');
      return fight.body;
    },
  };
}
const types = (list: readonly SimEvent[]): string[] => list.map((e) => e.type);
/** Leaves him with this share of his health. */
const wound = (w: World, b: Foreman, share: number): void => {
  b.takeHit(w, b.health - b.maxHealth * share, false, { ...HIT }, 0, 'status');
};

describe('the Cursed Foreman', () => {
  it('works on until somebody walks in, then the bars close and he turns around', () => {
    const { w, fight, steps } = hall();
    w.player.place(X, Z + 8);
    steps(1);
    expect(fight.phase).toBe('wait');
    expect(fight.body?.state).toBe('idle');
    expect(fight.body?.targetable).toBe(false);
    w.player.place(X, Z + 0.5);
    const seen = steps(0.2);
    expect(seen).toContainEqual(expect.objectContaining({ type: 'boss', event: 'start' }));
    expect(fight.record.tries).toBe(1);
    expect(field.distance(X, Z + 9.9)).toBeLessThan(0.5);
    expect(w.realm?.threatened(w)).toBe(true);
    steps(BOSS.intro);
    expect(fight.phase).toBe('fight');
    expect(fight.body?.targetable).toBe(true);
  });

  it('warns before every move, and longer before the heavy ones', () => {
    for (const a of ENEMIES.foreman.attacks)
      expect(a.windup, a.id).toBeGreaterThanOrEqual(a.heavy ? MIN_WARNING.heavy : MIN_WARNING.light);
    // The third blow comes late on purpose.
    expect(MOVES.slam.windup).toBeGreaterThan(MOVES.swingLeft.windup * 2);
  });

  it('strikes three times in a row, the last one much later', () => {
    const { w, steps, begin } = hall(5);
    const b = begin();
    w.player.place(b.x, b.z + 2.4);
    let at = 0;
    const strikes: { id: string; t: number }[] = [];
    for (let i = 0; i < 60 * 14 && strikes.length < 3; i++) {
      at += STEP;
      for (const e of steps(STEP))
        if (e.type === 'strike' && e.attack.startsWith('hammer')) strikes.push({ id: e.attack, t: at });
    }
    expect(strikes.map((s) => s.id)).toEqual(['hammerRight', 'hammerLeft', 'hammerSlam']);
    const [a, c, d] = strikes.map((s) => s.t);
    expect(d - c).toBeGreaterThan((c - a) * 1.35);
  });

  it('never takes more than a third of the health with one blow', () => {
    // Somebody who has walked here through the whole mine, with what lies around there.
    const { w, steps, begin } = hall(3, {
      charLevel: 10,
      attributes: { strength: 5, vitality: 4, agility: 0, dexterity: 0, resistance: 0 },
      gear: firstGear(1, 4),
    });
    const b = begin();
    w.cheats.godMode = false;
    const { maxHealth } = w.player;
    let most = 0;
    for (let i = 0; i < 60; i++) {
      w.player.health = maxHealth;
      if (i === 20) wound(w, b, BOSS.phases[0] - 0.01);
      if (i === 40) wound(w, b, BOSS.phases[1] - 0.01);
      for (const e of steps(1)) if (e.type === 'playerHurt') most = Math.max(most, e.amount);
      if (w.player.state === 'dead') throw new Error('killed from full health within a second');
    }
    expect(most / maxHealth).toBeLessThan(0.36);
    expect(most).toBeGreaterThan(0);
  });

  /** Lets him do one move from here, and returns everything that happens. */
  const force = (b: Foreman, move: EnemyAttack): void => {
    b.enter('approach');
    b.attack = move;
    b.cooldown = 0;
  };
  const doing = (events: readonly SimEvent[], type: 'windup' | 'strike', id: string): boolean =>
    events.some((e) => e.type === type && e.attack === id);

  it('leaps after whoever keeps away, and lands where the mark was', () => {
    const { w, steps, begin } = hall();
    const b = begin();
    let leaps = 0;
    for (let i = 0; i < 24; i++) {
      // Always nine metres away.
      w.player.place(b.x > X ? b.x - 9 : b.x + 9, Z + 5);
      if (doing(steps(0.5), 'strike', 'bossLeap')) leaps++;
    }
    expect(leaps).toBeGreaterThan(0);

    w.player.place(X, Z + 4);
    b.x = b.px = X;
    b.z = b.pz = Z - 4;
    force(b, MOVES.leap);
    let goal = { x: 0, z: 0 };
    for (let i = 0; i < 60 * 3; i++) {
      const seen = steps(STEP);
      if (doing(seen, 'strike', 'bossLeap')) {
        goal = { ...b.goal };
        w.player.place(X, Z + 8.8);
      }
      if (types(seen).includes('land')) break;
    }
    expect(Math.hypot(b.x - goal.x, b.z - goal.z)).toBeLessThan(0.3);
  });

  it('sends a ring from where he lands, and a pillar keeps it away', () => {
    const { w, fight, steps } = hall();
    const [p] = fight.pillars;
    w.cheats.godMode = false;
    const ringHits = (dx: number, dz: number): boolean => {
      w.player.health = w.player.maxHealth;
      w.player.place(p.x + dx, p.z + dz);
      w.shocks.ring(w, p.x - 2, p.z, 10);
      return types(steps(2)).includes('playerHurt');
    };
    expect(ringHits(2, 0)).toBe(false);
    expect(ringHits(-2, 5)).toBe(true);
    // Slower than a running hero.
    expect(BOSS.ring.speed).toBeLessThan(PLAYER.runSpeed * 1.1);
  });

  it('pushes away whoever stands too close', () => {
    const { w, steps, begin } = hall();
    const b = begin();
    w.cheats.godMode = false;
    b.x = b.px = X;
    b.z = b.pz = Z - 4;
    w.player.place(X, Z - 2.1);
    force(b, MOVES.shove);
    // The first string of blows can begin with something else.
    const seen: SimEvent[] = [];
    for (let i = 0; i < 90 && !doing(seen, 'strike', 'haftShove'); i++) {
      if (b.attack?.id !== 'haftShove' && b.state === 'windup') force(b, MOVES.shove);
      seen.push(...steps(STEP));
    }
    const z = w.player.z;
    steps(0.5);
    expect(w.player.z - z).toBeGreaterThan(0.8);
  });

  it('makes room for himself after a lot of damage', () => {
    const { w, steps, begin } = hall();
    const b = begin();
    steps(9);
    b.enter('approach');
    b.cooldown = 1;
    w.player.place(b.x, b.z + 2);
    for (let i = 0; i < 4; i++) b.takeHit(w, b.maxHealth * 0.02, false, { ...HIT }, 0);
    const seen = steps(0.5);
    expect(doing(seen, 'windup', 'hop')).toBe(true);
    const next = steps(1.4);
    expect(Math.hypot(b.x - w.player.x, b.z - w.player.z)).toBeGreaterThan(3.5);
    expect(next.some((e) => e.type === 'windup')).toBe(true);
  });

  it('throws dynamite that can be knocked back at him', () => {
    const { w, steps, begin } = hall();
    const b = begin();
    b.x = b.px = X;
    b.z = b.pz = Z - 4;
    w.player.place(X, Z + 2);
    force(b, MOVES.hurl);
    const seen = steps(2);
    expect(seen.filter((e) => e.type === 'bombThrown').length).toBe(BOSS.bundles.count[0]);
    w.bombs.clear();
    w.bombs.throwAt(w, X, Z + 1.4, X, Z + 1.4);
    const [bomb] = w.bombs.list;
    steps(DYNAMITE.flight + 0.05);
    const before = b.health;
    b.x = b.px = X;
    b.z = b.pz = Z - 3;
    expect(w.bombs.strike(w, X, Z + 2, Math.PI, 2.5, -1, 1)).toBe(true);
    expect(bomb.returned).not.toBeNull();
    steps(0.6);
    expect(b.health).toBeLessThan(before);
  });

  it('calls the dead of his shift, who leave together with him', () => {
    const { w, fight, begin, steps } = hall();
    const b = begin();
    fight.callShift(w, 1);
    expect(w.enemies.filter((e) => e !== b && e.def.kind === 'rat').length).toBe(BOSS.shift.count[1]);
    for (let i = 0; i < 5; i++) fight.callShift(w, 1);
    expect(w.enemies.length).toBeLessThanOrEqual(1 + BOSS.shift.most);
    b.takeHit(w, 1e6, true, { ...HIT }, 0);
    steps(0.1);
    expect(w.enemies.every((e) => e.state === 'dead')).toBe(true);
  });

  it('turns at the wall and runs again in the last phase', () => {
    const { w, steps, begin } = hall();
    const b = begin();
    wound(w, b, BOSS.phases[0] - 0.01);
    steps(3);
    wound(w, b, BOSS.phases[1] - 0.01);
    const seen: SimEvent[] = [];
    for (let i = 0; i < 24; i++) {
      w.player.place(b.x > X ? X - 10 : X + 10, Z);
      seen.push(...steps(0.5));
    }
    expect(doing(seen, 'windup', 'chargeAgain')).toBe(true);
  });

  it('sends one line through the ground, later three, and pillars stop them', () => {
    const { w, fight, steps } = hall();
    const [p] = fight.pillars;
    const angle = Math.PI / 2;
    w.shocks.send(w, p.x - 4, p.z, angle, 10);
    w.player.place(p.x + 2, p.z);
    w.cheats.godMode = false;
    const seen = steps(1);
    expect(types(seen)).toContain('shockEnd');
    expect(types(seen)).not.toContain('playerHurt');
    w.shocks.send(w, p.x - 4, p.z + 2.6, angle, 10);
    w.player.place(p.x + 2, p.z + 2.6);
    expect(types(steps(1))).toContain('playerHurt');
  });

  it('roars between the phases and rings for the carts', () => {
    const { w, steps, begin } = hall();
    const b = begin();
    expect(b.phase).toBe(0);
    wound(w, b, BOSS.phases[0] - 0.01);
    const seen = steps(9);
    expect(b.phase).toBe(1);
    expect(seen).toContainEqual(expect.objectContaining({ type: 'boss', event: 'phase', phase: 1 }));
    expect(types(seen)).toContain('cartWarn');
    wound(w, b, BOSS.phases[1] - 0.01);
    const later = steps(9);
    expect(b.phase).toBe(2);
    expect(later).toContainEqual(expect.objectContaining({ type: 'windup', attack: 'charge' }));
  });

  it('keeps his carts in the tunnels until he rings', () => {
    const { w, steps } = hall();
    w.player.place(X, Z + 8);
    expect(types(steps(20))).not.toContain('cartWarn');
    expect(w.hazards.tracks.filter((t) => t.called)).toHaveLength(3);
  });

  it('is run over by his own cart', () => {
    const { w, steps, begin } = hall();
    const b = begin();
    b.cooldown = 99;
    const lane = w.hazards.tracks.findIndex((t) => t.called && Math.abs(t.rail.points[0].z - Z) < 0.1);
    expect(w.hazards.callCart(w, lane, 1)).toBe(true);
    expect(w.hazards.callCart(w, lane, 1)).toBe(false);
    b.x = b.px = X;
    b.z = b.pz = Z;
    w.player.place(X, Z + 2);
    b.cooldown = 99;
    const before = b.health;
    const seen = steps(CART.warn + 1.6);
    expect(seen).toContainEqual(expect.objectContaining({ type: 'boss', event: 'cart' }));
    expect(b.state).toBe('stagger');
    expect(before - b.health).toBeCloseTo(b.maxHealth * BOSS.crushed.cart, -1);
  });

  it('runs into a pillar: it breaks, he is dazed, and the ceiling comes down', () => {
    const { w, fight, steps, begin } = hall();
    const b = begin();
    wound(w, b, BOSS.phases[1] - 0.01);
    steps(3);
    wound(w, b, 0.3);
    const [p] = fight.pillars;
    // The player hides behind the pillar until he runs.
    const seen: SimEvent[] = [];
    for (let i = 0; i < 60 * 30 && p.standing; i++) {
      b.x = b.attack?.kind === 'charge' ? b.x : p.x;
      b.z = b.attack?.kind === 'charge' ? b.z : p.z + 7;
      w.player.place(p.x, p.z - 2);
      seen.push(...steps(STEP));
    }
    expect(p.standing).toBe(false);
    expect(types(seen)).toContain('pillar');
    expect(b.state).toBe('stagger');
    expect(field.distance(p.x, p.z)).toBeGreaterThan(0.5);
    expect(types(steps(3))).toContain('rockWarn');
  });

  it('takes more damage while he is dazed', () => {
    const { w, begin } = hall();
    const b = begin();
    b.freeze = 0;
    const lost = (): number => {
      const before = b.health;
      b.takeHit(w, 100, false, { ...HIT }, 0);
      return before - b.health;
    };
    const normal = lost();
    b.crushed(w, 'cart');
    expect(b.state).toBe('stagger');
    expect(lost()).toBeCloseTo(normal * BOSS.open, 0);
  });

  it('leaves scraps, cores, gold, the pattern for the next stage and the grave seal, which opens the way down', () => {
    const { w, fight, steps, begin } = hall();
    const b = begin();
    const gate = w.realm?.gates.find((g) => g.spot.boss === 'foreman');
    const gold = w.player.gold;
    w.player.place(b.x, b.z + 3);
    b.takeHit(w, 1e6, true, { ...HIT }, 0);
    const seen = steps(0.2);
    expect(seen).toContainEqual(expect.objectContaining({ type: 'boss', event: 'won' }));
    expect(w.player.kit.pattern).toBe(1);
    // His treasure falls together with him. The player stands aside.
    const fallen = steps(BOSS.spoils);
    expect(fallen).toContainEqual(expect.objectContaining({ type: 'pattern', tier: 2 }));
    expect(w.player.kit.pattern).toBe(2);
    const parts = (kind: string): number =>
      fallen.reduce((n, e) => n + (e.type === 'coins' && e.kind === kind ? e.amount : 0), 0);
    expect(parts('scrap')).toBeGreaterThanOrEqual(SPILL.boss.scraps[0]);
    expect(parts('core')).toBe(SPILL.boss.cores);
    expect(parts('gold')).toBeGreaterThan(50);
    steps(BOSS.outro + 0.5);
    expect(field.distance(X, Z + 9.9)).toBeGreaterThan(0.5);
    expect(fight.sealLies).toBe(true);
    // Without the seal the last gate stays shut.
    w.player.place(X, Z - 7.7);
    expect(steps(0.4, { interact: true })).toContainEqual(
      expect.objectContaining({ type: 'sealed', boss: 'foreman' }),
    );
    w.player.place(fight.seal.x + 1, fight.seal.z);
    expect(types(steps(0.4, { interact: true }))).toContain('graveSeal');
    expect(fight.record.taken).toBe(true);
    w.player.place(X, Z - 7.7);
    steps(0.4, { interact: true });
    expect(gate?.done).toBe(true);
    expect(w.player.gold).toBeGreaterThanOrEqual(gold);
  });

  it('starts from the beginning after a death, with a whole hall', () => {
    const { w, fight, steps, begin } = hall();
    const b = begin();
    wound(w, b, 0.5);
    fight.breakPillar(w, 1, 0);
    expect(fight.pillars[1].standing).toBe(false);
    w.player.state = 'dead';
    w.realm?.wakeUp(w);
    expect(fight.phase).toBe('wait');
    expect(w.enemies).not.toContain(b);
    expect(fight.pillars.every((p) => p.standing)).toBe(true);
    const again = begin();
    expect(again).not.toBe(b);
    expect(again.health).toBe(again.maxHealth);
    expect(fight.record.tries).toBe(2);
    steps(0.1);
  });

  it('waits again when the hero suddenly disappears from the fight', () => {
    const { w, fight, steps, begin } = hall();
    begin();
    w.realm?.abandon(w);
    w.player.place(20, 20);
    steps(0.5);
    expect(fight.phase).toBe('wait');
    expect(w.fighting).toBe(false);
    // And the fight can be won afterwards.
    begin().takeHit(w, 1e6, true, { ...HIT }, 0);
    w.step(idleInput());
    expect(fight.phase).toBe('won');
  });

  it('stays dead in a saved game, and the seal still lies there', () => {
    const { w, begin, steps } = hall();
    begin().takeHit(w, 1e6, true, { ...HIT }, 0);
    steps(3);
    const saved = w.realm?.snapshot(w);
    if (!saved) throw new Error('no snapshot');
    expect(saved.bosses.foreman).toMatchObject({ tries: 1, won: true, taken: false });
    const next = hall(3, saved);
    expect(next.fight.phase).toBe('won');
    next.w.player.place(X, Z + 0.5);
    next.steps(1);
    expect(next.fight.body).toBeNull();
    expect(next.fight.sealLies).toBe(true);
  });
});
