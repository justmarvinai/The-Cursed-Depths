import type { Village, VillagerId, VillagerSpot } from '../../content/map.ts';
import { BOARDS, COLLAPSE, TALK } from '../../content/village/rules.ts';
import type { AttackWeight } from '../../content/weapons.ts';
import { angleDelta, angleOf } from '../../shared/math.ts';
import type { PlayerInput } from '../core/input.ts';
import type { Target } from '../realm/realm.ts';
import type { RoomField } from '../room/field.ts';
import type { World } from '../world.ts';

const DOOR = 'boards';
/** Seconds in which a pressed key for using things is remembered. */
const USE_WAITS = 0.4;

/** The boards are part of the collision map from the start. */
export function addBoards(field: RoomField, { boards }: Village): void {
  field.addBarrier(DOOR, boards);
}

/** The night before everything: three villagers, a boarded mine, and one way in. */
export class Prologue {
  readonly data: Village;
  /** Who the player would talk to now. */
  near: Target | null = null;
  /** Who is speaking, and how often the player has asked them for more. */
  speaker: VillagerSpot | null = null;
  readonly asked = new Map<VillagerId, number>();
  /** Blows the boards still take. */
  boards: number = BOARDS.blows;
  /** Seconds since the last blow against them, and since they broke. */
  struck = 99;
  broken = 0;
  /** Seconds since the hero stepped into the mine. 0 before that. */
  inside = 0;
  /** Seconds since the stones in the entrance gave way again, at the very end. Negative before that. */
  freed = -1;
  /** The one night after which it gets light. */
  morning = false;
  private pressed = 0;
  private left = false;

  constructor(field: RoomField, data: Village) {
    this.data = data;
    field.setClosed(DOOR, true);
  }

  /** The night after everything: the way in lies under stones, and nobody can strike or enter anything. */
  bury(field: RoomField): void {
    this.boards = 0;
    this.inside = COLLAPSE.dark;
    this.left = true;
    field.setClosed(DOOR, false);
  }

  /** Somebody comes out again. `since` is how many seconds ago the stones gave way. */
  free(since = 0): void {
    this.freed = since;
  }

  get open(): boolean {
    return this.boards <= 0;
  }

  step(world: World, input: PlayerInput, dt: number): void {
    const p = world.player;
    this.struck += dt;
    if (this.open) this.broken += dt;
    if (this.freed >= 0) this.freed += dt;
    if (this.inside > 0) {
      this.fall(world, dt);
      return;
    }
    if (this.open && p.z < this.data.threshold) {
      this.near = this.speaker = null;
      this.inside = dt;
      world.emit({ type: 'enterMine', x: this.data.boards.x, z: this.data.boards.z });
      return;
    }
    const { speaker } = this;
    if (speaker && Math.hypot(p.x - speaker.x, p.z - speaker.z) > TALK.leave) this.hush(world);
    this.near = this.nearest(world);
    this.pressed = input.interact ? USE_WAITS : this.pressed - dt;
    if (this.pressed <= 0 || !this.near || p.state !== 'free') return;
    this.pressed = 0;
    if (this.near.use === 'load') world.carts.use(world, this.near.id);
    else this.talk(world, this.near.id as VillagerId);
  }

  private nearest({ player: { x, z }, carts }: World): Target | null {
    let best: Target | null = null;
    let near: number = TALK.reach;
    for (const v of this.data.villagers) {
      const d = Math.hypot(v.x - x, v.z - z);
      if (d > near) continue;
      near = d;
      best = { use: 'talk', id: v.id, x: v.x, z: v.z };
    }
    carts.offer((use, id, cx, cz, reach) => {
      const d = Math.hypot(cx - x, cz - z);
      if (d > reach || d > near) return;
      near = d;
      best = { use, id, x: cx, z: cz };
    });
    // The same object as long as it is the same person.
    const now = best as Target | null;
    return now?.id === this.near?.id ? this.near : now;
  }

  private talk(world: World, id: VillagerId): void {
    const who = this.data.villagers.find((v) => v.id === id);
    if (!who) return;
    const line = this.asked.get(id) ?? 0;
    this.asked.set(id, line + 1);
    this.speaker = who;
    world.emit({ type: 'talk', who: id, line, x: who.x, z: who.z });
  }

  private hush(world: World): void {
    this.speaker = null;
    world.emit({ type: 'talkEnd' });
  }

  private fall(world: World, dt: number): void {
    const before = this.inside;
    this.inside += dt;
    const { x, z } = this.data.boards;
    if (before < COLLAPSE.stones && this.inside >= COLLAPSE.stones) world.emit({ type: 'collapse', x, z });
    if (this.left || this.inside < COLLAPSE.dark) return;
    this.left = true;
    world.emit({ type: 'swallowed' });
  }

  /** A swing of the player. Returns whether it hit the boards. */
  strike(
    world: World,
    x: number,
    z: number,
    facing: number,
    reach: number,
    lo: number,
    hi: number,
    weight: AttackWeight,
    done: Set<number>,
  ): boolean {
    const { boards } = this.data;
    const key = -2000;
    if (this.open || done.has(key)) return false;
    // The nearest point of the boards, which are a wall and not a dot.
    const at = Math.max(boards.x - boards.w, Math.min(boards.x + boards.w, x));
    const d = Math.hypot(at - x, boards.z - z);
    const angle = angleOf(at - x, boards.z - z);
    const rel = angleDelta(facing, angle);
    if (d > reach + 0.4 || rel < lo - 0.5 || rel > hi + 0.5) return false;
    done.add(key);
    this.boards -= weight === 'heavy' ? BOARDS.heavy : 1;
    this.struck = 0;
    if (this.open) world.field.setClosed(DOOR, false);
    world.emit({ type: 'boards', x: at, z: boards.z, angle, left: Math.max(0, this.boards) });
    return true;
  }
}
