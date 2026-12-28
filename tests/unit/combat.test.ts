import { describe, expect, it } from 'vitest';
import { DASH, PLAYER } from '../../src/content/balance.ts';
import { ENEMIES } from '../../src/content/enemies.ts';
import { LONGSWORD } from '../../src/content/weapons.ts';
import { emptyWorld, press, run } from './helpers.ts';

const stand = (w: ReturnType<typeof emptyWorld>, dz: number, dx = 0) => {
  const e = w.spawn('miner', w.player.x + dx, w.player.z + dz);
  e.state = 'approach';
  e.cooldown = 99;
  return e;
};

describe('dash', () => {
  it('covers the distance from the design in the given time', () => {
    const w = emptyWorld();
    w.player.x = -6;
    press(w, { moveX: 1, dash: true });
    run(w, DASH.duration - 1 / 60);
    expect(w.player.x + 6).toBeGreaterThan(DASH.distance - 0.12);
    expect(w.player.x + 6).toBeLessThan(DASH.distance + 0.12);
  });

  it('protects for exactly its invulnerable time', () => {
    const w = emptyWorld();
    press(w, { moveX: 1, dash: true });
    run(w, DASH.invulnerable - 2 / 60);
    expect(w.player.takeHit(w, 10, 0, false)).toBe(false);
    run(w, 3 / 60);
    expect(w.player.takeHit(w, 10, 0, false)).toBe(true);
    expect(w.player.health).toBe(PLAYER.maxHealth - 10);
  });

  it('cannot be repeated before the cooldown ends, counted from its start', () => {
    const w = emptyWorld();
    press(w, { dash: true });
    run(w, DASH.cooldown - 0.25);
    press(w, { dash: true });
    expect(w.player.state).toBe('free');
    run(w, 0.3);
    press(w, { dash: true });
    expect(w.player.state).toBe('dash');
  });

  it('interrupts an attack at any moment and resets the combo', () => {
    const w = emptyWorld();
    press(w, { attack: true });
    expect(w.player.state).toBe('attack');
    press(w, { dash: true });
    expect(w.player.state).toBe('dash');
    expect(w.player.comboIndex).toBe(0);
  });

  it('remembers an attack pressed at any moment of the dash', () => {
    for (let wait = 0; wait <= 11; wait++)
      for (const button of ['attack', 'heavy'] as const) {
        const w = emptyWorld();
        press(w, { moveX: 1, dash: true, [button]: wait === 0 });
        if (wait > 0) {
          run(w, (wait - 1) / 60);
          press(w, { [button]: true });
        }
        const swings = run(w, 0.8).filter((e) => e.type === 'swing');
        expect(swings.length, `${button} after ${wait} steps`).toBe(1);
      }
  });

  it('cancels an attack that was queued before it', () => {
    const w = emptyWorld();
    press(w, { attack: true });
    run(w, 0.05);
    press(w, { attack: true });
    press(w, { moveX: 1, dash: true });
    expect(run(w, 0.8).filter((e) => e.type === 'swing').length).toBe(0);
  });

  it('never passes through walls', () => {
    const w = emptyWorld();
    for (let i = 0; i < 40; i++) {
      w.player.dashCooldown = 0;
      press(w, { moveX: Math.sin(i), moveZ: Math.cos(i), dash: true });
      run(w, 0.25, { moveX: Math.sin(i), moveZ: Math.cos(i) });
      expect(w.field.distance(w.player.x, w.player.z)).toBeGreaterThan(PLAYER.radius - 0.06);
    }
  });
});

