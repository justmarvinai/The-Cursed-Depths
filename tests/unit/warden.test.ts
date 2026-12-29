import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../src/content/balance.ts';
import { ENEMIES, type EnemyAttack, MIN_WARNING } from '../../src/content/enemies.ts';
import { STAGE } from '../../src/content/realm.ts';
import { WARDEN_MOVES as MOVES, WARDEN, WARDEN_STRINGS } from '../../src/content/warden.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { idleInput } from '../../src/sim/core/input.ts';
import { FrostWarden } from '../../src/sim/entities/warden.ts';
import type { BossFight } from '../../src/sim/realm/bossFight.ts';
import { openLevel } from '../../src/sim/realm/layers.ts';
import { newRun, type RunState } from '../../src/sim/realm/state.ts';
import { STEP, World } from '../../src/sim/world.ts';
import { plain } from './helpers.ts';

const den = openLevel(3, STAGE.frost, 10);
const { map, field } = den;
const LIGHT = { weight: 'light', poise: 10, knockback: 0, guardBreak: false } as const;
const HEAVY = { weight: 'heavy', poise: 40, knockback: 2, guardBreak: true } as const;

interface Lake {
  w: World;
  fight: BossFight;
  middle: { x: number; z: number };
  steps(seconds: number, input?: Partial<ReturnType<typeof idleInput>>): SimEvent[];
  /** Skips to the moment she attacks for the first time. */
  begin(): FrostWarden;
}

function lake(seed = 3, change: Partial<RunState> = {}): Lake {
  const w = new World(seed, map, field, {
    ...newRun(seed, false, den),
    ...change,
  });
  plain(w);
  const fight = w.realm?.bosses[0];
  if (!fight) throw new Error('no boss');
  w.cheats.godMode = true;
  const [x0, z0, x1, z1] = fight.spot.hall;
  const middle = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
  const steps: Lake['steps'] = (seconds, input = {}) => {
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
    middle,
    steps,
    begin: () => {
      w.player.place(middle.x, z1 - 1.4);
      steps(WARDEN.intro + 0.1);
      if (!(fight.body instanceof FrostWarden)) throw new Error('nobody there');
      return fight.body;
    },
  };
}
const types = (list: readonly SimEvent[]): string[] => list.map((e) => e.type);
/** Leaves her with this share of her health. */
const wound = (w: World, b: FrostWarden, share: number): void => {
  b.takeHit(w, b.health - b.maxHealth * share, false, { ...LIGHT, poise: 0 }, b.facing, 'status');
};
/** Lets her do exactly this next. */
const order = (l: Lake, b: FrostWarden, a: EnemyAttack): SimEvent[] => {
  b.enter('approach');
  b.attack = a;
  b.cooldown = 0;
  const seen: SimEvent[] = [];
  for (let i = 0; i < 120 && (b.state as string) === 'approach'; i++) seen.push(...l.steps(STEP));
  return seen;
};
/** Straight into the second or third phase. */
const rouse = (l: Lake, b: FrostWarden, phase: number): void => {
  wound(l.w, b, WARDEN.phases[phase - 1] - 0.02);
  for (let i = 0; i < 900 && b.phase < phase; i++) l.steps(STEP);
  for (let i = 0; i < 300 && b.attack === MOVES.vow; i++) l.steps(STEP);
};

