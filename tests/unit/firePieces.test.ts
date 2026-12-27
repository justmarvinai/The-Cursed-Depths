import { describe, expect, it } from 'vitest';
import { FIRE } from '../../src/content/fire.ts';
import type { UniqueId } from '../../src/content/items/types.ts';
import { POWERS } from '../../src/content/items/uniques.ts';
import { touchGold } from '../../src/sim/combat/firePowers.ts';
import { dummy, hits, press, run, wearing } from './helpers.ts';

/** What one light blow does to somebody right in front of the hero. */
const blow = (id: UniqueId | null, before: (w: ReturnType<typeof wearing>) => void = () => {}): number => {
  const w = wearing(id);
  dummy(w, 0, 1.6);
  before(w);
  press(w, { attack: true });
  return hits(run(w, 0.9))[0]?.amount ?? 0;
};

describe('unique pieces of the Lava Chambers', () => {
  it("Colossus' Fists: a heavy attack opens a line of lava that burns enemies, not the hero", () => {
    const w = wearing('colossus-fists');
    w.player.place(w.player.x, w.player.z - 4);
    const far = dummy(w, 0, 6);
    const beside = dummy(w, 3, 5);
    press(w, { heavy: true });
    const events = run(w, 2);
    const fires = events.filter((e) => e.type === 'fire');
    expect(fires).toHaveLength(POWERS.fists.count);
    expect(fires.every((f) => f.type === 'fire' && f.own)).toBe(true);
    expect(hits(events).some((h) => h.enemy === far.id)).toBe(true);
    expect(hits(events).some((h) => h.enemy === beside.id)).toBe(false);
    const { x, z } = w.player;
    w.player.place(x, z + 3);
    const before = w.player.health;
    run(w, 1);
    expect(w.player.health).toBe(before);
    // Light blows open nothing.
    expect(run(w, 0.8, { attack: true }).some((e) => e.type === 'fire')).toBe(false);
  });

  it('Salamander Hide: burning ground heals, and nothing sets the hero on fire', () => {
    const stand = (id: UniqueId | null): [number, boolean] => {
      const w = wearing(id);
      const p = w.player;
      p.health = p.maxHealth * 0.5;
      const before = p.health;
      w.heat.kindle(w, p.x, p.z, { radius: 1.5, lasts: 5 });
      run(w, FIRE.grows + FIRE.every * 3);
      return [p.health - before, p.blaze.left > 0];
    };
    const [healed, burns] = stand('salamander-hide');
    expect(healed).toBeGreaterThan(0);
    expect(burns).toBe(false);
    const [hurt, burning] = stand(null);
    expect(hurt).toBeLessThan(0);
    expect(burning).toBe(true);
  });

  it('Ember Twins: light hits leave embers, the last blow sets all of them off around the enemy', () => {
    const w = wearing('ember-twins');
    const e = dummy(w, 0, 1.2);
    const beside = dummy(w, 1.9, 1.8);
    press(w, { attack: true });
    run(w, 0.2);
    expect(e.embers).toBeGreaterThan(0);
    const events = run(w, 1.6, { attack: true });
    const bursts = events.filter((x) => x.type === 'emberBurst');
    expect(bursts.length).toBeGreaterThan(0);
    expect(bursts.every((b) => b.type === 'emberBurst' && b.count <= POWERS.twins.most)).toBe(true);
    // The other one is out of reach of the blades.
    expect(hits(events).some((h) => h.enemy === beside.id)).toBe(true);
  });

  it('Ember Twins: embers go out when nobody sets them off', () => {
    const w = wearing('ember-twins');
    const e = dummy(w, 0, 1.2);
    press(w, { attack: true });
    run(w, 0.4);
    expect(e.embers).toBeGreaterThan(0);
    run(w, POWERS.twins.lasts + 0.2);
    expect(e.embers).toBe(0);
  });

  it('Ashwalkers: a dash leaves fire that hurts only enemies', () => {
    const w = wearing('ashwalkers');
    const e = dummy(w, 1.8, 0);
    press(w, { dash: true, moveX: 1 });
    const events = run(w, 1);
    expect(events.filter((x) => x.type === 'fire').length).toBeGreaterThanOrEqual(2);
    expect(hits(events).some((h) => h.enemy === e.id)).toBe(true);
    expect(events.some((x) => x.type === 'playerHurt')).toBe(false);
    expect(run(w, 1, { moveX: -1 }).some((x) => x.type === 'fire')).toBe(false);
  });

  it('Crown of Cinders: the less health, the harder the blow', () => {
    const at = (share: number): number =>
      blow('crown-of-cinders', ({ player: p }) => {
        p.health = p.maxHealth * share;
      });
    // Whole numbers: a small blow cannot show it more exactly.
    expect(Math.abs(at(0.5) / at(1) - 1 - POWERS.crown.most / 2)).toBeLessThan(0.08);
    expect(at(0.02) / at(1)).toBeCloseTo(1 + POWERS.crown.most, 1);
  });

  it("Smelter's Ring: gold makes blows harder for a while", () => {
    const gold = blow('smelters-ring', (w) => touchGold(w, w.player));
    const without = blow('smelters-ring');
    // Whole numbers: a small blow cannot show it more exactly.
    expect(Math.abs(gold / without - 1 - POWERS.smelter.damage)).toBeLessThan(0.08);
    const late = blow('smelters-ring', (w) => {
      touchGold(w, w.player);
      run(w, POWERS.smelter.lasts + 0.1);
    });
    expect(late).toBe(without);
    expect(blow(null, (w) => touchGold(w, w.player))).toBe(blow(null));
  });

  it('Furnace Blade: a held heavy attack waits, and hits up to three times as hard', () => {
    const heavy = (hold: number): number => {
      const w = wearing('furnace-blade');
      const e = dummy(w, 0, 1.8);
      press(w, { heavy: true, holdHeavy: true });
      // The blade also sets things on fire, and that is not part of the blow.
      const struck = (seconds: number, holdHeavy: boolean) =>
        hits(run(w, seconds, { holdHeavy })).filter((h) => h.by === 'player');
      const early = struck(hold, true);
      if (hold > 1 && hold < 3) expect(early).toHaveLength(0);
      const all = [...early, ...struck(2, false)].filter((h) => h.enemy === e.id);
      expect(all).toHaveLength(1);
      return all[0].amount;
    };
    const short = heavy(0);
    expect(heavy(2.2) / short).toBeCloseTo(POWERS.furnace.most, 1);
    expect(heavy(1.4) / short).toBeGreaterThan(1.2);
    // Nobody can hold it for ever.
    expect(heavy(6) / short).toBeCloseTo(POWERS.furnace.most, 1);
  });

  it('Slag Greaves: standing still grows a crust that holds a share of a blow, walking breaks it', () => {
    const w = wearing('slag-greaves');
    const lost = (): number => {
      w.player.health = w.player.maxHealth;
      w.player.takeHit(w, 40, 0, false, {});
      return w.player.maxHealth - w.player.health;
    };
    run(w, 0.5, { moveX: 1 });
    const bare = lost();
    const events = run(w, POWERS.slag.grows + 0.9);
    expect(events.some((e) => e.type === 'slag' && e.up)).toBe(true);
    expect(lost() / bare).toBeCloseTo(1 - POWERS.slag.holds, 1);
    run(w, 1.2);
    const walk = run(w, POWERS.slag.breaks + 0.3, { moveX: -1 });
    expect(walk.some((e) => e.type === 'slag' && !e.up)).toBe(true);
    expect(w.player.slag).toBe(0);
  });
});
