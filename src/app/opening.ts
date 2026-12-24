import { VILLAGE_TEXT } from '../content/text/village.ts';
import { ARRIVAL, CUT, SHOTS } from '../content/village/opening.ts';
import { clamp, lerp, smoothstep } from '../shared/math.ts';
import type { PlayerInput } from '../sim/core/input.ts';
import type { World } from '../sim/world.ts';

/** The short scene before a new game: four pictures, four lines. It only moves the camera and the hero. */
export class Opening {
  /** Which picture is shown. */
  shot = -1;
  t = 0;
  /** 0 is dark. */
  fade = 0;
  done = false;
  readonly focus = { x: 0, z: 0 };
  zoom = 1;
  tilt = 60;
  private leaving = false;

  get line(): string {
    return VILLAGE_TEXT.opening[this.shot] ?? '';
  }

  /** Moves the scene. Returns true when a new picture begins. */
  step(world: World, dt: number): boolean {
    if (this.done) return false;
    const before = this.shot;
    if (before < 0) this.begin(world, 0);
    this.t += dt;
    const { time } = SHOTS[this.shot];
    const last = this.shot === SHOTS.length - 1;
    if (this.leaving) {
      this.fade = Math.max(0, this.fade - dt / 0.25);
      if (this.fade <= 0) this.finish(world);
    } else if (this.t >= time) {
      if (last) this.finish(world);
      else this.begin(world, this.shot + 1);
    }
    // The last picture does not end: the game begins in it.
    else this.fade = Math.min(smoothstep(0, CUT, this.t), last ? 1 : smoothstep(0, CUT, time - this.t));
    this.look();
    return this.shot !== before && !this.done;
  }

  private begin(world: World, shot: number): void {
    this.shot = shot;
    this.t = 0;
    const [x] = world.map.start;
    // Nobody is there until the last picture.
    world.player.place(x, ARRIVAL.z + (SHOTS[shot].walk ? 0 : 1.5));
    world.player.facing = Math.PI;
  }

  private look(): void {
    const { from, to, zoom, tilt, time } = SHOTS[this.shot];
    const s = clamp(this.t / time, 0, 1);
    this.focus.x = lerp(from[0], to[0], s);
    this.focus.z = lerp(from[1], to[1], s);
    this.zoom = lerp(zoom[0], zoom[1], s);
    this.tilt = lerp(tilt[0], tilt[1], s);
  }

  /** The hero walks up the road by themselves. */
  control(world: World, out: PlayerInput): void {
    const p = world.player;
    out.aimX = p.x;
    out.aimZ = p.z - 5;
    if (SHOTS[this.shot]?.walk && p.z > world.map.start[1]) out.moveZ = -ARRIVAL.pace;
  }

  skip(): void {
    this.leaving = true;
  }

  private finish(world: World): void {
    const [x, z] = world.map.start;
    // Whoever skipped the scene has not arrived yet.
    if (this.leaving) world.player.place(x, z);
    world.player.facing = Math.PI;
    this.done = true;
    this.fade = this.leaving ? 0 : 1;
  }
}
