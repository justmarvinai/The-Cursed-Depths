import { describe, expect, it } from 'vitest';
import { Remarks } from '../../src/app/remarks.ts';
import { Throat } from '../../src/audio/throat.ts';
import { REMARK, REMARK_RULES } from '../../src/content/remarks.ts';
import { REMARKS, type RemarkId } from '../../src/content/text/remarks.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { openLevel } from '../../src/sim/realm/layers.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { World } from '../../src/sim/world.ts';
import { memory } from './helpers.ts';

const STEP = 1 / 60;
const start = openLevel(3, 1, 1);
const levelWorld = (): World => new World(3, start.map, start.field, newRun(3, false, start));
/** Lets time pass without the game doing anything, and collects what is said. */
const listen = (r: Remarks, world: Parameters<Remarks['update']>[0], seconds: number, room = 'plenty') => {
  const said: { id: RemarkId; text: string; at: number }[] = [];
  for (let t = 0; t < seconds; t += STEP) {
    const s = r.update(world, STEP, room as 'plenty');
    if (s) said.push({ ...s, at: t });
  }
  return said;
};
const always = () => 0;

describe('remarks of the hero', () => {
  const world = levelWorld();

  it('says something about the place first, and then keeps quiet for a while', () => {
    const r = new Remarks(memory(), always);
    const said = listen(r, world, 7);
    expect(said.map((s) => s.id)).toEqual(['mine']);
    r.think('stronger');
    // Nothing comes before the pause is over, and it does not wait for that long either.
    expect(listen(r, world, REMARK.pause[0] / 2)).toHaveLength(0);
  });

  it('says urgent things at once, but never while somebody else speaks', () => {
    const r = new Remarks(memory(), always);
    listen(r, world, 8);
    r.think('wet');
    expect(listen(r, world, 0.5, 'none')).toHaveLength(0);
    expect(listen(r, world, 0.4, 'little').map((s) => s.id)).toEqual(['wet']);
    r.think('wet');
    expect(listen(r, world, 3), 'the same thing again').toHaveLength(0);
  });

  it('never says the same line twice in a row, not even in the next game', () => {
    const storage = memory();
    const seen: string[] = [];
    for (let i = 0; i < 9; i++) {
      const r = new Remarks(storage, always);
      r.think('fallen');
      seen.push(...listen(r, world, 6).flatMap((s) => (s.id === 'fallen' ? [s.text] : [])));
    }
    expect(seen).toHaveLength(9);
    seen.forEach((text, i) => {
      if (i > 0) expect(text).not.toBe(seen[i - 1]);
    });
    expect(new Set(seen).size).toBe(REMARKS.fallen.length);
  });

  it('is quiet when somebody has switched it off', () => {
    const r = new Remarks(memory(), always);
    r.on = false;
    r.think('wet');
    expect(listen(r, world, 40)).toHaveLength(0);
  });

  it.each(Object.keys(REMARKS) as RemarkId[])('%s: short lines, several of them, and a rule', (id) => {
    expect(REMARK_RULES[id], id).toBeDefined();
    expect(REMARKS[id].length).toBeGreaterThanOrEqual(2);
    for (const line of REMARKS[id]) expect(line.length, line).toBeLessThan(76);
  });
});

describe('voice of the hero', () => {
  const world = levelWorld();
  const hear = (events: { e: SimEvent; at: number }[], random = always) => {
    const throat = new Throat(random);
    const heard: string[] = [];
    for (const { e, at } of events) {
      world.time = at;
      throat.handle(e, world, (name) => heard.push(name));
    }
    return heard;
  };
  const swing = (attack: string, weight: 'light' | 'heavy' = 'light'): SimEvent => ({
    ...{ type: 'swing', attack, weight, x: 0, z: 0, facing: 0 },
  });

  it('shouts with the last blow and with the heavy one, and only now and then with the others', () => {
    expect(hear([{ e: swing('finisher'), at: 1 }])).toEqual(['heroCombo']);
    expect(hear([{ e: swing('heavy', 'heavy'), at: 1 }])).toEqual(['heroHeavy']);
    expect(hear([{ e: swing('slash'), at: 1 }], () => 0.9)).toEqual([]);
  });

  it('is never louder than one sound at a time, but a wound is always heard', () => {
    const hurt: SimEvent = {
      ...{ type: 'playerHurt', amount: 40, x: 0, z: 0, angle: 0, heavy: true, killed: false },
    };
    expect(
      hear([
        { e: swing('slash'), at: 1 },
        { e: swing('slash'), at: 1.2 },
      ]),
    ).toEqual(['heroStrike']);
    expect(
      hear([
        { e: swing('finisher'), at: 1 },
        { e: hurt, at: 1.1 },
      ]),
    ).toEqual(['heroCombo', 'heroPain']);
  });
});
