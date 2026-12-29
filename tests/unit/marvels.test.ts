import { describe, expect, it } from 'vitest';
import type { MarvelSpot } from '../../src/content/map.ts';
import {
  BASIN,
  BUD,
  type BudKind,
  GAS,
  MARVEL_OF,
  MARVELS,
  type MarvelKind,
  MIRROR,
  OMEN_FROM,
  OMEN_OF,
  THIN_ICE,
} from '../../src/content/marvels.ts';
import { TEXT } from '../../src/content/text/en.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import type { Enemy } from '../../src/sim/entities/enemy.ts';
import type { Level } from '../../src/sim/realm/layers.ts';
import type { MarvelWhat } from '../../src/sim/realm/marvels.ts';
import type { World } from '../../src/sim/world.ts';
import { hasHeight } from '../../src/ui/promptHeight.ts';
import { hits, plain, press, run } from './helpers.ts';
import { enter, level, reach } from './levelChecks.ts';

/** The position of each stage by its look. */
const LAYER: Readonly<Record<number, number>> = { 1: 1, 4: 2, 2: 3, 3: 4, 5: 5 };
const HOME: Readonly<Record<MarvelKind, number>> = { gas: 1, bud: 2, ice: 3, basin: 4, mirror: 5 };
const what = (events: SimEvent[]): MarvelWhat[] =>
  events.flatMap((e) => (e.type === 'marvel' && e.what !== 'sings' && e.what !== 'calls' ? [e.what] : []));

function find(kind: MarvelKind, bud?: BudKind): { to: Level; spot: MarvelSpot } {
  for (const n of [2, 5, 7, 4])
    for (let seed = 3; seed < 6; seed++) {
      const to = level(HOME[kind], n, seed);
      const spot = to.realm.marvels.find((m) => m.kind === kind && (!bud || m.bud === bud));
      if (spot) return { to, spot };
    }
  throw new Error(`no ${kind}`);
}
/** The hero stands at such a place, and nobody else is there. */
function stand(kind: MarvelKind, bud?: BudKind): { w: World; spot: MarvelSpot } {
  const { to, spot } = find(kind, bud);
  const w = plain(enter(to));
  for (const p of w.realm?.packs ?? []) p.restore([]);
  const flat = kind === 'gas' || kind === 'ice';
  const a = (spot.turn * Math.PI) / 180;
  const far = kind === 'bud' ? 1.1 : 1.6;
  w.player.place(
    spot.x + (flat ? 0 : Math.sin(a) * far),
    spot.z + (flat ? 0 : Math.max(0.9, Math.cos(a)) * far),
  );
  run(w, 0.1);
  return { w, spot };
}
const foe = (w: World, x: number, z: number, health = 1000): Enemy => {
  const e = w.spawn('miner', x, z);
  e.enter('stagger');
  e.staggerFor = 99;
  Object.assign(e, { health, maxHealth: health });
  return e;
};

/** F, pressed once. */
const use = (w: World): SimEvent[] => {
  press(w, { interact: true });
  return run(w, 0.05);
};
/** How hard the first blow of a new combo is. */
const blow = (w: World): { damage: number; events: SimEvent[] } => {
  const events = run(w, 0.5, { attack: true });
  const [first] = hits(events);
  if (!first) throw new Error('missed');
  return { damage: first.amount, events };
};