describe('combo', () => {
  it('chains three attacks with quick clicks', () => {
    const w = emptyWorld();
    const ids: string[] = [];
    for (let i = 0; i < 80; i++) {
      press(w, { attack: i % 8 === 0 });
      for (const e of w.drainEvents()) if (e.type === 'swing') ids.push(e.attack);
    }
    expect(ids.slice(0, 4)).toEqual(['slash', 'backslash', 'finisher', 'slash']);
  });

  it('plays the whole combo again and again while the button is held', () => {
    const w = emptyWorld();
    press(w, { attack: true, holdAttack: true });
    const names = run(w, 2.6, { holdAttack: true }).flatMap((e) => (e.type === 'swing' ? [e.attack] : []));
    expect(names.slice(0, 6)).toEqual(['slash', 'backslash', 'finisher', 'slash', 'backslash', 'finisher']);
  });

  it('answers a normal click with exactly one attack', () => {
    const w = emptyWorld();
    press(w, { attack: true, holdAttack: true });
    // A click keeps the button down for about a tenth of a second.
    const held = run(w, 0.12, { holdAttack: true });
    const swings = [...held, ...run(w, 1)].filter((e) => e.type === 'swing');
    expect(swings.length).toBe(1);
  });

  it('does not stop the player: attacks happen while walking', () => {
    const walked = (input: Parameters<typeof press>[1]) => {
      const w = emptyWorld();
      w.player.x = -7;
      run(w, 0.2, { moveX: 1 });
      const from = w.player.x;
      let slowest = 9;
      for (let i = 0; i < 90; i++) {
        const before = w.player.x;
        press(w, { moveX: 1, ...input });
        slowest = Math.min(slowest, (w.player.x - before) * 60);
      }
      return { far: w.player.x - from, slowest };
    };
    const free = walked({});
    const fighting = walked({ holdAttack: true });
    expect(fighting.far).toBeGreaterThan(free.far * 0.72);
    expect(fighting.slowest).toBeGreaterThan(PLAYER.runSpeed * 0.6);
  });

  it('keeps the feet still when no direction is pressed, apart from the step forward', () => {
    const w = emptyWorld();
    press(w, { attack: true });
    const z = w.player.z;
    run(w, 0.8);
    expect(w.player.z - z).toBeCloseTo(LONGSWORD.combo[0].lunge, 1);
  });

  it('starts over after a long pause', () => {
    const w = emptyWorld();
    press(w, { attack: true });
    const first = LONGSWORD.combo[0];
    run(w, first.windup + first.active + first.recovery + LONGSWORD.comboReset + 0.1);
    press(w, { attack: true });
    expect(w.player.attack?.id).toBe('slash');
  });

  it('remembers an early click', () => {
    const w = emptyWorld();
    press(w, { attack: true });
    const a = LONGSWORD.combo[0];
    run(w, a.windup + a.active + a.recovery * a.chainAt - 0.1);
    press(w, { attack: true });
    run(w, 0.12);
    expect(w.player.attack?.id).toBe('backslash');
  });

  it('hits each enemy once per swing, and only in front', () => {
    const w = emptyWorld();
    const front = stand(w, 1.6);
    const behind = stand(w, -1.8);
    press(w, { attack: true });
    const hits = run(w, 0.4).filter((e) => e.type === 'hit');
    expect(hits).toHaveLength(1);
    expect(front.health).toBeLessThan(front.maxHealth);
    expect(behind.health).toBe(behind.maxHealth);
  });

  it('freezes only the two fighters', () => {
    const w = emptyWorld();
    const target = stand(w, 1.6);
    const other = stand(w, -4);
    press(w, { attack: true });
    let frozen = 0;
    for (let i = 0; i < 30; i++) {
      press(w, {});
      if (w.player.freeze > 0) {
        frozen++;
        expect(target.freeze).toBeGreaterThan(-0.02);
        expect(other.freeze).toBe(0);
      }
    }
    expect(frozen).toBeGreaterThan(0);
  });

  it('kills a miner with about one full combo', () => {
    let hits = 0;
    for (let seed = 0; seed < 20; seed++) {
      const w = emptyWorld(seed);
      const e = stand(w, 1.7);
      for (let i = 0; i < 240 && e.health > 0; i++) {
        press(w, { attack: i % 6 === 0, aimX: e.x, aimZ: e.z });
        hits += w.drainEvents().filter((x) => x.type === 'hit').length;
      }
      expect(e.health).toBeLessThanOrEqual(0);
    }
    expect(hits / 20).toBeGreaterThan(2.4);
    expect(hits / 20).toBeLessThan(4.2);
  });
});

