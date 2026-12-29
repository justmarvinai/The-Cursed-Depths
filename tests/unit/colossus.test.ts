import { describe, expect, it } from 'vitest';
import { COLOSSUS, COLOSSUS_STRINGS, COLOSSUS_MOVES as MOVES } from '../../src/content/colossus.ts';
import { ENEMIES, type EnemyAttack, MIN_WARNING } from '../../src/content/enemies.ts';
import { STAGE } from '../../src/content/realm.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { idleInput } from '../../src/sim/core/input.ts';
import { Colossus } from '../../src/sim/entities/colossus.ts';
import type { BossFight } from '../../src/sim/realm/bossFight.ts';
import { openLevel } from '../../src/sim/realm/layers.ts';
import { newRun, type RunState } from '../../src/sim/realm/state.ts';
import { TIDE_GRID } from '../../src/sim/room/tide.ts';
import { STEP, World } from '../../src/sim/world.ts';
import { plain } from './helpers.ts';

const den = openLevel(3, STAGE.lava, 10);
const { map, field } = den;
const LIGHT = { weight: 'light', poise: 10, knockback: 0, guardBreak: false } as const;
const HEAVY = { weight: 'heavy', poise: 40, knockback: 2, guardBreak: true } as const;

interface Lake {
  w: World;
  fight: BossFight;
  middle: { x: number; z: number };
  steps(seconds: number, input?: Partial<ReturnType<typeof idleInput>>): SimEvent[];
  /** Skips to the moment it attacks for the first time. */
  begin(): Colossus;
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
      steps(COLOSSUS.intro + 0.1);
      if (!(fight.body instanceof Colossus)) throw new Error('nobody there');
      return fight.body;
    },
  };
}
const wound = (w: World, b: Colossus, share: number): void => {
  b.hurt(w, b.health - b.maxHealth * share, 0, false);
};
/** Lets it do exactly this now, with nothing before and nothing after. */
const order = (l: Lake, b: Colossus, a: EnemyAttack): void => {
  l.w.heat.clear();
  for (const h of b.hands) h.go('rest', 0);
  const inside = b as unknown as {
    startWindup(w: World, a: EnemyAttack): void;
    series: EnemyAttack[];
    until: object;
  };
  inside.series.length = 0;
  inside.startWindup(l.w, a);
  // And none of the big ones on its own.
  Object.assign(inside.until, { tide: 99, wall: 99, nova: 99 });
};
/** Straight into the second or third phase. */
const rouse = (l: Lake, b: Colossus, phase: number): void => {
  for (let i = b.phase; i < phase; i++) {
    wound(l.w, b, COLOSSUS.phases[i] - 0.02);
    for (let k = 0; k < 1500 && b.phase <= i; k++) l.steps(STEP);
    for (let k = 0; k < 300 && b.attack === MOVES.cry; k++) l.steps(STEP);
  }
};
const hits = (list: readonly SimEvent[]): number => list.filter((e) => e.type === 'playerHurt').length;