describe('what only one stage has', () => {
  it('is something else in each of them, and the next one can already be seen near the end', () => {
    expect(new Set(Object.values(MARVEL_OF)).size).toBe(MARVELS.length);
    for (const [look, layer] of Object.entries(LAYER)) {
      const next = Object.entries(LAYER).find(([, l]) => l === layer + 1)?.[0];
      expect(OMEN_OF[Number(look)]).toBe(next ? MARVEL_OF[Number(next)] : undefined);
    }
    for (const kind of MARVELS) expect(TEXT.map).toHaveProperty(kind);
  });

  it.each([1, 2, 3, 4, 5].flatMap((layer) => Array.from({ length: 9 }, (_, i) => [layer, i + 1] as const)))(
    'stands in level %i.%i where everybody can reach it',
    (layer, n) => {
      const own = MARVELS.find((k) => HOME[k] === layer);
      for (const seed of [1, 5]) {
        const to = level(layer, n, seed);
        const { marvels, camps } = to.realm;
        const kinds = marvels.map((m) => m.kind);
        const name = `level ${layer}.${n}, seed ${seed}`;
        if (layer === 1 && n === 1) {
          expect(kinds, name).toEqual([]);
          continue;
        }
        expect(kinds, name).toContain(own);
        const others = kinds.filter((k) => k !== own);
        if (n < OMEN_FROM || layer === 5) expect(others, name).toEqual([]);
        else expect(others.length, name).toBeLessThanOrEqual(1);
        const can = reach(to, to.map.start, true);
        for (const m of marvels) {
          expect(can(m, 1.9), `${m.id} in ${name}`).toBe(true);
          // The first steps and every fire are safe ground.
          expect(Math.hypot(m.x - to.map.start[0], m.z - to.map.start[1])).toBeGreaterThan(m.r + 5);
          if (m.kind === 'gas')
            for (const c of camps) expect(Math.hypot(m.x - c.x, m.z - c.z), m.id).toBeGreaterThan(m.r);
          expect(!!m.bird).toBe(m.kind === 'gas');
          expect(!!m.bud).toBe(m.kind === 'bud');
        }
        expect(new Set(marvels.map((m) => m.id)).size).toBe(marvels.length);
      }
    },
  );

  it('hangs its words above itself', () => {
    for (const use of ['bud', 'basin', 'mirror'] as const) {
      expect(hasHeight(use), use).toBe(true);
      expect(TEXT.use).toHaveProperty(use);
    }
  });
});

describe('firedamp', () => {
  it('sleeps as long as nobody makes sparks, and the bird knows about it', () => {
    const { w } = stand('gas');
    const events = run(w, 4);
    expect(what(events)).toContain('panics');
    expect(what(events)).not.toContain('lit');
    w.realm?.strike(w, w.player.x, w.player.z, 0, 2, -1, 1, 'light', new Set());
    expect(what(run(w, 2))).not.toContain('lit');
  });

  it('a heavy blow lights it, and a moment later it tears everybody apart', () => {
    const { w, spot } = stand('gas');
    const near = foe(w, spot.x + 1, spot.z);
    const out = foe(w, spot.x + spot.r + 2.5, spot.z);
    w.realm?.marvels.strike(w, spot.x, spot.z);
    expect(what(run(w, GAS.fuse - 0.1))).toEqual(['lit']);
    expect(near.health).toBe(1000);
    expect(what(run(w, 0.2))).toContain('blows');
    expect(near.health).toBeLessThan(1000 * (1 - GAS.enemy * GAS.rim) + 1);
    expect(near.health).toBeGreaterThan(300);
    expect(out.health).toBe(1000);
    // Nothing kills a player who has more than 40 % of their health.
    const lost = 1 - w.player.health / w.player.maxHealth;
    expect(lost).toBeGreaterThan(0.05);
    expect(lost).toBeLessThan(0.35);
  });

  it('a hero who runs at once gets out of it', () => {
    const { w, spot } = stand('gas');
    const { player: p } = w;
    const a = [0, 1, 2, 3, 4, 5, 6, 7]
      .map((i) => (i * Math.PI) / 4)
      .find((b) => {
        for (let d = 0; d < spot.r + 1; d += 0.3)
          if (w.field.distance(spot.x + Math.sin(b) * d, spot.z + Math.cos(b) * d) < 0.5) return false;
        return true;
      });
    if (a === undefined) throw new Error('no way out');
    w.realm?.marvels.strike(w, spot.x, spot.z);
    run(w, 0.25);
    run(w, 0.1, { moveX: Math.sin(a), moveZ: Math.cos(a), dash: true });
    run(w, 1, { moveX: Math.sin(a), moveZ: Math.cos(a) });
    expect(p.health).toBe(p.maxHealth);
  });

  it('comes back after a while', () => {
    const { w, spot } = stand('gas');
    w.cheats.godMode = true;
    w.realm?.marvels.strike(w, spot.x, spot.z);
    run(w, GAS.fuse + 1);
    w.realm?.marvels.strike(w, spot.x, spot.z);
    expect(what(run(w, 3))).not.toContain('lit');
    expect(what(run(w, GAS.rests))).toContain('back');
    w.realm?.marvels.strike(w, spot.x, spot.z);
    expect(what(run(w, 0.1))).toContain('lit');
  });
});

