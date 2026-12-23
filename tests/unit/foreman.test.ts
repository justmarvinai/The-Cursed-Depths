import { describe, expect, it } from 'vitest';
import { ENEMIES, MIN_WARNING } from '../../src/content/enemies.ts';
import { BOSS, MOVES } from '../../src/content/foreman.ts';
import { CART } from '../../src/content/hazards.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { idleInput } from '../../src/sim/core/input.ts';
import type { Foreman } from '../../src/sim/entities/foreman.ts';
import type { BossFight } from '../../src/sim/realm/bossFight.ts';
import { openOldMine } from '../../src/sim/realm/oldMine.ts';
import { newRun, type RunState } from '../../src/sim/realm/state.ts';
import { STEP, World } from '../../src/sim/world.ts';

const { map, field } = openOldMine();
const HIT = { weight: 'light', poise: 0, knockback: 0, guardBreak: false } as const;

interface Hall {
  w: World;
  fight: BossFight;
  steps(seconds: number, input?: Partial<ReturnType<typeof idleInput>>): SimEvent[];
  /** Skips to the moment he attacks for the first time. */
  begin(): Foreman;
}

function hall(seed = 3, run: Partial<RunState> = {}): Hall {
  const w = new World(seed, map, field, { ...newRun(seed, false, 'camp-foreman', 189, 119), ...run });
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
      if (!fight.body) throw new Error('nobody there');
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
    w.player.place(207, 112);
    steps(1);
    expect(fight.phase).toBe('wait');
    expect(fight.body?.state).toBe('idle');
    expect(fight.body?.targetable).toBe(false);
    w.player.place(207, 104.5);
    const seen = steps(0.2);
    expect(seen).toContainEqual(expect.objectContaining({ type: 'boss', event: 'start' }));
    expect(fight.record.tries).toBe(1);
    expect(field.distance(207, 113.9)).toBeLessThan(0.5);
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
    // Somebody who has walked here through the whole mine.
    const attributes = { strength: 4, vitality: 3, agility: 0, dexterity: 0, resistance: 0 };
    const { w, steps, begin } = hall(3, { charLevel: 8, attributes, upgrades: { blade: 3, armour: 3 } });
    const b = begin();
    w.cheats.godMode = false;
    const { maxHealth } = w.player;
    let most = 0;
    for (let i = 0; i < 40; i++) {
      w.player.health = maxHealth;
      if (i === 15) wound(w, b, BOSS.phases[0] - 0.01);
      if (i === 27) wound(w, b, BOSS.phases[1] - 0.01);
      for (const e of steps(1)) if (e.type === 'playerHurt') most = Math.max(most, e.amount);
      if (w.player.state === 'dead') throw new Error('killed from full health within a second');
    }
    expect(most / maxHealth).toBeLessThan(0.36);
    expect(most).toBeGreaterThan(0);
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
    w.player.place(207, 112);
    expect(types(steps(20))).not.toContain('cartWarn');
    expect(w.hazards.tracks.filter((t) => t.called)).toHaveLength(3);
  });

  it('is run over by his own cart', () => {
    const { w, steps, begin } = hall();
    const b = begin();
    b.cooldown = 99;
    const lane = w.hazards.tracks.findIndex((t) => t.called && Math.abs(t.rail.points[0].z - 104) < 0.1);
    expect(w.hazards.callCart(w, lane, 1)).toBe(true);
    expect(w.hazards.callCart(w, lane, 1)).toBe(false);
    b.x = b.px = 207;
    b.z = b.pz = 104;
    w.player.place(207, 106);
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

  it('leaves three pieces, gold and the grave seal, which opens the way down', () => {
    const { w, fight, steps, begin } = hall();
    const b = begin();
    const gate = w.realm?.gates.find((g) => g.spot.boss === 'foreman');
    const gold = w.player.gold;
    w.player.place(b.x, b.z + 3);
    b.takeHit(w, 1e6, true, { ...HIT }, 0);
    const seen = steps(0.2);
    expect(seen).toContainEqual(expect.objectContaining({ type: 'boss', event: 'won' }));
    expect(w.loot.list).toHaveLength(0);
    // His treasure falls together with him. The player stands aside.
    steps(BOSS.spoils);
    expect(w.loot.list).toHaveLength(3);
    for (const l of w.loot.list) expect(['rare', 'epic', 'legendary']).toContain(l.item.rarity);
    expect(w.loot.list.some((l) => l.item.unique === 'foremans-maul')).toBe(true);
    steps(BOSS.outro + 0.5);
    expect(field.distance(207, 113.9)).toBeGreaterThan(0.5);
    expect(fight.sealLies).toBe(true);
    const wanted = w.realm?.sealsLeft;
    expect(wanted).toBeDefined();
    // Without the seal the last gate stays shut.
    w.player.place(207, 96.3);
    expect(steps(0.4, { interact: true })).toContainEqual(
      expect.objectContaining({ type: 'sealed', boss: 'foreman' }),
    );
    w.player.place(fight.seal.x + 1, fight.seal.z);
    w.loot.list.length = 0;
    expect(types(steps(0.4, { interact: true }))).toContain('graveSeal');
    expect(fight.record.taken).toBe(true);
    w.player.place(207, 96.3);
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
    next.w.player.place(207, 104.5);
    next.steps(1);
    expect(next.fight.body).toBeNull();
    expect(next.fight.sealLies).toBe(true);
  });
});