describe('heavy attack', () => {
  it('hits several enemies and pushes them away', () => {
    const w = emptyWorld();
    const a = stand(w, 1.8, -0.9);
    const b = stand(w, 1.8, 0.9);
    const before = Math.hypot(a.x - w.player.x, a.z - w.player.z);
    press(w, { heavy: true });
    const hits = run(w, 0.9).filter((e) => e.type === 'hit');
    expect(hits).toHaveLength(2);
    expect(b.health).toBeLessThan(b.maxHealth * 0.6);
    expect(Math.hypot(a.x - w.player.x, a.z - w.player.z)).toBeGreaterThan(before + 0.4);
  });
});

describe('enemies', () => {
  it('always warn before they strike', () => {
    for (const def of Object.values(ENEMIES))
      for (const a of def.attacks) {
        // A step to the side hurts nobody.
        if (a.kind === 'hop' && a.damage === 0) continue;
        expect(a.windup, a.id).toBeGreaterThanOrEqual(a.heavy ? 0.7 : 0.35);
      }
  });

  it('never attack with more than three at once in the first level', () => {
    const w = emptyWorld(5);
    w.cheats.godMode = true;
    for (let i = 0; i < 8; i++) w.spawn(i % 2 ? 'miner' : 'rat', Math.sin(i) * 3.4, 1 + Math.cos(i) * 3.4);
    let attacks = 0;
    for (let i = 0; i < 60 * 25; i++) {
      press(w, {});
      const busy = w.enemies.filter((e) => e.state === 'windup' || e.state === 'attack').length;
      expect(busy).toBeLessThanOrEqual(3);
      attacks += w.drainEvents().filter((e) => e.type === 'strike').length;
    }
    expect(attacks).toBeGreaterThan(10);
  });

  it('reach the player around obstacles', () => {
    const w = emptyWorld(3);
    w.cheats.godMode = true;
    // The mine cart stands between the two.
    w.player.x = 4.4;
    w.player.z = -0.6;
    const e = w.spawn('miner', 4.8, -4.6);
    run(w, 8);
    expect(Math.hypot(e.x - w.player.x, e.z - w.player.z)).toBeLessThan(4.2);
  });

  it('can be interrupted by breaking their poise', () => {
    const w = emptyWorld();
    const e = stand(w, 1.7);
    e.state = 'windup';
    e.attack = ENEMIES.miner.attacks[0];
    e.t = 0;
    press(w, { heavy: true });
    const events = run(w, 0.6);
    expect(events.some((x) => x.type === 'stagger' || (x.type === 'hit' && x.killed))).toBe(true);
    expect(events.some((x) => x.type === 'playerHurt')).toBe(false);
  });

  it('cannot be stopped by light hits once committed, but by a heavy one', () => {
    for (const heavy of [false, true]) {
      const w = emptyWorld();
      const e = stand(w, 1.7);
      e.health = 500;
      e.state = 'windup';
      e.attack = ENEMIES.miner.attacks[0];
      e.windup = e.attack.windup;
      e.t = e.windup * 0.5;
      e.takeHit(w, 10, false, heavy ? LONGSWORD.heavy : LONGSWORD.combo[0], 0);
      e.takeHit(w, 10, false, heavy ? LONGSWORD.heavy : LONGSWORD.combo[1], 0);
      expect(e.state).toBe(heavy ? 'stagger' : 'windup');
    }
  });

  it('do not hurt a player who stepped out of the danger zone', () => {
    const w = emptyWorld();
    const e = stand(w, 1.5);
    e.state = 'windup';
    e.attack = ENEMIES.miner.attacks[0];
    e.t = 0;
    e.facing = Math.PI;
    run(w, 0.6);
    press(w, { moveX: 1, dash: true });
    expect(run(w, 0.6).some((x) => x.type === 'playerHurt')).toBe(false);
  });
});

describe('player damage', () => {
  it('gives a short mercy window after a hit', () => {
    const w = emptyWorld();
    expect(w.player.takeHit(w, 10, 0, false)).toBe(true);
    expect(w.player.takeHit(w, 10, 0, false)).toBe(false);
    run(w, PLAYER.mercyTime + 0.1);
    expect(w.player.takeHit(w, 10, 0, false)).toBe(true);
  });

  it('ends the run at zero health', () => {
    const w = emptyWorld();
    w.player.takeHit(w, 500, 0, true);
    const events = run(w, 0.1);
    expect(w.player.state).toBe('dead');
    expect(events.some((e) => e.type === 'playerHurt' && e.killed)).toBe(true);
  });
});