describe('blood blossoms', () => {
  it('drink a little health, but never from somebody who has none to spare', () => {
    const { w } = stand('bud', 'thorns');
    const { player: p } = w;
    expect(w.realm?.near?.use).toBe('bud');
    p.health = p.maxHealth * 0.1;
    expect(what(use(w))).toEqual(['refuses']);
    p.health = p.maxHealth;
    expect(what(use(w))).toEqual(['drinks']);
    expect(p.health).toBeCloseTo(p.maxHealth - Math.round(p.maxHealth * BUD.costs), 0);
  });

  it('red ones shoot at enemies', () => {
    const { w, spot } = stand('bud', 'thorns');
    use(w);
    const e = foe(w, w.player.x, w.player.z + 0.8);
    const events = what(run(w, BUD.opens + 5));
    expect(events.filter((x) => x === 'shoots').length).toBeGreaterThan(8);
    expect(e.health).toBeLessThan(1000);
    expect(Math.hypot(e.x - spot.x, e.z - spot.z)).toBeLessThan(BUD.thorns.range);
    // Nobody left to shoot at
    e.health = 0;
    w.dismiss(() => true);
    run(w, 0.5);
    expect(what(run(w, 3))).not.toContain('shoots');
  });

  it('golden ones heal whoever stays, more than they took, and only once', () => {
    const { w } = stand('bud', 'nectar');
    const { player: p } = w;
    p.health = p.maxHealth * 0.5;
    use(w);
    const low = p.health;
    const events = run(w, BUD.opens + BUD.nectar.lasts + 0.5);
    expect(what(events)).toContain('wilts');
    expect(p.health - low).toBeGreaterThan(p.maxHealth * BUD.costs * 2.5);
    run(w, 60);
    expect(w.realm?.near?.use).not.toBe('bud');
  });

  it('violet ones put everybody to sleep who stands around them', () => {
    const { w, spot } = stand('bud', 'sleep');
    use(w);
    const e = w.spawn('miner', w.player.x + 0.5, w.player.z + 1);
    e.enter('approach');
    run(w, BUD.opens + 0.2);
    expect(Math.hypot(e.x - spot.x, e.z - spot.z)).toBeLessThan(BUD.sleep.radius);
    const { x, z } = e;
    const health = w.player.health;
    run(w, BUD.sleep.seconds - 1);
    expect(Math.hypot(e.x - x, e.z - z)).toBeLessThan(0.4);
    expect(w.player.health).toBe(health);
  });
});

describe('thin ice', () => {
  it('breaks under a heavy blow, freezes whoever stands on it and is cold for a while', () => {
    const { w, spot } = stand('ice');
    const e = foe(w, spot.x + 0.8, spot.z);
    const elite = w.spawn('miner', spot.x - 0.8, spot.z, { elite: 'swift' });
    Object.assign(elite, { health: 1000, maxHealth: 1000 });
    w.realm?.marvels.strike(w, spot.x, spot.z);
    expect(what(run(w, THIN_ICE.cracks - 0.1))).toEqual(['cracks']);
    expect(what(run(w, 0.2))).toEqual(['breaks']);
    expect(e.health).toBe(1000 * (1 - THIN_ICE.enemy));
    expect(e.status.frozen).toBeGreaterThan(1);
    expect(elite.status.frozen).toBe(0);
    expect(elite.health).toBe(1000 * (1 - THIN_ICE.elite));
    expect(w.player.health).toBeLessThan(w.player.maxHealth);
    expect(w.player.chill.value).toBeGreaterThan(0.4);
    w.dismiss(() => true);
    w.player.place(spot.x, spot.z + spot.r + 1.5);
    expect(what(run(w, THIN_ICE.open + THIN_ICE.closes + 0.2))).toEqual(['closes']);
    w.realm?.marvels.strike(w, spot.x, spot.z);
    expect(what(run(w, 0.1))).toEqual(['cracks']);
  });

  it('carries everybody who only walks', () => {
    const { w } = stand('ice');
    run(w, 0.4, { attack: true });
    expect(what(run(w, 3, { moveX: 0.3 }))).toEqual([]);
  });
});

