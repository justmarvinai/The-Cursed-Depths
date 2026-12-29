import { describe, expect, it } from 'vitest';
import { ANCIENT, ANCIENT_ROOT, ROOT_MOVES as MOVES, ROOT_STRINGS } from '../../src/content/ancientRoot.ts';
import { ENEMIES, type EnemyAttack, MIN_WARNING } from '../../src/content/enemies.ts';
import { STAGE } from '../../src/content/realm.ts';
import { angleOf, dirX, dirZ } from '../../src/shared/math.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { idleInput } from '../../src/sim/core/input.ts';
import { AncientRoot } from '../../src/sim/entities/ancientRoot.ts';
import type { BossFight } from '../../src/sim/realm/bossFight.ts';
import { openLevel } from '../../src/sim/realm/layers.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { STEP, World } from '../../src/sim/world.ts';
import { plain } from './helpers.ts';

const den = openLevel(3, STAGE.jungle, 10);
const { map, field } = den;
const LIGHT = { weight: 'light', poise: 10, knockback: 0, guardBreak: false } as const;

interface Clearing {
  w: World;
  fight: BossFight;
  steps(seconds: number, input?: Partial<ReturnType<typeof idleInput>>): SimEvent[];
  /** Puts the hero there, in metres from the trunk. 0 is south. */
  stand(angle: number, far: number): void;
  /** Skips to the moment it attacks for the first time. */
  begin(): AncientRoot;
}

function clearing(seed = 3): Clearing {
  const w = plain(new World(seed, map, field, newRun(seed, false, den)));
  const fight = w.realm?.bosses[0];
  if (!fight) throw new Error('no boss');
  w.cheats.godMode = true;
  const steps: Clearing['steps'] = (seconds, input = {}) => {
    const out: SimEvent[] = [];
    for (let i = 0; i < Math.round(seconds / STEP); i++) {
      w.step({ ...idleInput(), aimX: w.player.x, aimZ: w.player.z - 5, ...input });
      out.push(...w.drainEvents());
    }
    return out;
  };
  const stand = (angle: number, far: number): void =>
    w.player.place(fight.spot.x + dirX(angle) * far, fight.spot.z + dirZ(angle) * far);
  return {
    w,
    fight,
    steps,
    stand,
    begin: () => {
      stand(0, 10);
      steps(4.1);
      if (!(fight.body instanceof AncientRoot)) throw new Error('nobody there');
      return fight.body;
    },
  };
}

interface Inside {
  startWindup(w: World, a: EnemyAttack): void;
  series: EnemyAttack[];
  cooldown: number;
}
/** Lets it do exactly this now, with nothing before and nothing after. */
const order = (c: Clearing, b: AncientRoot, a: EnemyAttack): void => {
  const inside = b as unknown as Inside;
  inside.series.length = 0;
  b.arm.out = false;
  inside.startWindup(c.w, a);
  inside.series.length = 0;
};
const rest = (b: AncientRoot): void => {
  const inside = b as unknown as Inside;
  inside.series.length = 0;
  inside.cooldown = 99;
};
/** Straight into the second or third phase. */
const wound = (c: Clearing, b: AncientRoot, share: number): SimEvent[] => {
  b.health = b.maxHealth * share;
  (b as unknown as Inside).cooldown = 0;
  const seen: SimEvent[] = [];
  for (let i = 0; i < 40 && b.phase < (share > 0.34 ? 1 : 2); i++) seen.push(...c.steps(0.25));
  return seen;
};