describe('the Flame Colossus', () => {
  it('waits in its lake, then the bars close and the fight begins', () => {
    const l = lake();
    const b = l.begin();
    expect(l.fight.phase).toBe('fight');
    expect(b.hands).toHaveLength(2);
    expect(field.lavaDistance(b.x, b.z)).toBeGreaterThan(1);
    expect(field.distance(l.fight.spot.bars[0][0], l.fight.spot.bars[0][1])).toBeLessThan(0.5);
    // Nobody can walk around the platform.
    const [x0, z0, x1, z1] = l.fight.spot.hall;
    for (const [x, z] of [
      [x0 - 0.9, l.middle.z],
      [x1 + 0.9, l.middle.z],
      [l.middle.x, z0 - 0.9],
    ])
      expect(field.lavaDistance(x, z), `${x}/${z}`).toBeGreaterThan(0.2);
    for (const [x, z] of [
      [x0 + 1.5, z0 + 2.5],
      [x1 - 1.5, z1 - 2.5],
      [l.middle.x, z0 + 0.9],
    ])
      expect(field.dry(x, z), `${x}/${z}`).toBeGreaterThan(0.1);
  });

  // Feedback after 0.11.2: at the entrance nothing could ever hit the hero.
  it('throws lava at whoever hides on the bridge, and announces every piece', () => {
    const l = lake();
    l.begin();
    const { fight, w } = l;
    const [bx, bz] = fight.spot.bars[0];
    const south = fight.spot.hall[3];
    for (const x of [bx - 1.8, bx, bx + 1.8])
      for (const z of [south + 1.2, (south + bz) / 2, bz - 1.2]) {
        w.heat.clear();
        w.player.place(x, z);
        const events: SimEvent[] = [];
        for (let i = 0; i < 300; i++) {
          w.player.place(x, z);
          events.push(...l.steps(STEP));
        }
        expect(hits(events), `${x.toFixed(1)}/${z.toFixed(1)}`).toBeGreaterThan(2);
        const flying = events.filter((e) => e.type === 'lump');
        expect(flying.length).toBeGreaterThan(3);
        for (const e of flying) if (e.type === 'lump') expect(e.duration).toBeGreaterThan(0.8);
      }
  });

  it('leaves whoever only crosses the bridge alone', () => {
    const l = lake();
    l.begin();
    const { fight, w } = l;
    w.heat.clear();
    w.player.place(fight.spot.bars[0][0], fight.spot.hall[3] + 1);
    expect(l.steps(0.8).filter((e) => e.type === 'lump')).toHaveLength(0);
  });

  it('warns before every move, and longer before the heavy ones', () => {
    for (const a of ENEMIES.flameColossus.attacks)
      expect(a.windup, a.id).toBeGreaterThanOrEqual(a.heavy ? MIN_WARNING.heavy : MIN_WARNING.light);
  });

  it('never takes more than a third of the health with one blow', () => {
    const l = lake();
    const b = l.begin();
    const most = Math.max(...ENEMIES.flameColossus.attacks.map((a) => a.damage)) * b.damage;
    // Travellers arrive here with 305 to 460 health, and armour that holds off at least a third.
    expect((most * 0.62) / 305).toBeLessThan(0.35);
  });

  it('begins every string with a hand', () => {
    for (const strings of COLOSSUS_STRINGS)
      for (const s of strings) expect([MOVES.slam, MOVES.swipe]).toContain(s[0]);
  });

  describe('hands', () => {
    it('come down where the hero stands, and stay in the rock', () => {
      const l = lake();
      const b = l.begin();
      order(l, b, MOVES.slam);
      const seen = l.steps(MOVES.slam.windup + MOVES.slam.active + 0.05);
      expect(hits(seen)).toBe(1);
      const hand = b.hands.find((h) => h.mode === 'stuck');
      if (!hand) throw new Error('no hand in the rock');
      expect(hand.targetable).toBe(true);
      expect(b.targetable).toBe(false);
    });

    it('miss whoever walks away in time', () => {
      const l = lake();
      const b = l.begin();
      order(l, b, MOVES.slam);
      const seen = l.steps(MOVES.slam.windup * 0.74);
      seen.push(...l.steps(0.7, { moveX: 1 }));
      expect(hits(seen)).toBe(0);
    });

    it('hurt the giant when somebody hits them', () => {
      const l = lake();
      const b = l.begin();
      order(l, b, MOVES.slam);
      l.steps(MOVES.slam.windup + MOVES.slam.active + 0.05);
      const [hand] = b.hands.filter((h) => h.mode === 'stuck');
      const { health } = b;
      hand.takeHit(l.w, 100, false, LIGHT, 0);
      expect(b.health).toBe(health - 100);
      expect(hand.state).not.toBe('dead');
      // Its body is out of reach.
      expect(b.takeHit(l.w, 100, false, LIGHT, 0)).toBe(false);
    });

    it('leave a print full of lava behind', () => {
      const l = lake();
      const b = l.begin();
      order(l, b, MOVES.slam);
      l.steps(MOVES.slam.windup + MOVES.slam.active + COLOSSUS.hand.stuck[0] + 0.1);
      expect(l.w.heat.fires.some((f) => f.pool)).toBe(true);
    });

    it('bring it down when they have had enough', () => {
      const l = lake();
      const b = l.begin();
      order(l, b, MOVES.slam);
      l.steps(MOVES.slam.windup + MOVES.slam.active + 0.05);
      const [hand] = b.hands.filter((h) => h.mode === 'stuck');
      hand.takeHit(l.w, b.maxHealth * COLOSSUS.hand.bears[0] + 1, false, LIGHT, 0);
      expect(b.open).toBe(true);
      l.steps(1);
      expect(b.targetable).toBe(true);
      // Its chest lies on the platform now.
      expect(b.z + b.radius).toBeGreaterThan(l.fight.spot.hall[1] + 1);
      const { health } = b;
      b.takeHit(l.w, 100, false, LIGHT, 0);
      expect(health - b.health).toBeCloseTo(100 * COLOSSUS.open, 3);
      l.steps(COLOSSUS.fallen[0] + 1);
      expect(b.open).toBe(false);
      expect(b.targetable).toBe(false);
    });

    it('wipe over the whole platform, once for everybody', () => {
      const l = lake();
      const b = l.begin();
      for (const x of [-9, 0, 9]) {
        l.w.player.place(l.middle.x + x, l.middle.z);
        order(l, b, MOVES.swipe);
        const seen = l.steps(MOVES.swipe.windup + MOVES.swipe.active + 0.1);
        expect(hits(seen), `x ${x}`).toBe(1);
      }
      l.w.player.place(l.middle.x, l.middle.z);
      order(l, b, MOVES.swipe);
      const seen = l.steps(MOVES.swipe.windup * 0.7);
      seen.push(...l.steps(1.2, { moveZ: 1 }));
      expect(hits(seen)).toBe(0);
    });
  });

  describe('lake', () => {
    it('always leaves dry ground, and shows long before what will drown', () => {
      for (const list of COLOSSUS.tide.patterns)
        for (const parts of list) {
          const dry = TIDE_GRID.cols * TIDE_GRID.rows - parts.length;
          expect(dry).toBeGreaterThanOrEqual(3);
          expect(new Set(parts).size).toBe(parts.length);
        }
      expect(COLOSSUS.tide.warn).toBeGreaterThan(1.8);
    });

    it('burns whoever stands in it, and nobody else', () => {
      const l = lake();
      const b = l.begin();
      rouse(l, b, 1);
      const { tide } = l.w.heat;
      l.w.cheats.godMode = false;
      l.w.player.place(l.middle.x, l.middle.z);
      order(l, b, MOVES.tide);
      l.steps(MOVES.tide.windup + 0.1);
      expect(tide.flood?.state).toBe('warn');
      const wet = tide.flood?.wet.indexOf(true) ?? 0;
      const dry = Colossus.dryPart(l.w, l.middle.x, l.middle.z);
      if (!dry) throw new Error('everything drowns');
      const [x0, z0, x1, z1] = l.fight.spot.hall;
      const [pw, pd] = [(x1 - x0) / TIDE_GRID.cols, (z1 - z0) / TIDE_GRID.rows];
      const sea = {
        x: x0 + ((wet % TIDE_GRID.cols) + 0.5) * pw,
        z: z0 + (Math.floor(wet / TIDE_GRID.cols) + 0.5) * pd,
      };
      expect(tide.marked(sea.x, sea.z)).toBe(true);
      expect(tide.marked(dry.x, dry.z)).toBe(false);
      expect(tide.covers(sea.x, sea.z)).toBe(false);
      l.steps(COLOSSUS.tide.warn);
      expect(tide.covers(sea.x, sea.z)).toBe(true);
      expect(l.w.heat.molten(l.w, sea.x, sea.z)).toBe(true);
      expect(l.w.heat.molten(l.w, dry.x, dry.z)).toBe(false);
    });

    it('sends walls of fire with holes in them', () => {
      const l = lake();
      const b = l.begin();
      rouse(l, b, 1);
      const cross = (hole: boolean): number => {
        order(l, b, MOVES.wall);
        const seen = l.steps(MOVES.wall.windup + 0.05);
        const [w] = l.w.heat.tide.walls;
        expect(w.holes).toHaveLength(COLOSSUS.wall.holes);
        const x = hole ? w.holes[0] : (w.holes[0] + w.holes[1]) / 2;
        // Only the first wall counts here.
        for (let i = 0; i < 400 && l.w.heat.tide.walls.includes(w); i++) {
          l.w.player.place(x, l.middle.z);
          seen.push(...l.steps(STEP));
          l.w.heat.tide.walls.length = l.w.heat.tide.walls.includes(w) ? 1 : 0;
        }
        return hits(seen);
      };
      expect(cross(true)).toBe(0);
      expect(cross(false)).toBe(1);
    });
  });

  describe('end', () => {
    it('burns everybody close to it, then lies there with open cores', () => {
      const l = lake();
      const b = l.begin();
      rouse(l, b, 2);
      expect(b.phase).toBe(2);
      l.w.player.place(b.x, l.fight.spot.hall[1] + 2);
      order(l, b, MOVES.nova);
      expect(hits(l.steps(MOVES.nova.windup + 0.3))).toBe(1);
      // Far away in the south it is safe.
      l.w.player.place(b.x, l.fight.spot.hall[3] - 0.8);
      order(l, b, MOVES.nova);
      expect(hits(l.steps(MOVES.nova.windup + 0.3))).toBe(0);
      l.steps(1);
      expect(b.open).toBe(true);
      expect(b.targetable).toBe(true);
    });

    it('loses its cores to heavy blows, and the last one ends the fight', () => {
      const l = lake();
      const b = l.begin();
      rouse(l, b, 2);
      const seen: SimEvent[] = [];
      for (let i = 0; i < 3; i++) {
        l.w.player.place(b.x, l.fight.spot.hall[3] - 0.8);
        order(l, b, MOVES.nova);
        l.steps(MOVES.nova.windup + 1.6);
        expect(b.open, `round ${i}`).toBe(true);
        l.w.player.place(b.x + (i - 1) * COLOSSUS.core.apart, b.z + 2.6);
        b.takeHit(l.w, 20, false, LIGHT, 0);
        expect(b.cores.filter((c) => c)).toHaveLength(3 - i);
        b.takeHit(l.w, 20, false, HEAVY, 0);
        expect(b.cores.filter((c) => c)).toHaveLength(2 - i);
        // A whirl of hammers touches many times, but every fall costs only one core.
        if (i < 2) b.takeHit(l.w, 20, false, HEAVY, 0);
        expect(b.cores.filter((c) => c)).toHaveLength(2 - i);
        seen.push(...l.steps(COLOSSUS.spent));
      }
      expect(b.state).toBe('dead');
      expect(seen.filter((e) => e.type === 'coreOut')).toHaveLength(3);
    });

    it('can fall to a blade, which hits the hands and the body at once', () => {
      const l = lake();
      const b = l.begin();
      rouse(l, b, 2);
      l.w.player.place(b.x, l.fight.spot.hall[3] - 0.8);
      order(l, b, MOVES.nova);
      l.steps(MOVES.nova.windup + 1.6);
      expect(b.open).toBe(true);
      l.w.player.place(b.x, l.fight.spot.hall[1] + 1.2);
      b.health = 1;
      l.w.step({ ...idleInput(), attack: true, aimX: b.x, aimZ: b.z });
      l.steps(0.6);
      expect(b.state).toBe('dead');
      expect(l.w.enemies.some((e) => e.def.kind === 'colossusHand')).toBe(false);
    });

    it('can fall while the whole platform burns', () => {
      const l = lake();
      const b = l.begin();
      rouse(l, b, 2);
      l.w.player.place(b.x, l.fight.spot.hall[3] - 0.8);
      order(l, b, MOVES.nova);
      l.steps(MOVES.nova.windup + 1.6);
      // Fires of the hero, like those of the Ashwalkers. The list of them is emptied when a boss falls.
      for (let i = 0; i < 6; i++)
        l.w.heat.kindle(l.w, b.x + i - 3, b.z, { radius: 4, lasts: 9 }, { own: 50 });
      b.health = 1;
      l.steps(1.5);
      expect(b.state).toBe('dead');
      expect(l.fight.phase).toBe('won');
    });

    it('turns the lake into stone, and leaves its seal on the platform', () => {
      const l = lake();
      const b = l.begin();
      const bar = l.fight.spot.bars[0];
      expect(field.lavaDistance(b.x, b.z)).toBeGreaterThan(1);
      b.hurt(l.w, b.health + 1, 0, true);
      expect(b.state).toBe('dead');
      l.steps(COLOSSUS.outro + COLOSSUS.spoils + 1);
      expect(l.fight.phase).toBe('won');
      expect(field.lavaDistance(l.middle.x, l.fight.spot.z)).toBeLessThan(-1);
      expect(field.distance(bar[0], bar[1])).toBeGreaterThan(0.5);
      expect(l.w.enemies.some((e) => e.def.kind === 'colossusHand')).toBe(false);
      // Whoever comes back later finds cold stone.
      const again = lake(4, {
        bosses: {
          flameColossus: { time: 100, tries: 1, won: true, paid: true, taken: true },
        },
      });
      again.steps(0.1);
      expect(field.lavaDistance(l.middle.x, l.fight.spot.z)).toBeLessThan(-1);
      const fresh = lake(5);
      fresh.steps(0.1);
      expect(field.lavaDistance(l.middle.x, l.fight.spot.z)).toBeGreaterThan(1);
    });
  });

  it('begins again from the start when the hero has died', () => {
    const l = lake();
    const b = l.begin();
    rouse(l, b, 1);
    order(l, b, MOVES.tide);
    l.steps(1);
    l.w.cheats.godMode = false;
    l.w.player.takeHit(l.w, 1e6, 0, true, {});
    l.steps(4);
    l.w.realm?.wakeUp(l.w);
    l.steps(1);
    expect(l.fight.phase).toBe('wait');
    expect(l.w.heat.tide.flood).toBeNull();
    expect(l.w.enemies.filter((e) => e.def.kind === 'colossusHand').length).toBeLessThanOrEqual(2);
  });

  it.each([1, 2, 3, 4])('fights on and on without getting stuck (seed %i)', (seed) => {
    const l = lake(seed);
    const b = l.begin();
    const seen = new Set<string>();
    for (const phase of [0, 1, 2]) {
      rouse(l, b, phase);
      for (let i = 0; i < 45; i++) {
        const list = l.steps(1, { moveX: Math.sin(i * 1.7), moveZ: Math.cos(i * 1.1) });
        for (const e of list) if (e.type === 'windup') seen.add(e.attack);
        l.w.player.place(
          Math.min(Math.max(l.w.player.x, l.fight.spot.hall[0] + 1), l.fight.spot.hall[2] - 1),
          Math.min(Math.max(l.w.player.z, l.fight.spot.hall[1] + 2), l.fight.spot.hall[3] - 1),
        );
      }
    }
    for (const a of [MOVES.slam, MOVES.swipe, MOVES.rain, MOVES.spit, MOVES.tide, MOVES.wall, MOVES.nova])
      expect(seen, a.id).toContain(a.id);
    expect(l.w.enemies.length).toBeLessThan(8);
  });
});
