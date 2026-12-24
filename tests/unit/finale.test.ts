import { describe, expect, it } from 'vitest';
import { Finale } from '../../src/app/finale.ts';
import { fame, speech, tell } from '../../src/app/story.ts';
import { TEXT } from '../../src/content/text/en.ts';
import { ENDING_TEXT, VILLAGE_TEXT } from '../../src/content/text/village.ts';
import {
  FINALE,
  MORNING,
  NINE,
  PARTS,
  type PartId,
  partAt,
  RETURN,
  type Walk,
} from '../../src/content/village/finale.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { idleInput } from '../../src/sim/core/input.ts';
import { openPlace } from '../../src/sim/realm/layers.ts';
import type { RoomField } from '../../src/sim/room/field.ts';
import { openAshfold } from '../../src/sim/village/ashfold.ts';
import { World } from '../../src/sim/world.ts';

const DT = 1 / 60;
const { map, field } = openAshfold();
const lengthOf = (part: PartId): number => FINALE[part].shots.reduce((n, s) => n + s.time, 0);

/** Watches the last part from the start to its last picture. */
function watch(seconds = lengthOf('village') + 0.5) {
  const w = new World(3, map, field);
  const scene = new Finale('village');
  const input = idleInput();
  const seen: SimEvent[] = [];
  for (let t = 0; t < seconds; t += DT) {
    scene.step(w, DT);
    input.moveX = input.moveZ = 0;
    scene.control(w, input);
    w.step(input);
    seen.push(...w.drainEvents());
  }
  return { w, scene, seen };
}

describe('the end of the story', () => {
  it.each(PARTS)('has a line for every picture of the part "%s", and time to read it', (part) => {
    const { shots } = FINALE[part];
    expect(ENDING_TEXT.scene[part]).toHaveLength(shots.length);
    ENDING_TEXT.scene[part].forEach((line, i) => {
      // Slow readers need about a second for thirteen letters.
      expect(shots[i].time, line).toBeGreaterThan(line.length / 13);
    });
  });

  it.each(PARTS)('sends all nine home in the part "%s"', (part) => {
    const { walks } = FINALE[part];
    expect(new Set(walks.map((w) => w.who)).size).toBe(NINE.length);
    // Nobody is in two places at once.
    for (let who = 0; who < NINE.length; who++) {
      const own = walks.filter((w) => w.who === who).sort((a, b) => a.from - b.from);
      for (let i = 1; i < own.length; i++) expect(own[i].from).toBeGreaterThanOrEqual(own[i - 1].to);
    }
  });

  it('nobody walks through rock, and only through the stones in the entrance', () => {
    const inside = (f: RoomField, w: Walk, free: (z: number) => boolean): void => {
      w.path.forEach(([x, z], i) => {
        if (!i || free(z)) return;
        const [ax, az] = w.path[i - 1];
        for (let k = 0; k <= 8; k++) {
          const at = [ax + ((x - ax) * k) / 8, az + ((z - az) * k) / 8] as const;
          if (free(at[1])) continue;
          expect(f.distance(at[0], at[1]), `${w.who} at ${at}`).toBeGreaterThan(0.12);
        }
      });
    };
    for (const w of FINALE.village.walks) inside(field, w, (z) => z < -6);
    const tomb = openPlace(6, 1);
    const hall = partAt('tomb', tomb.middle);
    // The door of the chamber is closed until the last seal lies.
    for (const w of hall.walks) inside(tomb.field, w, (z) => z > tomb.middle[1] + 10);
    const mine = openPlace(1, 9);
    for (const w of partAt('mine', mine.middle).walks) inside(mine.field, w, () => false);
  });

  it('gets light, and somebody comes out alive', () => {
    const { w, scene, seen } = watch();
    expect(scene.done).toBe(true);
    expect(scene.skipped).toBe(false);
    expect(scene.dawn).toBe(1);
    expect(scene.alone).toBe(false);
    expect(w.prologue?.morning).toBe(true);
    expect(w.prologue?.freed).toBeGreaterThan(10);
    // They stand in front of the entrance, and nothing has swallowed them.
    expect(w.player.z).toBeGreaterThan(RETURN.to - 0.6);
    expect(w.player.health).toBe(w.player.maxHealth);
    const cues = seen.filter((e) => e.type === 'finale').map((e) => e.what);
    expect(cues).toEqual(FINALE.village.cues.map((c) => c.what));
    expect(seen.some((e) => e.type === 'swallowed' || e.type === 'boards' || e.type === 'enterMine')).toBe(
      false,
    );
  });

  it('is night until the souls have found their places', () => {
    const { scene } = watch(MORNING.at - 1);
    expect(scene.dawn).toBe(0);
    expect(scene.alone).toBe(true);
    for (const w of FINALE.village.walks.filter((o) => !o.sun)) expect(w.to).toBeLessThan(MORNING.at);
  });

  it('can be skipped at any moment, and then only the last picture is left', () => {
    const w = new World(3, map, field);
    const scene = new Finale('village');
    for (let i = 0; i < 120; i++) scene.step(w, DT);
    scene.skip();
    for (let i = 0; i < 60 && !scene.done; i++) scene.step(w, DT);
    expect(scene.done && scene.skipped).toBe(true);
    const after = new Finale('village', [0, 0], true);
    after.rest(w);
    expect(after.done).toBe(true);
    expect(after.dawn).toBe(1);
    expect(after.fade).toBe(1);
    expect(w.player.z).toBeCloseTo(RETURN.to);
    // The stones lie still already.
    expect(w.prologue?.freed).toBeGreaterThan(5);
  });
});

describe('what people say about it', () => {
  it('the village has dreamt of the end when somebody has seen it', () => {
    expect(fame(1, {})).toBe('first');
    expect(fame(2, {})).toBe('again');
    expect(fame(2, { foreman: {} })).toBe('won');
    expect(fame(2, { foreman: {}, unquietOne: {} })).toBe('over');
    expect(speech('lene', 0, 'over').text).toBe(VILLAGE_TEXT.greeting.over.lene);
    expect(speech('lene', 1, 'over').text).toBe(VILLAGE_TEXT.talk.lene[1]);
  });

  it('every seal has its own words, and the end of the fight begins the end of the story', () => {
    expect(new Set(TEXT.ritual.set).size).toBe(TEXT.ritual.set.length);
    const { map: tomb, field: floor } = openPlace(6, 1);
    const w = new World(5, tomb, floor);
    expect(tell({ type: 'peace' }, w)).toBe('peace');
  });
});