describe('the Frost Warden', () => {
  it('waits, then the bars close and the fight begins', () => {
    const l = lake();
    const b = l.begin();
    expect(l.fight.phase).toBe('fight');
    expect(b.shield).toBe(true);
    expect(l.w.realm?.threatened(l.w)).toBe(true);
    expect(field.distance(l.fight.spot.bars[0][0], l.fight.spot.bars[0][1])).toBeLessThan(0.5);
  });

  it('warns before every move, and longer before the heavy ones', () => {
    for (const a of ENEMIES.frostWarden.attacks) {
      if (a.kind === 'hop') continue;
      expect(a.windup, a.id).toBeGreaterThanOrEqual(a.heavy ? MIN_WARNING.heavy : MIN_WARNING.light);
    }
  });

  it('never takes more than a third of the health with one blow', () => {
    const l = lake();
    const b = l.begin();
    const most = Math.max(...ENEMIES.frostWarden.attacks.map((a) => a.damage)) * b.damage;
    // Travellers arrive here with 370 to 550 health, and armour that holds off almost half.
    expect((most * 0.6) / 370).toBeLessThan(0.35);
  });

  it('uses every string of every phase only with moves that exist', () => {
    for (const [i, strings] of WARDEN_STRINGS.entries())
      for (const s of strings) {
        expect([MOVES.thrust, MOVES.sweep]).toContain(s[0]);
        if (i === 0) expect(s.at(-1)).toBe(MOVES.lunge);
      }
  });

  describe('shield', () => {
    it('stops light blows from the front, but not from behind', () => {
      const l = lake();
      const b = l.begin();
      b.enter('approach');
      const { health } = b;
      expect(b.takeHit(l.w, 50, false, LIGHT, b.facing + Math.PI)).toBe(false);
      expect(b.health).toBe(health);
      expect(b.takeHit(l.w, 50, false, LIGHT, b.facing)).toBe(true);
      expect(b.health).toBeLessThan(health);
    });

    it('gives way to a heavy blow and leaves her open', () => {
      const l = lake();
      const b = l.begin();
      b.enter('approach');
      expect(b.takeHit(l.w, 50, false, HEAVY, b.facing + Math.PI)).toBe(true);
      expect(b.state).toBe('stagger');
      expect(types(l.w.drainEvents())).toContain('guardBreak');
    });

    it('can only be broken for good now and then, but a heavy blow always gets through', () => {
      const l = lake();
      const b = l.begin();
      b.enter('approach');
      b.takeHit(l.w, 50, false, HEAVY, b.facing + Math.PI);
      l.steps(ENEMIES.frostWarden.guard ? ENEMIES.frostWarden.guard.broken + 0.2 : 2);
      b.enter('approach');
      const { health } = b;
      expect(b.takeHit(l.w, 50, false, HEAVY, b.facing + Math.PI)).toBe(true);
      expect(b.health).toBeLessThan(health);
      expect(b.state).not.toBe('stagger');
      expect(b.guarding).toBe(false);
      expect(b.takeHit(l.w, 20, false, LIGHT, b.facing + Math.PI)).toBe(true);
    });

    it('strikes back at whoever only hammers against it', () => {
      const l = lake();
      const b = l.begin();
      l.w.player.place(b.x, b.z + 2);
      b.enter('approach');
      b.cooldown = 5;
      l.steps(0.4);
      for (let i = 0; i < WARDEN.shield.patience; i++) b.takeHit(l.w, 10, false, LIGHT, b.facing + Math.PI);
      expect(l.steps(0.3)).toContainEqual(expect.objectContaining({ type: 'windup', attack: 'wardenBash' }));
    });
  });

  describe('lance', () => {
    it('breaks a pillar and leaves her dazed', () => {
      const l = lake();
      const b = l.begin();
      const q = l.fight.pillars[4];
      // The player hides behind the pillar.
      Object.assign(b, { x: q.x - 5, z: q.z, facing: Math.PI / 2 });
      l.w.player.place(q.x + 1.6, q.z);
      const { health } = b;
      order(l, b, MOVES.lance);
      const seen = l.steps(2.2);
      expect(types(seen)).toContain('pillar');
      expect(q.standing).toBe(false);
      expect(b.health).toBeLessThan(health);
      expect(seen).toContainEqual(expect.objectContaining({ type: 'stagger' }));
      expect(types(seen)).not.toContain('playerHurt');
    });

    it('comes back once more in the second phase', () => {
      const l = lake();
      const b = l.begin();
      rouse(l, b, 1);
      Object.assign(b, { x: l.middle.x - 5, z: l.middle.z });
      l.w.player.place(l.middle.x + 2, l.middle.z);
      order(l, b, MOVES.lance);
      const seen = l.steps(3.4);
      expect(seen).toContainEqual(expect.objectContaining({ type: 'windup', attack: 'wardenLanceAgain' }));
    });
  });

  describe('blizzard', () => {
    it('blows the snow away: from now on everybody slides', () => {
      const l = lake();
      const b = l.begin();
      expect(l.w.onIce(l.middle.x, l.middle.z)).toBe(false);
      rouse(l, b, 1);
      expect(b.phase).toBe(1);
      expect(l.w.onIce(l.middle.x, l.middle.z)).toBe(true);
    });

    /** She stands in the middle, the player in this direction and distance. */
    const facing = (l: Lake, b: FrostWarden, x: number, z: number): void => {
      Object.assign(b, { x: l.middle.x, z: l.middle.z, facing: Math.atan2(x, z) });
      l.w.player.place(l.middle.x + x, l.middle.z + z);
    };

    it('sweeps the lake with a beam that hurts in the open', () => {
      const l = lake();
      const b = l.begin();
      rouse(l, b, 1);
      l.w.cheats.godMode = false;
      l.w.player.health = 5000;
      facing(l, b, 1, 5.4);
      order(l, b, MOVES.beam);
      // Standing still, so the wall of cold runs right through.
      const seen = l.steps(5);
      expect(types(seen)).toContain('playerHurt');
    });

    it('does not reach behind a pillar, but the pillar falls', () => {
      const l = lake();
      const b = l.begin();
      rouse(l, b, 1);
      l.w.cheats.godMode = false;
      l.w.player.health = 5000;
      const q = l.fight.pillars[1];
      Object.assign(b, { x: l.middle.x + 1, z: l.middle.z });
      const [dx, dz] = [q.x - b.x, q.z - b.z];
      const far = Math.hypot(dx, dz);
      b.facing = Math.atan2(dx, dz);
      l.w.player.place(q.x + (dx / far) * 1.15, q.z + (dz / far) * 1.15);
      order(l, b, MOVES.beam);
      const seen = l.steps(MOVES.beam.windup + MOVES.beam.active);
      expect(seen.filter((e) => e.type === 'playerHurt')).toHaveLength(0);
      expect(q.standing).toBe(false);
      // Those where nobody hides only get cracks the first time.
      const others = l.fight.pillars.filter((o) => o !== q);
      expect(others.every((o) => o.standing)).toBe(true);
      expect(others.some((o) => o.cracked)).toBe(true);
    });

    it('pushes with the storm, but not behind a pillar', () => {
      const drift = (sheltered: boolean): number => {
        const l = lake();
        const b = l.begin();
        rouse(l, b, 1);
        Object.assign(b, { x: l.middle.x + 11, z: l.middle.z });
        b.cooldown = 99;
        const q = l.fight.pillars[0];
        const [x, z] = sheltered ? [q.x + 1.2, q.z] : [q.x + 1.2, q.z + 3];
        l.w.player.place(x, z);
        l.w.cold.blow(l.w, Math.PI / 2, WARDEN.gale.speed, 1);
        l.steps(1);
        return l.w.player.x - x;
      };
      expect(drift(false)).toBeGreaterThan(1.2);
      expect(drift(true)).toBeLessThan(0.3);
    });
  });

  describe('shattered', () => {
    it('throws the shield away and is hurt more', () => {
      const l = lake();
      const b = l.begin();
      rouse(l, b, 1);
      rouse(l, b, 2);
      expect(b.phase).toBe(2);
      expect(b.shield).toBe(false);
      b.enter('approach');
      expect(b.guarding).toBe(false);
      const { health } = b;
      b.takeHit(l.w, 100, false, { ...LIGHT, poise: 0 }, b.facing + Math.PI);
      expect(health - b.health).toBeCloseTo(100 * WARDEN.shield.bare);
    });

    it('lands with cracks that run away in all directions', () => {
      const l = lake();
      const b = l.begin();
      rouse(l, b, 1);
      rouse(l, b, 2);
      l.w.player.place(l.middle.x, l.middle.z + 4);
      Object.assign(b, { x: l.middle.x, z: l.middle.z - 3 });
      order(l, b, MOVES.leap);
      expect(types(l.steps(1.4)).filter((t) => t === 'shock').length).toBeGreaterThanOrEqual(
        WARDEN.landing.lines,
      );
    });
  });

  it('makes the lake whole again when the player falls', () => {
    const l = lake();
    const b = l.begin();
    rouse(l, b, 1);
    l.fight.breakPillar(l.w, 2, 0);
    l.w.cheats.godMode = false;
    l.w.player.takeHit(l.w, 9e9, 0, true);
    l.steps(1);
    l.w.realm?.wakeUp(l.w);
    l.steps(0.2);
    expect(l.fight.phase).toBe('wait');
    expect(l.fight.pillars.every((q) => q.standing)).toBe(true);
    expect(l.w.onIce(l.middle.x, l.middle.z)).toBe(false);
    expect(l.fight.body?.phase ?? 0).toBe(0);
  });

  it('leaves the pattern for the next stage, gold and her grave seal', () => {
    const l = lake();
    const b = l.begin();
    b.takeHit(l.w, 9e9, false, LIGHT, b.facing);
    const seen = l.steps(WARDEN.outro + 1);
    expect(seen).toContainEqual(expect.objectContaining({ type: 'boss', event: 'won', boss: 'warden' }));
    expect(seen).toContainEqual(expect.objectContaining({ type: 'pattern', tier: STAGE.frost + 1 }));
    expect(l.fight.record.won).toBe(true);
    expect(l.fight.sealLies).toBe(true);
    // The snow does not come back.
    const again = new World(1, map, field, {
      ...newRun(1, false, den),
      bosses: { warden: l.fight.record },
    });
    expect(again.onIce(l.middle.x, l.middle.z)).toBe(true);
    expect(PLAYER.radius).toBeGreaterThan(0);
  });
});