describe('the Ancient Root', () => {
  it('announces every attack that hurts', () => {
    for (const a of [...ANCIENT_ROOT.attacks, ...ROOT_STRINGS.flat(2)]) {
      if (a.damage === 0) continue;
      // The lines on the ground announce the walls, not the tree itself.
      if (a.kind === 'rootWalls') {
        expect(ANCIENT.walls.warn).toBeGreaterThanOrEqual(MIN_WARNING.heavy);
        continue;
      }
      const least = MIN_WARNING[a.heavy ? 'heavy' : 'light'];
      // What follows in a series may come faster, but never without a warning.
      expect(a.windup, a.id).toBeGreaterThanOrEqual(least * 0.99);
    }
    expect(ENEMIES.ancientRoot).toBe(ANCIENT_ROOT);
  });

  it('wakes up when the hero enters the clearing, and stays where it is', () => {
    const c = clearing();
    const b = c.begin();
    c.steps(6);
    expect([b.x, b.z]).toEqual([c.fight.spot.x, c.fight.spot.z]);
    expect(b.phase).toBe(0);
    expect(b.nodes).toHaveLength(3);
    expect(b.clubs).toHaveLength(2);
  });

  it('is not moved by the crowd at its feet, nor by the hardest blow', () => {
    const c = clearing();
    const b = c.begin();
    const [x, z] = [b.x, b.z];
    for (let i = 0; i < 12; i++) c.w.spawn('thornling', b.x + dirX(i / 2) * 2, b.z + dirZ(i / 2) * 2);
    c.stand(0, 2);
    c.steps(1.5);
    b.takeHit(c.w, 100, false, { weight: 'heavy', poise: 90, knockback: 14, guardBreak: true }, 1);
    c.steps(1.5);
    expect([b.x, b.z]).toEqual([x, z]);
  });

  it('lets a root fall on the hero. The root lies there for a while, and striking it hurts the tree', () => {
    const c = clearing();
    const b = c.begin();
    c.stand(0.6, 7);
    order(c, b, MOVES.fall);
    const club = b.clubs.find((r) => r.mode === 'aim');
    expect(club).toBeDefined();
    const seen = c.steps(b.windup + MOVES.fall.active + 0.05);
    rest(b);
    expect(seen.some((e) => e.type === 'club' && e.phase === 'land')).toBe(true);
    expect(club?.mode).toBe('lies');
    const before = b.health;
    club?.takeHit(c.w, 40, false, LIGHT, 0);
    expect(b.health).toBeLessThan(before);
    c.steps(ANCIENT.fall.lies[0] + ANCIENT.fall.lifts + 0.3);
    expect(club?.mode).toBe('rest');
  });

  it('hits nobody who leaves the place in time', () => {
    const c = clearing();
    const b = c.begin();
    c.w.cheats.godMode = false;
    c.w.player.heal(c.w, 9999);
    c.stand(0, 7);
    order(c, b, MOVES.fall);
    c.steps(b.windup * 0.97);
    c.stand(0.9, 9);
    const before = c.w.player.health;
    c.steps(MOVES.fall.active + 0.1);
    rest(b);
    expect(c.w.player.health).toBe(before);
  });

  it.each([2, 7])('wipes its arm over somebody %i metres away, and a dash gets through it', (far) => {
    const passes = (dash: boolean): number => {
      const c = clearing();
      const b = c.begin();
      c.stand(0, 3 + far);
      order(c, b, MOVES.sweep);
      let hits = 0;
      let dashed = false;
      for (let t = 0; t < 4 && (b.state === 'windup' || b.state === 'attack'); t += STEP) {
        const p = c.w.player;
        const near = Math.abs(
          Math.atan2(
            Math.sin(angleOf(p.x - b.x, p.z - b.z) - b.arm.angle),
            Math.cos(angleOf(p.x - b.x, p.z - b.z) - b.arm.angle),
          ),
        );
        // Against the arm, as soon as it is close.
        const now = dash && !dashed && b.arm.out && near * (3 + far) < 1.5;
        if (now) dashed = true;
        const side = -b.arm.dir;
        const seen = c.steps(STEP, now ? { moveX: side, dash: true } : {});
        hits += seen.filter((e) => e.type === 'playerHurt').length;
        if (dashed) break;
      }
      if (dash) {
        const seen = c.steps(0.4);
        hits += seen.filter((e) => e.type === 'playerHurt').length;
      }
      return hits;
    };
    expect(passes(false)).toBeGreaterThan(0);
    expect(passes(true)).toBe(0);
  });

  it('closes its heart in the second phase until all three nodes are dead', () => {
    const c = clearing();
    const b = c.begin();
    c.stand(0.5, 8);
    wound(c, b, 0.6);
    expect(b.phase).toBe(1);
    for (let i = 0; i < 40 && !(b.closed && b.nodes.every((n) => n.mode === 'lies')); i++) c.steps(0.25);
    rest(b);
    expect(b.closed).toBe(true);
    expect(b.fences.every((f) => f.state === 'up')).toBe(true);
    const before = b.health;
    b.takeHit(c.w, 100, false, LIGHT, 0);
    expect(b.health).toBe(before);

    const gone: number[] = [];
    let open = false;
    for (const n of b.nodes) {
      n.health = 1;
      n.takeHit(c.w, 60, false, LIGHT, 0);
      for (const e of c.steps(STEP)) {
        if (e.type === 'nodeGone') gone.push(e.left);
        if (e.type === 'heart' && e.open) open = true;
      }
    }
    expect(gone).toEqual([2, 1, 0]);
    expect(open).toBe(true);
    expect(b.closed).toBe(false);
    expect(b.state).toBe('stagger');
    c.steps(1);
    expect(b.fences.every((f) => f.state !== 'up')).toBe(true);
    const wide = b.health;
    b.takeHit(c.w, 100, false, LIGHT, 0);
    expect(wide - b.health).toBeGreaterThan(90);
  });

  it('floods the clearing in the last phase, but never the ground around its trunk', () => {
    const c = clearing();
    const b = c.begin();
    c.stand(0.5, 8);
    wound(c, b, 0.3);
    expect(b.phase).toBe(2);
    order(c, b, MOVES.mire);
    const seen = c.steps(b.windup + MOVES.mire.active + 0.2);
    rest(b);
    expect(seen.some((e) => e.type === 'swamp' && e.rises)).toBe(true);
    c.steps(ANCIENT.mire.rises + 0.2);
    c.stand(0.5, ANCIENT.arena - 1);
    c.w.wild.tosses.length = 0;
    c.w.cheats.godMode = false;
    c.w.player.heal(c.w, 9999);
    c.steps(1.2);
    expect(c.w.player.venom.pending).toBeGreaterThan(0);
  });

  it('throws petals that a blade can strike out of the air', () => {
    const c = clearing();
    const b = c.begin();
    c.stand(0.5, 8);
    wound(c, b, 0.3);
    order(c, b, MOVES.petals);
    c.steps(b.windup + 1);
    rest(b);
    const [petal] = c.w.shots.list;
    expect(petal?.element).toBe('poison');
    const count = c.w.shots.list.length;
    c.w.shots.strike(c.w, petal.x, petal.z, 0, 1, -3.2, 3.2);
    expect(c.w.shots.list.length).toBeLessThan(count);
  });

  it('takes its walls along when it falls between them, or nobody would get out', () => {
    const c = clearing();
    const b = c.begin();
    c.stand(0.5, 8);
    wound(c, b, 0.6);
    for (let i = 0; i < 40 && !(b.closed && b.nodes.every((n) => n.mode === 'lies')); i++) c.steps(0.25);
    expect(b.fences.some((f) => f.state === 'up')).toBe(true);
    c.w.cheats.oneHitKills = true;
    b.nodes[0].takeHit(c.w, 99999, false, LIGHT, 0);
    c.steps(6);
    expect(c.fight.phase).toBe('won');
    expect(b.fences.every((f) => f.state === 'down')).toBe(true);
  });

  it('falls, opens the way, and leaves nothing behind that still hurts', () => {
    const c = clearing();
    const b = c.begin();
    c.stand(0.5, 8);
    wound(c, b, 0.3);
    rest(b);
    b.health = 1;
    b.takeHit(c.w, 500, false, LIGHT, 0);
    const seen = c.steps(10);
    expect(seen.some((e) => e.type === 'boss' && e.event === 'won')).toBe(true);
    expect(c.fight.record.won).toBe(true);
    expect(c.w.enemies).not.toContain(b);
    expect(c.w.enemies.filter((e) => e.def.kind === 'rootNode')).toHaveLength(0);
    c.w.cheats.godMode = false;
    c.w.player.heal(c.w, 9999);
    const before = c.w.player.health;
    c.stand(2, 9);
    c.steps(5);
    expect(c.w.player.health).toBeGreaterThanOrEqual(before);
  });
});