describe('white-hot iron', () => {
  it('makes blows harder, sets enemies on fire, and costs a little health that never kills', () => {
    const { w } = stand('basin');
    const { player: p } = w;
    p.stats.critChance = 0;
    const { x, z } = p;
    const hit = (): number => {
      const e = foe(w, p.x, p.z + 1.5);
      // Two whole combos, so that no single lucky blow decides.
      const all = hits(run(w, 1.7, { attack: true }));
      hot = e.status.burn > 0;
      w.dismiss(() => true);
      run(w, 2);
      p.place(x, z);
      run(w, 0.05);
      return all.reduce((n, a) => n + a.amount, 0) / all.length;
    };
    let hot = false;
    const cold = hit();
    expect(hot).toBe(false);
    expect(w.realm?.near?.use).toBe('basin');
    expect(what(use(w))).toEqual(['dips']);
    expect(hit()).toBeGreaterThan(cold * (1 + BASIN.damage * 0.5));
    expect(hot).toBe(true);
    p.health = p.maxHealth;
    run(w, 5);
    expect(p.health / p.maxHealth).toBeCloseTo(1 - BASIN.costs * 5, 1);
    p.health = p.maxHealth * BASIN.least;
    expect(what(run(w, BASIN.lasts))).toContain('cools');
    expect(p.health).toBeGreaterThanOrEqual(p.maxHealth * BASIN.least - 1);
    expect(p.whiteHot).toBe(0);
  });
});

describe('the black mirror', () => {
  it('hides the hero from everybody, and the first blow comes out of nowhere', () => {
    const { w } = stand('mirror');
    const { player: p } = w;
    p.stats.critChance = 0;
    const e = w.spawn('miner', p.x + 0.6, p.z + 2.6);
    Object.assign(e, { health: 1000, maxHealth: 1000 });
    e.enter('approach');
    expect(what(use(w))).toEqual(['enters']);
    const health = p.health;
    run(w, 5);
    expect(p.health).toBe(health);
    expect(p.beyond).toBeGreaterThan(5);
    w.dismiss(() => true);
    foe(w, p.x, p.z + 1.4);
    const first = blow(w);
    expect(what(first.events)).toContain('leaves');
    expect(p.beyond).toBe(0);
    run(w, 3);
    expect(first.damage).toBeGreaterThan(blow(w).damage * (1 + MIRROR.strike * 0.7));
  });

  it('has lost souls behind it, and whoever finds all of them is thanked, once', () => {
    const { w } = stand('mirror');
    const { player: p, realm } = w;
    if (!realm) throw new Error('no realm');
    use(w);
    const souls = [...realm.marvels.souls];
    expect(souls.length).toBeGreaterThan(2);
    const before = p.shards;
    const heard: MarvelWhat[] = [];
    for (const s of souls) {
      expect(w.field.distance(s.x, s.z)).toBeGreaterThan(0.3);
      p.place(s.x, s.z);
      heard.push(...what(run(w, 0.05)));
    }
    expect(heard.filter((x) => x === 'soul')).toHaveLength(souls.length);
    expect(heard).toContain('whole');
    run(w, 3);
    expect(p.shards + w.pickups.length).toBeGreaterThan(before);
    run(w, MIRROR.lasts + MIRROR.rests + 1);
    const m = realm.marvels.list.find((o) => o.spot.kind === 'mirror');
    if (!m) throw new Error('no mirror');
    realm.marvels.use(w, m.spot.id);
    expect(p.beyond).toBeGreaterThan(0);
    expect(realm.marvels.souls).toHaveLength(0);
  });
});
