import { Guide } from '../../src/app/guide.ts';
import type { Room } from '../../src/content/courses/chamber.ts';
import { type CoursePlan, planCourse } from '../../src/content/courses/course.ts';
import { arrive, farewell } from '../../src/content/courses/rooms/basics.ts';
import type { Skin } from '../../src/content/works/types.ts';
import { buildLevel, type LayerPlan } from '../../src/content/world/compose.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import type { Level } from '../../src/sim/realm/layers.ts';
import { addBarriers } from '../../src/sim/realm/realm.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { RoomField } from '../../src/sim/room/field.ts';
import { STEP, World } from '../../src/sim/world.ts';

/** One chamber between two doors, without anybody who fights. */
export function alone(plan: LayerPlan, skin: Skin, room: Room, level: number, seed: number): World {
  const course: CoursePlan = { skin, rooms: (c) => [arrive(c), room(c), farewell(c)], task: 'way' };
  const drawn = planCourse(plan, course, level, seed, 0);
  const made = buildLevel(drawn, (m) => new RoomField(m));
  if (!made?.map.realm) throw new Error('This chamber cannot be built');
  const { map, field } = made;
  const { realm } = made.map;
  addBarriers(field, realm);
  const quiet = {
    ...realm,
    packs: [],
    works: realm.works && { ...realm.works, parts: realm.works.parts.filter((p) => p.kind !== 'brood') },
  };
  return enter(
    { layer: plan.layer, level, map: { ...map, realm: quiet }, field, realm: quiet, middle: [0, 0] },
    seed,
  );
}

/** A hero with much health who has just come through the door. */
export function enter(level: Level, seed: number): World {
  const w = new World(seed, level.map, level.field, newRun(seed, false, level));
  w.player.stats.maxHealth = w.player.health = 10_000;
  return w;
}

export interface Walk {
  /** Seconds, or nothing if somebody got stuck. */
  time: number | null;
  /** What went wrong. */
  why: string;
  hurts: { what: string; amount: number; x: number; z: number }[];
  falls: number;
  events: SimEvent[];
}

/** Follows the plan of a level to its end. */
export function follow(w: World, most = 240): Walk {
  let guide = new Guide(w);
  const out: Walk = { time: null, why: '', hurts: [], falls: 0, events: [] };
  let { health } = w.player;
  while (w.time < most) {
    if (guide.done) return { ...out, time: w.time };
    const now = guide.next;
    const { attempts } = w.player;
    w.step(guide.think(w, STEP));
    const events = w.drainEvents();
    if (w.player.attempts !== attempts) {
      const { reached } = guide;
      guide = new Guide(w);
      guide.reached = reached;
      const { x, z } = w.player;
      // Whatever lies in front of the feet.
      guide.join(w, (to) => Math.hypot(to[0] - x, to[1] - z) < 6);
    }
    for (const e of events) {
      if (e.type === 'heroFalls') out.falls++;
      if (e.type === 'work' || e.type === 'heroFalls' || e.type === 'siege') out.events.push(e);
    }
    if (w.player.health < health)
      out.hurts.push({
        what: JSON.stringify(now),
        amount: health - w.player.health,
        x: w.player.x,
        z: w.player.z,
      });
    health = w.player.health;
    if (guide.stuck) break;
  }
  const { x, z, state } = w.player;
  out.why = `${JSON.stringify(guide.next)} at ${x.toFixed(1)}/${z.toFixed(1)} ${state}`;
  return out;
}
