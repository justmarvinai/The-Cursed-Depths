import type { Spot } from '../content/map.ts';
import { ENDING_TEXT } from '../content/text/village.ts';
import { type FinalPart, MORNING, PARTS, type PartId, partAt, RETURN } from '../content/village/finale.ts';
import { CUT, type Shot } from '../content/village/opening.ts';
import { clamp, lerp, smoothstep } from '../shared/math.ts';
import type { PlayerInput } from '../sim/core/input.ts';
import type { World } from '../sim/world.ts';

/** Seconds until a skipped scene has gone dark. */
const LEAVES = 0.25;

/**
 * One part of the end of the story: the burial chamber, the mine above it, or the village. It moves the camera and
 * the hero, and says what the picture has to show: souls on their way home, the light that goes out, the morning.
 */
export class Finale {
  readonly part: PartId;
  /** Seconds since this part began, and which picture is shown. */
  t = 0;
  shot = -1;
  /** 0 is dark. */
  fade = 0;
  done = false;
  /** The player did not want to see it. */
  skipped = false;
  readonly focus = { x: 0, z: 0 };
  zoom = 1;
  tilt = 60;
  private inShot = 0;
  private told = 0;
  private leaving = false;
  /** What happens, and where. */
  readonly plan: FinalPart;
  private readonly shots: readonly Shot[];
  private readonly whole: number;

  /**
   * `middle` is where the place lies in which the part is shown.
   * With `over` the part has already been seen: only its last picture is left.
   */
  constructor(part: PartId, middle: Spot = [0, 0], over = false) {
    this.part = part;
    this.plan = partAt(part, middle);
    this.shots = this.plan.shots;
    this.whole = this.shots.reduce((n, s) => n + s.time, 0);
    if (!over) return;
    this.t = this.whole;
    this.told = this.plan.cues.length;
    this.shot = this.shots.length - 1;
    this.inShot = this.shots[this.shot].time;
    this.skipped = true;
    this.look();
  }

  /** Whether this is the last part, whose last picture stays. */
  get last(): boolean {
    return this.part === PARTS[PARTS.length - 1];
  }

  get line(): string {
    return ENDING_TEXT.scene[this.part][this.shot] ?? '';
  }

  /** How far from its beginning the purple light has gone out, in metres. */
  get calm(): number {
    const { at, speed } = this.plan.calm;
    return Math.max(0, this.t - at) * speed;
  }

  /** 0 is night, 1 is morning. */
  get dawn(): number {
    return this.last ? smoothstep(MORNING.at, MORNING.at + MORNING.takes, this.t) : 0;
  }

  /** The hero is not in the picture yet. */
  get alone(): boolean {
    return this.part === 'mine' || (this.last && this.t < RETURN.at);
  }

  /** Moves the scene. Returns true when a new picture begins. */
  step(world: World, dt: number): boolean {
    if (this.done) {
      this.t += dt;
      return false;
    }
    const before = this.shot;
    if (before < 0) {
      this.shot = 0;
      this.enter(world);
    }
    this.t += dt;
    this.inShot += dt;
    this.tell(world);
    const { time } = this.shots[this.shot];
    const last = this.shot === this.shots.length - 1;
    if (this.leaving) {
      this.fade = Math.max(0, this.fade - dt / LEAVES);
      this.done = this.skipped = this.fade <= 0;
    } else {
      const stays = last && this.last;
      this.fade = Math.min(
        smoothstep(0, CUT, this.inShot),
        stays ? 1 : smoothstep(0, CUT, time - this.inShot),
      );
      if (this.inShot >= time) {
        if (last) this.done = true;
        else {
          this.shot++;
          this.inShot -= time;
        }
      }
    }
    this.look();
    return this.shot !== before && !this.done;
  }

  private look(): void {
    const { from, to, zoom, tilt, time } = this.shots[this.shot];
    const s = smoothstep(-0.2, 1.2, clamp(this.inShot / time, 0, 1));
    this.focus.x = lerp(from[0], to[0], s);
    this.focus.z = lerp(from[1], to[1], s);
    this.zoom = lerp(zoom[0], zoom[1], s);
    this.tilt = lerp(tilt[0], tilt[1], s);
  }

  /** Where the hero is when the part begins. */
  private enter(world: World): void {
    if (!this.last) return;
    world.player.place(0, RETURN.from);
    world.player.facing = world.player.pfacing = 0;
    world.prologue?.bury(world.field);
  }

  private tell(world: World): void {
    const { cues } = this.plan;
    for (; this.told < cues.length && cues[this.told].at <= this.t; this.told++) {
      const { what, x, z } = cues[this.told];
      if (what === 'stones') world.prologue?.free();
      if (what === 'sunrise' && world.prologue) world.prologue.morning = true;
      world.emit({ type: 'finale', what, x, z });
    }
  }

  /** The hero comes out of the mine by themselves. */
  control(world: World, out: PlayerInput): void {
    const p = world.player;
    out.aimX = p.x;
    out.aimZ = p.z + 5;
    if (this.last && this.t > RETURN.at && p.z < RETURN.to) out.moveZ = RETURN.pace;
  }

  skip(): void {
    this.leaving = true;
  }

  /** Everything is as it is after the last picture. */
  rest(world: World): void {
    this.enter(world);
    if (world.prologue) world.prologue.morning = true;
    // The stones have long come to rest.
    world.prologue?.free(60);
    world.player.place(0, RETURN.to);
    world.player.facing = world.player.pfacing = 0;
    this.done = true;
    this.fade = 1;
  }
}
